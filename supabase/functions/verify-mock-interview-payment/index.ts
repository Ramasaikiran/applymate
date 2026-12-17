import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = new Set(['https://applymate.in', 'https://www.applymate.in'])
function corsFor(req: Request) {
  const origin = req.headers.get('origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://applymate.in',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
}

async function hmacSha256Hex(key: string, message: string): Promise<string> {
  const enc = new TextEncoder()
  const cryptoKey = await crypto.subtle.importKey(
    'raw', enc.encode(key), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, enc.encode(message))
  return Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('')
}

// Mirrors verify-razorpay-payment's logic, but activates a row in
// mock_interview_bookings (status -> 'paid') instead of subscriptions.
// Booking a slot happens separately, after this, via
// book_mock_interview_slot() once the client sees status === 'paid'.
function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let diff = 0
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return diff === 0
}

serve(async (req) => {
  const cors = corsFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = await req.json()
    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return new Response(JSON.stringify({ error: 'Missing payment fields' }), { status: 400, headers: cors })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token!)
    if (authErr || !user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: cors })

    const { data: allowed } = await supabase.rpc('check_rate_limit', {
      p_identifier:    user.id,
      p_action:        'mock_interview_verify',
      p_max_hits:      30,
      p_window_minutes: 10,
    })
    if (!allowed) return new Response(JSON.stringify({ error: 'Too many attempts. Please wait and try again.' }), { status: 429, headers: cors })

    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!
    const expectedSignature = await hmacSha256Hex(keySecret, `${razorpay_order_id}|${razorpay_payment_id}`)
    if (!timingSafeEqual(expectedSignature, razorpay_signature)) {
      return new Response(JSON.stringify({ error: 'Invalid signature' }), { status: 400, headers: cors })
    }

    const { data: booking } = await supabase.from('mock_interview_bookings')
      .select('*').eq('razorpay_order_id', razorpay_order_id).maybeSingle()
    if (!booking) return new Response(JSON.stringify({ error: 'Order not found' }), { status: 404, headers: cors })
    if (booking.user_id !== user.id) return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: cors })

    if (booking.status !== 'pending') {
      // Already paid (or booked/completed/cancelled past that point) —
      // a replayed call should see the current state, not an error,
      // except a replay can never resurrect a cancelled order.
      if (booking.status === 'cancelled') {
        return new Response(JSON.stringify({ error: 'This order can no longer be activated.' }), { status: 409, headers: cors })
      }
      return new Response(JSON.stringify({ success: true, id: booking.id, status: booking.status }), {
        headers: { ...cors, 'Content-Type': 'application/json' },
      })
    }

    const paymentResponse = await fetch(
      `https://api.razorpay.com/v1/payments/${encodeURIComponent(razorpay_payment_id)}`,
      { headers: { Authorization: `Basic ${btoa(`${Deno.env.get('RAZORPAY_KEY_ID')}:${keySecret}`)}` } },
    )
    if (!paymentResponse.ok) {
      return new Response(JSON.stringify({ error: 'Could not confirm payment. Please retry shortly.' }), { status: 502, headers: cors })
    }
    const payment = await paymentResponse.json()
    if (payment.status !== 'captured' || payment.order_id !== booking.razorpay_order_id ||
        payment.amount !== booking.total_amount_minor || payment.currency !== booking.currency ||
        payment.amount_refunded > 0) {
      return new Response(JSON.stringify({ error: 'Payment is awaiting confirmation or does not match this order. Please contact support if you were charged.' }), { status: 409, headers: cors })
    }

    const { data: activated, error: updateErr } = await supabase.from('mock_interview_bookings').update({
      status: 'paid',
      razorpay_payment_id,
    }).eq('id', booking.id).eq('status', 'pending').select('id')
    if (updateErr) {
      return new Response(JSON.stringify({ error: `Failed to confirm payment: ${updateErr.message}` }), { status: 500, headers: cors })
    }
    if (!activated || activated.length === 0) {
      return new Response(JSON.stringify({ error: 'This order can no longer be activated.' }), { status: 409, headers: cors })
    }

    return new Response(JSON.stringify({ success: true, id: booking.id, status: 'paid' }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500, headers: cors })
  }
})
