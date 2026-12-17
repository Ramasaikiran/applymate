import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Mock Interview: a single fixed-price, one-time product — not a plan,
// not country-by-country like the subscription plans. ₹99 for India,
// $10 flat for every other country. Plus a non-refundable processing
// fee (not GST — ApplyMate isn't GST-registered): 3% India, 5% intl.
const BASE_AMOUNT_INDIA = 9900   // paise
const BASE_AMOUNT_INTL  = 1000   // cents
const FEE_PCT_INDIA = 3
const FEE_PCT_INTL  = 5

// Google Meet invites go to a Gmail address.
const EMAIL_RE = /^[a-z0-9._%+-]+@gmail\.com$/i

// Per-country mobile rules. Keep in sync with src/lib/phone.ts.
interface PhoneRule { dial: string; min: number; max: number; lead?: RegExp; trunk0?: boolean }
const PHONE_RULES: Record<string, PhoneRule> = {
  IN: { dial: '91',  min: 10, max: 10, lead: /^[6-9]/ },
  US: { dial: '1',   min: 10, max: 10 },
  CA: { dial: '1',   min: 10, max: 10 },
  GB: { dial: '44',  min: 10, max: 10, trunk0: true },
  AU: { dial: '61',  min: 9,  max: 9,  trunk0: true },
  NZ: { dial: '64',  min: 8,  max: 10, trunk0: true },
  SG: { dial: '65',  min: 8,  max: 8 },
  DE: { dial: '49',  min: 10, max: 11, trunk0: true },
  FR: { dial: '33',  min: 9,  max: 9,  trunk0: true },
  IE: { dial: '353', min: 8,  max: 9,  trunk0: true },
  NL: { dial: '31',  min: 9,  max: 9,  trunk0: true },
  ES: { dial: '34',  min: 9,  max: 9 },
  IT: { dial: '39',  min: 9,  max: 10 },
  AE: { dial: '971', min: 9,  max: 9,  trunk0: true },
}
// The client sends international format (+CC...). Returns the normalized number
// or null if it does not match the user's country.
function normalizePhone(raw: string, country: string): string | null {
  const v = raw.trim()
  if (!/^\+?[\d\s\-()]+$/.test(v)) return null
  let d = v.replace(/[\s\-()]/g, '')
  const plus = d.startsWith('+') || d.startsWith('00')
  d = d.replace(/^(\+|00)/, '')
  const rule = PHONE_RULES[country]
  if (!rule) return plus && d.length >= 8 && d.length <= 15 ? `+${d}` : null
  if (!plus) return null
  if (!d.startsWith(rule.dial)) return null
  let n = d.slice(rule.dial.length)
  if (rule.trunk0 && n.startsWith('0')) n = n.slice(1)
  if (n.length < rule.min || n.length > rule.max) return null
  if (rule.lead && !rule.lead.test(n)) return null
  return `+${rule.dial}${n}`
}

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
    const { contact_email, contact_phone } = await req.json().catch(() => ({}))
    const email = typeof contact_email === 'string' ? contact_email.trim().toLowerCase() : ''
    const rawPhone = typeof contact_phone === 'string' ? contact_phone.trim() : ''
    if (email.length > 254 || rawPhone.length > 24) {
      return json({ error: 'Email or phone number is too long.' }, 400)
    }
    if (!EMAIL_RE.test(email)) return json({ error: 'Enter your Gmail address (name@gmail.com).' }, 400)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token!)
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    const { data: allowed } = await supabase.rpc('check_rate_limit', {
      p_identifier:    user.id,
      p_action:        'mock_interview_order',
      p_max_hits:      10,
      p_window_minutes: 60,
    })
    if (!allowed) return json({ error: 'Too many payment attempts. Please wait and try again.' }, 429)

    const { data: profile } = await supabase.from('profiles')
      .select('full_name, email, mobile_number, pricing_country').eq('id', user.id).single()

    // Country decides currency/price the same way it does for plans —
    // locked server-side from the profile, never from the client. Without
    // one we don't know what currency to charge, so this has to block
    // rather than silently default to international.
    if (!profile?.pricing_country) return json({ error: 'Select your country before paying.' }, 400)
    const phone = normalizePhone(rawPhone, String(profile.pricing_country).toUpperCase())
    if (!phone) return json({ error: 'Enter a valid mobile number for your country.' }, 400)
    const isIndia = profile.pricing_country === 'IN'
    const currency = isIndia ? 'INR' : 'USD'
    const baseAmount = isIndia ? BASE_AMOUNT_INDIA : BASE_AMOUNT_INTL
    const feePct = isIndia ? FEE_PCT_INDIA : FEE_PCT_INTL
    const feeAmount = Math.round(baseAmount * (feePct / 100))
    const totalAmount = baseAmount + feeAmount

    const keyId     = Deno.env.get('RAZORPAY_KEY_ID')!
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!

    // Never take a second payment while a paid or scheduled interview exists.
    const { data: live } = await supabase.from('mock_interview_bookings')
      .select('id, status').eq('user_id', user.id).in('status', ['paid', 'booked']).limit(1).maybeSingle()
    if (live) {
      return json({ error: live.status === 'paid'
        ? 'You already paid for a mock interview. Pick your time on the Mock Interview page.'
        : 'You already have a mock interview booked.' }, 409)
    }

    const checkoutPayload = (orderId: string) => ({
      key: keyId,
      order_id: orderId,
      amount: totalAmount,
      base_amount: baseAmount,
      fee_pct: feePct,
      currency,
      name: 'ApplyMate',
      description: 'ApplyMate Mock Interview (video, via Google Meet)',
      prefill: { name: profile?.full_name || '', email, contact: phone },
    })

    // Reuse a recent abandoned order (same price) instead of piling up pending rows
    // and Razorpay orders on every retry or double-click.
    const recentCutoff = new Date(Date.now() - 30 * 60 * 1000).toISOString()
    const { data: reusable } = await supabase.from('mock_interview_bookings')
      .select('id, razorpay_order_id').eq('user_id', user.id).eq('status', 'pending')
      .eq('total_amount_minor', totalAmount).eq('currency', currency)
      .gte('created_at', recentCutoff).order('created_at', { ascending: false }).limit(1).maybeSingle()
    if (reusable?.razorpay_order_id) {
      const { error: updErr } = await supabase.from('mock_interview_bookings')
        .update({ contact_email: email, contact_phone: phone }).eq('id', reusable.id).eq('status', 'pending')
      if (!updErr) return json(checkoutPayload(reusable.razorpay_order_id))
    }

    const receipt = `mi_${user.id.slice(0, 8)}_${Date.now()}`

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
        notes: { user_id: user.id, product: 'mock_interview' },
      }),
    })
    const order = await orderRes.json().catch(() => ({}))
    if (!orderRes.ok || !order.id) {
      console.error('create-mock-interview-order: Razorpay order failed', JSON.stringify(order?.error ?? {}))
      return json({ error: 'Could not start the payment. Please try again.' }, 502)
    }

    const { error: insertErr } = await supabase.from('mock_interview_bookings').insert({
      user_id: user.id,
      currency,
      base_amount_minor: baseAmount,
      fee_pct: feePct,
      fee_amount_minor: feeAmount,
      total_amount_minor: totalAmount,
      razorpay_order_id: order.id,
      status: 'pending',
      contact_email: email,
      contact_phone: phone,
    })
    if (insertErr) {
      // The Razorpay order is unpaid and harmless; nothing was charged.
      console.error('create-mock-interview-order: insert failed', insertErr.message)
      return json({ error: 'Could not record your order. Please try again.' }, 500)
    }

    return json(checkoutPayload(order.id))
  } catch (err) {
    console.error('create-mock-interview-order:', (err as Error).message)
    return json({ error: 'Something went wrong. Please try again.' }, 500)
  }
})
