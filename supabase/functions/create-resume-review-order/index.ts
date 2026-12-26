import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Resume Review: a single fixed-price, one-time product — same pricing
// model as Mock Interview. ₹99 for India, $10 flat for every other
// country. Plus a non-refundable processing fee (not GST — ApplyMate
// isn't GST-registered): 3% India, 5% intl.
const BASE_AMOUNT_INDIA = 9900   // paise
const BASE_AMOUNT_INTL  = 1000   // cents
const FEE_PCT_INDIA = 3
const FEE_PCT_INTL  = 5

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

const ALLOWED_ORIGINS = new Set(['https://applymate.in', 'https://www.applymate.in'])
function corsFor(req: Request) {
  const origin = req.headers.get('origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://applymate.in',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
}

serve(async (req) => {
  const cors = corsFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  // Every response (including errors) is JSON so the client can always read `error`.
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { ...cors, 'Content-Type': 'application/json' },
  })

  try {
    const { contact_email } = await req.json().catch(() => ({}))
    const email = typeof contact_email === 'string' ? contact_email.trim().toLowerCase() : ''
    if (email.length > 254) return json({ error: 'Email is too long.' }, 400)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token!)
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    const { data: allowed } = await supabase.rpc('check_rate_limit', {
      p_identifier:    user.id,
      p_action:        'resume_review_order',
      p_max_hits:      10,
      p_window_minutes: 60,
    })
    if (!allowed) return json({ error: 'Too many payment attempts. Please wait and try again.' }, 429)

    const { data: profile } = await supabase.from('profiles')
      .select('full_name, email, pricing_country, user_type').eq('id', user.id).single()

    // Country decides currency/price the same way it does for plans and
    // Mock Interview — locked server-side from the profile, never from
    // the client.
    if (!profile?.pricing_country) return json({ error: 'Select your country before paying.' }, 400)
    const contactEmail = email || String(profile?.email ?? '')
    if (!EMAIL_RE.test(contactEmail)) return json({ error: 'Enter a valid email address.' }, 400)

    // The resume to review is whatever is on the profile right now.
    // student_details / professional_details both hold resume_url.
    const table = profile?.user_type === 'professional' ? 'professional_details' : 'student_details'
    const { data: details } = await supabase.from(table).select('resume_url').eq('id', user.id).maybeSingle()
    const resumeUrl = details?.resume_url ?? null
    if (!resumeUrl) return json({ error: 'Upload a resume on your profile before paying for a review.' }, 400)

    const isIndia = profile.pricing_country === 'IN'
    const currency = isIndia ? 'INR' : 'USD'
    const baseAmount = isIndia ? BASE_AMOUNT_INDIA : BASE_AMOUNT_INTL
    const feePct = isIndia ? FEE_PCT_INDIA : FEE_PCT_INTL
    const feeAmount = Math.round(baseAmount * (feePct / 100))
    const totalAmount = baseAmount + feeAmount

    const keyId     = Deno.env.get('RAZORPAY_KEY_ID')!
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!

    // Never take a second payment while a paid-but-unreviewed order exists.
    const { data: live } = await supabase.from('resume_review_orders')
      .select('id, status').eq('user_id', user.id).eq('status', 'paid').limit(1).maybeSingle()
    if (live) {
      return json({ error: 'You already paid for a resume review. Our team is on it.' }, 409)
    }

    const checkoutPayload = (orderId: string) => ({
      key: keyId,
      order_id: orderId,
      amount: totalAmount,
      base_amount: baseAmount,
      fee_pct: feePct,
      currency,
      name: 'ApplyMate',
      description: 'ApplyMate Resume Review',
      prefill: { name: profile?.full_name || '', email: contactEmail, contact: '' },
    })

    // Reuse a recent abandoned order (same price) instead of piling up pending rows
    // and Razorpay orders on every retry or double-click.
    const recentCutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString()
    const { data: reusable } = await supabase.from('resume_review_orders')
      .select('id, razorpay_order_id').eq('user_id', user.id).eq('status', 'pending')
      .eq('total_amount_minor', totalAmount).eq('currency', currency)
      .gte('created_at', recentCutoff).order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (reusable?.razorpay_order_id) {
      const { error: updErr } = await supabase.from('resume_review_orders')
        .update({ contact_email: contactEmail, resume_url: resumeUrl }).eq('id', reusable.id).eq('status', 'pending')
      if (!updErr) return json(checkoutPayload(reusable.razorpay_order_id))
    }

    const receipt = `rr_${user.id.slice(0, 8)}_${Date.now()}`

    const orderRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Basic ${btoa(`${keyId}:${keySecret}`)}`,
      },
      body: JSON.stringify({
        amount: totalAmount,
        currency,
        receipt,
        notes: { user_id: user.id, product: 'resume_review' },
      }),
    })
    const order = await orderRes.json().catch(() => ({}))
    if (!orderRes.ok || !order.id) {
      console.error('create-resume-review-order: Razorpay order failed', JSON.stringify(order?.error ?? {}))
      return json({ error: 'Could not start the payment. Please try again.' }, 502)
    }

    const { error: insertErr } = await supabase.from('resume_review_orders').insert({
      user_id: user.id,
      resume_url: resumeUrl,
      currency,
      base_amount_minor: baseAmount,
      fee_pct: feePct,
      fee_amount_minor: feeAmount,
      total_amount_minor: totalAmount,
      razorpay_order_id: order.id,
      status: 'pending',
      contact_email: contactEmail,
    })
    if (insertErr) {
      // The Razorpay order is unpaid and harmless; nothing was charged.
      console.error('create-resume-review-order: insert failed', insertErr.message)
      return json({ error: 'Could not record your order. Please try again.' }, 500)
    }

    return json(checkoutPayload(order.id))
  } catch (err) {
    console.error('create-resume-review-order:', (err as Error).message)
    return json({ error: 'Something went wrong. Please try again.' }, 500)
  }
})
