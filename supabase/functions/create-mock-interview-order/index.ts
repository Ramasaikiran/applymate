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

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/
// Light validation only — digits, spaces, +, -, () allowed, at least
// 7 digits total. Full per-country format is validated client-side
// (src/lib/phone.ts); this is just a floor against garbage input.
function isPlausiblePhone(raw: string): boolean {
  const digits = raw.replace(/\D/g, '')
  return digits.length >= 7 && /^[0-9+\-() ]+$/.test(raw.trim())
}

const ALLOWED_ORIGINS = new Set(['https://applymate.in'])
function corsFor(req: Request) {
  const origin = req.headers.get('origin') ?? ''
  // Only ever echo back an origin that's actually on the allowlist. A
  // hardcoded fallback here would claim a different origin than the one
  // that called us, which the browser enforces against and just turns
  // into a confusing CORS failure instead of a clean 403.
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'null',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
}

serve(async (req) => {
  const cors = corsFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })

  try {
    const { contact_email, contact_phone } = await req.json().catch(() => ({}))
    const email = typeof contact_email === 'string' ? contact_email.trim() : ''
    const phone = typeof contact_phone === 'string' ? contact_phone.trim() : ''
    if (!EMAIL_RE.test(email)) {
      return new Response(JSON.stringify({ error: 'Enter a valid email address.' }), { status: 400, headers: cors })
    }
    if (!isPlausiblePhone(phone)) {
      return new Response(JSON.stringify({ error: 'Enter a valid phone number.' }), { status: 400, headers: cors })
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    )

    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token!)
    if (authErr || !user) return new Response(JSON.stringify({ error: 'Unauthorized' }), { status: 401, headers: cors })

    const { data: allowed, error: rateErr } = await supabase.rpc('check_rate_limit', {
      p_identifier:    user.id,
      p_action:        'mock_interview_order',
      p_max_hits:      10,
      p_window_minutes: 60,
    })
    // A failed RPC call is not the same as "rate limited" — don't mask
    // a real server error behind a misleading 429.
    if (rateErr) {
      console.error('create-mock-interview-order: check_rate_limit failed', rateErr.message)
      return new Response(JSON.stringify({ error: 'Could not start payment. Please try again.' }), {
        status: 500, headers: cors,
      })
    }
    if (!allowed) {
      return new Response(JSON.stringify({ error: 'Too many payment attempts. Please wait and try again.' }), {
        status: 429, headers: cors,
      })
    }

    const { data: profile } = await supabase.from('profiles')
      .select('full_name, email, mobile_number, pricing_country').eq('id', user.id).single()

    // Country decides currency/price the same way it does for plans —
    // locked server-side from the profile, never from the client. Without
    // one we don't know what currency to charge, so this has to block
    // rather than silently default to international.
    if (!profile?.pricing_country) {
      return new Response(JSON.stringify({ error: 'Select your country before paying.' }), { status: 400, headers: cors })
    }
    const isIndia = profile.pricing_country === 'IN'
    const currency = isIndia ? 'INR' : 'USD'
    const baseAmount = isIndia ? BASE_AMOUNT_INDIA : BASE_AMOUNT_INTL
    const feePct = isIndia ? FEE_PCT_INDIA : FEE_PCT_INTL
    const feeAmount = Math.round(baseAmount * (feePct / 100))
    const totalAmount = baseAmount + feeAmount

    const keyId     = Deno.env.get('RAZORPAY_KEY_ID')!
    const keySecret = Deno.env.get('RAZORPAY_KEY_SECRET')!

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
    const order = await orderRes.json()
    if (!orderRes.ok || !order.id) {
      throw new Error(order?.error?.description || 'Failed to create Razorpay order')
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
    if (insertErr) throw new Error(`Failed to record order: ${insertErr.message}`)

    return new Response(JSON.stringify({
      key: keyId,
      order_id: order.id,
      amount: totalAmount,
      base_amount: baseAmount,
      fee_pct: feePct,
      currency,
      name: 'ApplyMate',
      description: 'ApplyMate Mock Interview (video, via Google Meet)',
      prefill: {
        name: profile?.full_name || '',
        email,
        contact: phone,
      },
    }), {
      headers: { ...cors, 'Content-Type': 'application/json' },
    })
  } catch (err) {
    return new Response(JSON.stringify({ error: (err as Error).message }), { status: 500, headers: cors })
  }
})
