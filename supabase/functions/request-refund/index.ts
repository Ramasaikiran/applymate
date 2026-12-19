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

serve(async (req) => {
  const corsHeaders = corsFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders })

  try {
    const { subscription_id, reason } = await req.json()
    if (!subscription_id || reason !== 'withdrawal') {
      return new Response(JSON.stringify({ error: 'Only withdrawal refunds are supported' }),
        { status: 400, headers: corsHeaders })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    // Auth: caller must be the subscription owner
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token!)
    if (authErr || !user) {
      return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: corsHeaders })
    }

    // Rate limit: max 5 refund attempts per user per hour — this hits
    // Razorpay's API and does DB writes on every call, so it's a request-
    // flooding target even though it's auth-gated.
    const { data: allowed } = await supabase.rpc('check_rate_limit', {
      p_identifier:    user.id,
      p_action:        'refund_request',
      p_max_hits:      5,
      p_window_minutes: 60,
    })
    if (!allowed) {
      return new Response(JSON.stringify({ error: 'Too many refund attempts. Please wait and try again.' }),
        { status: 429, headers: corsHeaders })
    }

    const { data: sub, error: subErr } = await supabase.from('subscriptions')
      .select('*').eq('id', subscription_id).single()
    if (subErr || !sub) {
      return new Response(JSON.stringify({ error: 'Subscription not found' }), { status: 404, headers: corsHeaders })
    }
    if (sub.user_id !== user.id) {
      return new Response(JSON.stringify({ error: 'Forbidden' }), { status: 403, headers: corsHeaders })
    }
    if (sub.status !== 'active') {
      return new Response(JSON.stringify({ error: 'Only active subscriptions are eligible' }), { status: 400, headers: corsHeaders })
    }
    if (!sub.razorpay_payment_id || !sub.starts_at) {
      return new Response(JSON.stringify({ error: 'No completed payment on this subscription' }), { status: 400, headers: corsHeaders })
    }
    if (sub.plan === 'free' || !sub.amount_paise) {
      return new Response(JSON.stringify({ error: 'The free plan is not eligible for refunds' }), { status: 400, headers: corsHeaders })
    }

    // ── Days used, capped to plan length ──────────────────────────
    const planDays = sub.duration_days ?? (sub.is_trial ? 7 : 30)
    const currency = sub.currency ?? 'INR'
    const startsAt = new Date(sub.starts_at)
    const now = new Date()
    const daysUsed = Math.min(planDays, Math.max(0, Math.ceil((now.getTime() - startsAt.getTime()) / 86400000)))
    const daysRemaining = planDays - daysUsed

    if (daysRemaining <= 0) {
      return new Response(JSON.stringify({ error: 'No remaining days left to refund' }), { status: 400, headers: corsHeaders })
    }

    // ── Landed a job at any point on this plan? We keep applying for a
    // better offer instead of refunding — refund access is blocked for
    // the rest of the plan once an offer is on record, per Policy 3B. ──
    const { data: gotOffer } = await supabase.from('job_applications')
      .select('id').eq('user_id', user.id)
      .in('status', ['offer', 'joined', 'hired'])
      .gte('applied_at', startsAt.toISOString())
      .limit(1).maybeSingle()

    if (gotOffer) {
      return new Response(JSON.stringify({
        error: 'You\'ve landed a job offer on this plan. We\'ll keep applying to find you an even better one — refunds aren\'t available once an offer is on record.',
      }), { status: 400, headers: corsHeaders })
    }

    const totalPaise = sub.amount_paise
    // Unused portion, refunded gross
    const grossPaise = Math.round((totalPaise * daysRemaining) / planDays)
    // Apply the withdrawal fee to the original amount in its billing currency.
    const feePaise = Math.round(totalPaise * (currency === 'INR' ? 0.025 : 0.04))
    const netPaise = Math.max(0, grossPaise - feePaise)

    if (netPaise === 0) {
      return new Response(JSON.stringify({ error: 'No refundable balance remains after the processing fee' }),
        { status: 400, headers: corsHeaders })
    }

    // ── Atomic claim ────────────────────────────────────────────────
    // Flip active → refund_processing only if it's still 'active' right
    // now. If two requests race, only one of these conditional updates
    // can succeed — the loser gets 0 rows back and is rejected here,
    // before either one calls Razorpay. Prevents a double-refund from
    // a double-click or a retried request.
    const { data: claimed } = await supabase.from('subscriptions')
      .update({ status: 'refund_processing' })
      .eq('id', sub.id).eq('status', 'active')
      .select('id')
    if (!claimed || claimed.length === 0) {
      return new Response(JSON.stringify({ error: 'A refund is already being processed for this subscription' }),
        { status: 409, headers: corsHeaders })
    }

    // ── Issue refund via Razorpay's Refunds API ─────────────────────
    const keyId     = Deno.env.get('RAZORPAY_KEY_ID')!
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!

    let razorpayRes: Response
    let razorpayData: any
    try {
      razorpayRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(sub.razorpay_payment_id)}/refund`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Basic ${btoa(`${keyId}:${keySecret}`)}`,
        },
        body: JSON.stringify({
          amount: netPaise,
          notes: { subscription_id: sub.id, reason },
        }),
      })
      razorpayData = await razorpayRes.json()
    } catch (netErr) {
      // Network failure before we know the outcome. Razorpay may already have accepted the
      // refund, so releasing the claim blindly could let a retry refund twice. Look first.
      console.error('request-refund: Razorpay call failed', String(netErr))
      try {
        const listRes = await fetch(`https://api.razorpay.com/v1/payments/${encodeURIComponent(sub.razorpay_payment_id)}/refunds`, {
          headers: { 'Authorization': `Basic ${btoa(`${keyId}:${keySecret}`)}` },
        })
        const list = await listRes.json()
        const existing = listRes.ok ? (list.items ?? []).find((r: any) => r?.notes?.subscription_id === sub.id) : null
        if (existing) {
          // Refund went through. Keep the row out of 'active' so it cannot be refunded again;
          // an admin reconciles refund_processing rows.
          return new Response(JSON.stringify({ error: 'Your refund is being processed. Please contact support if it does not arrive.' }), { status: 202, headers: corsHeaders })
        }
        if (!listRes.ok) {
          // Outcome unknown: leave the claim in place rather than risk a double refund.
          return new Response(JSON.stringify({ error: 'We could not confirm your refund status. Please contact support before retrying.' }), { status: 502, headers: corsHeaders })
        }
      } catch {
        return new Response(JSON.stringify({ error: 'We could not confirm your refund status. Please contact support before retrying.' }), { status: 502, headers: corsHeaders })
      }
      await supabase.from('subscriptions').update({ status: 'active' }).eq('id', sub.id).eq('status', 'refund_processing')
      return new Response(JSON.stringify({ error: 'Could not reach the payment provider. Please try again.' }), { status: 502, headers: corsHeaders })
    }

    if (!razorpayRes.ok || !razorpayData.id) {
      await supabase.from('subscriptions').update({
        status: 'active', // release the claim so the user can retry
        refund_requested_at: now.toISOString(),
        refund_reason: reason,
        refund_days_used: daysUsed,
        refund_gross_paise: grossPaise,
        refund_fee_paise: feePaise,
        refund_net_paise: netPaise,
        refund_status: 'failed',
      }).eq('id', sub.id)
      return new Response(JSON.stringify({ error: 'Refund failed. Please try again or contact support.' }),
        { status: 502, headers: corsHeaders })
    }

    const { error: finalErr } = await supabase.from('subscriptions').update({
      status: 'refunded',
      refund_requested_at: now.toISOString(),
      refund_reason: reason,
      refund_days_used: daysUsed,
      refund_gross_paise: grossPaise,
      refund_fee_paise: feePaise,
      refund_net_paise: netPaise,
      razorpay_refund_id: razorpayData.id,
      refund_status: 'processed',
    }).eq('id', sub.id)
    if (finalErr) {
      // Money is already refunded. Row stays refund_processing so an admin can reconcile it.
      console.error('request-refund: refund issued but DB update failed', sub.id, razorpayData.id, finalErr.message)
    } else {
      // Refunded plan no longer grants access: suspend unless another active plan exists.
      const { data: otherActive } = await supabase.from('subscriptions').select('id')
        .eq('user_id', user.id).eq('status', 'active').gt('ends_at', new Date().toISOString())
        .limit(1).maybeSingle()
      if (!otherActive) {
        const { error: suspErr } = await supabase.from('profiles').update({ account_status: 'suspended' }).eq('id', user.id)
        if (suspErr) console.error('request-refund: failed to suspend account', suspErr.message)
      }
    }

    return new Response(JSON.stringify({
      success: true,
      currency,
      days_used: daysUsed,
      days_remaining: daysRemaining,
      refund_gross_rupees: grossPaise / 100,
      razorpay_fee_rupees: feePaise / 100,
      refund_net_rupees: netPaise / 100,
      razorpay_refund_id: razorpayData.id,
    }), { headers: { ...corsHeaders, 'Content-Type': 'application/json' } })
  } catch (err) {
    return new Response(JSON.stringify({ error: String(err) }), { status: 500, headers: corsHeaders })
  }
})
