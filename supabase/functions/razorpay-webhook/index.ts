import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const PLAN_DAYS: Record<string, number> = {
  basic: 30, pro: 30, maxpro: 30,
}

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const cryptoKey = await crypto.subtle.importKey(
    'raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message))
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('')
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

// Razorpay calls this server-to-server after a payment, independent of
// whether the customer's browser is still open. This is the source of
// truth for activating a subscription — verify-razorpay-payment is only
// a fast-path for the success screen, not what the dashboard should
// ultimately rely on.
//
// Configure in Razorpay Dashboard > Webhooks:
//   URL: <SUPABASE_URL>/functions/v1/razorpay-webhook
//   Events: payment.captured, payment.failed
//   Secret: set the same value as RAZORPAY_WEBHOOK_SECRET below
serve(async (req) => {
  if (req.method !== 'POST') return new Response('Method not allowed', { status: 405 })

  try {
    // Must read the raw body — signature is computed over the exact
    // bytes Razorpay sent, not a re-serialized JSON.parse() of it.
    const rawBody = await req.text()
    const signature = req.headers.get('x-razorpay-signature')
    if (!signature) return new Response('Missing signature', { status: 400 })

    const webhookSecret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')
    if (!webhookSecret) {
      // Misconfiguration: fail loudly (Razorpay will retry) instead of
      // verifying against an empty key.
      console.error('RAZORPAY_WEBHOOK_SECRET is not set')
      return new Response('Webhook not configured', { status: 500 })
    }
    const expected = await hmacSha256Hex(webhookSecret, rawBody)
    if (!timingSafeEqual(expected, signature)) {
      return new Response('Invalid signature', { status: 400 })
    }

    const event = JSON.parse(rawBody)
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Log every verified event before acting on it — gives us an audit
    // trail independent of subscription state, useful when a payment
    // comes in for an order_id we don't recognize yet or arrives out
    // of order relative to the client-side verify call.
    // Dedupe by Razorpay event id. A duplicate (23505) is fine: handling below is
    // idempotent, and a retry after an earlier failure must still be processed.
    const eventId = req.headers.get('x-razorpay-event-id')
    const { error: logErr } = await supabase.from('razorpay_webhook_events').insert({
      event_type: event.event,
      payload: event,
      event_id: eventId,
    })
    if (logErr && logErr.code !== '23505') console.error('webhook: failed to log event', logErr.message)

    if (event.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity
      const orderId = payment?.order_id
      if (!orderId) return new Response('ok', { status: 200 })

      const { data: sub } = await supabase.from('subscriptions')
        .select('*').eq('razorpay_order_id', orderId).maybeSingle()

      // Razorpay redelivers events (retries, manual replays). Only an order that
      // is still unpaid may be activated: re-running a captured event must not
      // revive an expired, cancelled or refunded subscription.
      const subMatches = !sub || (
        payment.amount === sub.amount_paise
        && payment.currency === (sub.currency ?? 'INR')
        && !(payment.amount_refunded > 0)
      )
      if (sub && !subMatches) console.error('webhook: subscription payment does not match order', sub.id)
      if (sub && subMatches && (sub.status === 'pending' || sub.status === 'failed')) {
        const now = new Date()
        const ends = new Date(now)
        ends.setDate(ends.getDate() + (sub.duration_days || PLAN_DAYS[sub.plan] || 30))

        const { error: subErr } = await supabase.from('subscriptions').update({
          status: 'active',
          razorpay_payment_id: payment.id,
          starts_at: now.toISOString(),
          ends_at: ends.toISOString(),
        }).eq('id', sub.id).in('status', ['pending', 'failed'])
        // Non-2xx makes Razorpay retry. Swallowing this left a paid customer
        // unactivated whenever the browser-side verify call never happened.
        if (subErr) {
          console.error('webhook: failed to activate subscription', subErr.message)
          return new Response(JSON.stringify({ error: subErr.message }), { status: 500 })
        }

        const { error: profErr } = await supabase.from('profiles').update({ account_status: 'active' }).eq('id', sub.user_id)
        if (profErr) console.error('webhook: failed to update profile status', profErr.message)
      }
    }

    // Mock interview payments: same safety net as subscriptions. If the
    // customer paid but their browser never reached verify-mock-interview-payment
    // (tab closed, network drop), this still marks the booking paid so they can
    // pick their time. Amount and currency must match the order exactly.
    if (event.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity
      const orderId = payment?.order_id
      if (orderId) {
        const { data: mock } = await supabase.from('mock_interview_bookings')
          .select('*').eq('razorpay_order_id', orderId).maybeSingle()
        if (mock && mock.status === 'pending') {
          const matches = payment.status === 'captured'
            && payment.amount === mock.total_amount_minor
            && payment.currency === mock.currency
            && !(payment.amount_refunded > 0)
          if (!matches) {
            console.error('webhook: mock interview payment does not match booking', mock.id)
          } else {
            const { error: mockErr } = await supabase.from('mock_interview_bookings').update({
              status: 'paid',
              razorpay_payment_id: payment.id,
              updated_at: new Date().toISOString(),
            }).eq('id', mock.id).eq('status', 'pending')
            if (mockErr) {
              console.error('webhook: failed to activate mock interview', mockErr.message)
              return new Response(JSON.stringify({ error: mockErr.message }), { status: 500 })
            }
          }
        }
      }
    }

    // Resume review payments: same safety net. Without it, a customer who paid but
    // whose browser never reached verify-resume-review-payment stays 'pending' forever.
    if (event.event === 'payment.captured') {
      const payment = event.payload?.payment?.entity
      const orderId = payment?.order_id
      if (orderId) {
        const { data: review } = await supabase.from('resume_review_orders')
          .select('*').eq('razorpay_order_id', orderId).maybeSingle()
        if (review && review.status === 'pending') {
          const matches = payment.status === 'captured'
            && payment.amount === review.total_amount_minor
            && payment.currency === review.currency
            && !(payment.amount_refunded > 0)
          if (!matches) {
            console.error('webhook: resume review payment does not match order', review.id)
          } else {
            const { data: activated, error: reviewErr } = await supabase.from('resume_review_orders').update({
              status: 'paid',
              razorpay_payment_id: payment.id,
              updated_at: new Date().toISOString(),
            }).eq('id', review.id).eq('status', 'pending').select('id')
            if (reviewErr) {
              console.error('webhook: failed to activate resume review', reviewErr.message)
              return new Response(JSON.stringify({ error: reviewErr.message }), { status: 500 })
            }
            if (activated && activated.length > 0) {
              const { data: p } = await supabase.from('profiles').select('full_name').eq('id', review.user_id).maybeSingle()
              await supabase.rpc('_notify_admins_resume_review', {
                p_title: 'New resume review paid',
                p_message: `${p?.full_name ?? 'A user'} paid for a resume review. Open it in the resume reviews queue.`,
              })
            }
          }
        }
      }
    }

    if (event.event === 'payment.failed') {
      const payment = event.payload?.payment?.entity
      const orderId = payment?.order_id
      if (orderId) {
        await supabase.from('subscriptions').update({
          status: 'failed',
        }).eq('razorpay_order_id', orderId).eq('status', 'pending')
      }
    }

    // Always 200 on a processed (even if no-op) event — Razorpay retries
    // on non-2xx, and retrying a captured payment we already handled is
    // just wasted calls since the update above is already idempotent.
    return new Response('ok', { status: 200 })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500 })
  }
})
