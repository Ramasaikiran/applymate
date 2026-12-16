import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { openRazorpayCheckout } from '../lib/razorpay'
import { validateMobile, normalizeMobile, mobileHint, mobilePlaceholder } from '../lib/phone'

const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/

interface Booking {
  id: string
  slot_id: string | null
  currency: string
  base_amount_minor: number
  fee_pct: number
  total_amount_minor: number
  status: 'pending' | 'paid' | 'booked' | 'completed' | 'cancelled' | 'no_show'
  reschedule_count: number
}

interface Slot {
  id: string
  start_time: string
}

function fmt(minor: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(minor / 100)
}

export default function MockInterview() {
  const navigate = useNavigate()
  const { user, profile } = useAuth()
  const [booking, setBooking] = useState<Booking | null>(null)
  const [bookedSlotTime, setBookedSlotTime] = useState<string | null>(null)
  const [slots, setSlots] = useState<Slot[]>([])
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [schedulingId, setSchedulingId] = useState<string | null>(null)
  const [rescheduling, setRescheduling] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [contactErr, setContactErr] = useState<{ email?: string; phone?: string }>({})

  useEffect(() => {
    if (profile) {
      setContactEmail(profile.email ?? user?.email ?? '')
      setContactPhone(profile.mobile_number ?? '')
    }
  }, [profile, user])

  const isIndia = profile?.pricing_country === 'IN'
  const currency = isIndia ? 'INR' : 'USD'
  const baseAmount = isIndia ? 9900 : 1000
  const feePct = isIndia ? 3 : 5
  const totalAmount = Math.round(baseAmount * (1 + feePct / 100))

  useEffect(() => { load() }, [])

  async function load() {
    if (!user) return
    setLoading(true)
    const { data: latest } = await supabase.from('mock_interview_bookings')
      .select('*').eq('user_id', user.id).order('created_at', { ascending: false }).limit(1).maybeSingle()
    setBooking(latest as Booking | null)

    if (latest?.slot_id) {
      const { data: slot } = await supabase.from('mock_interview_slots').select('start_time').eq('id', latest.slot_id).maybeSingle()
      setBookedSlotTime(slot?.start_time ?? null)
    }

    if (!latest || latest.status === 'paid' || latest.status === 'booked') {
      const { data: openSlots } = await supabase.from('mock_interview_slots')
        .select('id, start_time').eq('status', 'open').gt('start_time', new Date().toISOString())
        .order('start_time', { ascending: true })
      setSlots((openSlots ?? []) as Slot[])
    }
    setLoading(false)
  }

  async function pay() {
    const emailErr = EMAIL_RE.test(contactEmail.trim()) ? undefined : 'Enter a valid email address.'
    const phoneErr = validateMobile(contactPhone, profile?.pricing_country) ?? undefined
    if (emailErr || phoneErr) { setContactErr({ email: emailErr, phone: phoneErr }); return }
    setContactErr({})

    setErr(null); setPaying(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const orderRes = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-mock-interview-order`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({
            contact_email: contactEmail.trim(),
            contact_phone: normalizeMobile(contactPhone, profile?.pricing_country),
          }) },
      )
      const order = await orderRes.json()
      if (!orderRes.ok) throw new Error(order.error || 'Could not start payment.')

      await openRazorpayCheckout(order, async (payment) => {
        const verifyRes = await fetch(
          `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/verify-mock-interview-payment`,
          { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
            body: JSON.stringify(payment) },
        )
        const result = await verifyRes.json()
        if (!verifyRes.ok) { setErr(result.error || 'Payment verification failed.'); setPaying(false); return }
        setPaying(false)
        await load()
      }, () => setPaying(false))
    } catch (e) {
      setErr((e as Error).message); setPaying(false)
    }
  }

  async function bookSlot(slotId: string) {
    if (!booking) return
    setSchedulingId(slotId); setErr(null)
    const { error } = await supabase.rpc('book_mock_interview_slot', { p_booking_id: booking.id, p_slot_id: slotId })
    if (error) { setErr(error.message); setSchedulingId(null); return }
    await load()
    setSchedulingId(null)
  }

  async function rescheduleTo(slotId: string) {
    if (!booking) return
    setSchedulingId(slotId); setErr(null)
    const { error } = await supabase.rpc('reschedule_mock_interview', { p_booking_id: booking.id, p_new_slot_id: slotId })
    if (error) { setErr(error.message); setSchedulingId(null); return }
    setRescheduling(false)
    await load()
    setSchedulingId(null)
  }

  const canReschedule = booking?.status === 'booked' && bookedSlotTime
    && new Date(bookedSlotTime).getTime() - Date.now() > 24 * 3600 * 1000

  const wrap: React.CSSProperties = { minHeight: '100vh', background: '#fafafa', fontFamily: "'Inter',sans-serif", padding: '0 24px' }
  const card: React.CSSProperties = { background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 16, padding: 28, maxWidth: 480, width: '100%' }

  if (loading) return <div style={wrap} />

  return (
    <div style={{ ...wrap, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 40, paddingBottom: 40 }}>
      <div style={card}>
        <Link to="/dashboard" style={{ fontSize: 13, color: '#9ca3af', textDecoration: 'none' }}>← Back to dashboard</Link>
        <h1 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 28, fontWeight: 400, margin: '12px 0 6px' }}>
          Mock Interview
        </h1>
        <p style={{ fontSize: 14, color: '#6b6b6b', marginBottom: 20 }}>
          A real 30-minute video interview over Google Meet with our team, plus feedback afterward.
        </p>

        {err && <p style={{ color: '#b91c1c', fontSize: 13, marginBottom: 16 }}>{err}</p>}

        {/* No booking yet, or a previous one never completed payment: show pay screen */}
        {(!booking || booking.status === 'cancelled') && (
          <>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 18, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
                <span style={{ color: '#6b6b6b' }}>Mock interview</span>
                <span style={{ fontWeight: 600 }}>{fmt(baseAmount, currency)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#9ca3af', marginBottom: 8 }}>
                <span>Processing fee ({feePct}%)</span>
                <span>{fmt(totalAmount - baseAmount, currency)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, paddingTop: 8, borderTop: '1px solid #e5e5e5' }}>
                <span>Total</span>
                <span>{fmt(totalAmount, currency)}</span>
              </div>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Email</label>
              <input type="email" value={contactEmail} onChange={e => { setContactEmail(e.target.value); setContactErr(p => ({ ...p, email: undefined })) }}
                placeholder="you@example.com" style={{
                  width: '100%', padding: '10px 12px', borderRadius: 8, fontSize: 14,
                  border: `1px solid ${contactErr.email ? '#dc2626' : '#e5e5e5'}`,
                }} />
              {contactErr.email && <p style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{contactErr.email}</p>}
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Phone (for WhatsApp)</label>
              <input type="tel" value={contactPhone} onChange={e => { setContactPhone(e.target.value); setContactErr(p => ({ ...p, phone: undefined })) }}
                placeholder={mobilePlaceholder(profile?.pricing_country)} style={{
                  width: '100%', padding: '10px 12px', borderRadius: 8, fontSize: 14,
                  border: `1px solid ${contactErr.phone ? '#dc2626' : '#e5e5e5'}`,
                }} />
              {contactErr.phone
                ? <p style={{ fontSize: 12, color: '#dc2626', marginTop: 4 }}>{contactErr.phone}</p>
                : <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 4 }}>{mobileHint(profile?.pricing_country)}</p>}
            </div>

            <p style={{ fontSize: 12, color: '#b5b5b5', marginBottom: 20 }}>
              This is a non-refundable, one-time purchase. After payment, you'll pick an available slot.
              We'll send your Google Meet link on WhatsApp before the interview. You can change your slot
              up to 24 hours before it starts.
            </p>
            <button onClick={pay} disabled={paying} style={{
              width: '100%', height: 48, background: '#0f0f0f', color: '#fff', border: 'none', borderRadius: 12,
              fontSize: 15, fontWeight: 600, cursor: paying ? 'default' : 'pointer', opacity: paying ? 0.6 : 1,
            }}>
              {paying ? 'Opening payment…' : `Pay ${fmt(totalAmount, currency)}`}
            </button>
          </>
        )}

        {/* Paid, needs a slot (first booking, or rescheduling an existing one) */}
        {booking && (booking.status === 'paid' || (booking.status === 'booked' && rescheduling)) && (
          <>
            <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
              {booking.status === 'paid' ? 'Pick a slot' : 'Pick a new slot'}
            </p>
            {slots.length === 0 && <p style={{ fontSize: 13, color: '#9ca3af' }}>No open slots right now — check back shortly or contact support.</p>}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 320, overflowY: 'auto' }}>
              {slots.map(s => (
                <button key={s.id}
                  onClick={() => booking.status === 'paid' ? bookSlot(s.id) : rescheduleTo(s.id)}
                  disabled={schedulingId === s.id}
                  style={{ textAlign: 'left', padding: '12px 14px', borderRadius: 10, border: '1px solid #e5e5e5',
                    background: '#fff', fontSize: 14, cursor: 'pointer' }}>
                  {new Date(s.start_time).toLocaleString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}
                  {schedulingId === s.id && ' …'}
                </button>
              ))}
            </div>
            {booking.status === 'booked' && (
              <button onClick={() => setRescheduling(false)} style={{ marginTop: 16, fontSize: 13, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer' }}>
                Cancel
              </button>
            )}
          </>
        )}

        {/* Booked and not currently rescheduling */}
        {booking && booking.status === 'booked' && !rescheduling && (
          <>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 18, marginBottom: 16 }}>
              <p style={{ fontSize: 13, color: '#166534', fontWeight: 600, marginBottom: 4 }}>Slot confirmed</p>
              <p style={{ fontSize: 15, fontWeight: 700 }}>
                {bookedSlotTime && new Date(bookedSlotTime).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' })}
              </p>
            </div>
            <p style={{ fontSize: 13, color: '#6b6b6b', marginBottom: 16 }}>
              We'll send your Google Meet link on WhatsApp before the interview.
            </p>
            {canReschedule ? (
              <button onClick={() => setRescheduling(true)} style={{
                width: '100%', height: 44, background: '#fff', color: '#0f0f0f', border: '1px solid #e5e5e5', borderRadius: 12,
                fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
                Change slot
              </button>
            ) : (
              <p style={{ fontSize: 12, color: '#b5b5b5' }}>
                Slots can only be changed more than 24 hours before the booked time.
              </p>
            )}
          </>
        )}

        {/* Terminal states */}
        {booking && booking.status === 'completed' && (
          <p style={{ fontSize: 14, color: '#16a34a', fontWeight: 600 }}>Interview completed. Thanks for taking it!</p>
        )}
        {booking && booking.status === 'no_show' && (
          <p style={{ fontSize: 14, color: '#b91c1c' }}>
            Marked as a no-show for your booked slot. Contact support if this is a mistake.
          </p>
        )}
      </div>
    </div>
  )
}
