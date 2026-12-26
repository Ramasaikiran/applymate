import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { openRazorpayCheckout } from '../lib/razorpay'
import { validateMobile, normalizeMobile, mobileHint, mobilePlaceholder } from '../lib/phone'
import SlotCalendar from '../components/SlotCalendar'
import { track } from '../lib/analytics'
import { validMeetLink } from '../lib/sessionBooking'

const EMAIL_RE = /^[a-z0-9._%+-]+@gmail\.com$/i

interface Booking {
  id: string
  slot_id: string | null
  slot_start: string | null
  currency: string
  base_amount_minor: number
  fee_pct: number
  total_amount_minor: number
  status: 'pending' | 'paid' | 'booked' | 'completed' | 'cancelled' | 'no_show'
  reschedule_count: number
  meet_link: string | null
  contact_phone: string | null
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
  const [lastFinished, setLastFinished] = useState<Booking | null>(null)
  const [bookedSlotTime, setBookedSlotTime] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [scheduling, setScheduling] = useState(false)
  const [rescheduling, setRescheduling] = useState(false)
  const [loadErr, setLoadErr] = useState<string | null>(null)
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
  const feePct = isIndia ? 0 : 5
  const totalAmount = Math.round(baseAmount * (1 + feePct / 100))

  useEffect(() => { load() }, [user?.id])

  async function load() {
    if (!user) { setLoading(false); return }
    setLoading(true)
    setLoadErr(null)
    const { data: rows, error } = await supabase.from('mock_interview_bookings')
      .select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (error) { setLoadErr('Could not load your booking. Retry before making another payment.'); setLoading(false); return }
    // Only an active (paid or booked) session blocks a new purchase; once completed
    // or no-show, the user can book another mock interview.
    const allRows = (rows ?? []) as Booking[]
    const live = allRows.find(r => ['paid', 'booked'].includes(r.status)) ?? null
    const finished = live ? null : (allRows.find(r => ['completed', 'no_show'].includes(r.status)) ?? null)
    const latest = live
    setBooking(latest as Booking | null)
    setLastFinished(finished)

    if (latest?.slot_start) {
      setBookedSlotTime(latest.slot_start)
    } else if (latest?.slot_id) {
      // Older bookings made against an admin-created slot
      const { data: slot } = await supabase.from('mock_interview_slots').select('start_time').eq('id', latest.slot_id).maybeSingle()
      setBookedSlotTime(slot?.start_time ?? null)
    } else {
      setBookedSlotTime(null)
    }
    setLoading(false)
  }

  async function pay() {
    if (!profile?.pricing_country) { setErr('Select your country in your profile before paying.'); return }
    const emailErr = EMAIL_RE.test(contactEmail.trim()) ? undefined : 'Enter your Gmail address (name@gmail.com).'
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
            contact_email: contactEmail.trim().toLowerCase(),
            contact_phone: normalizeMobile(contactPhone, profile?.pricing_country),
          }) },
      )
      const order = await orderRes.json()
      if (!orderRes.ok) throw new Error(order.error || 'Could not start payment.')

      await openRazorpayCheckout(order, async (payment) => {
        try {
          // Fresh token: the modal may have been open long enough for the old one to expire.
          const { data: { session: verifySession } } = await supabase.auth.getSession()
          if (!verifySession) throw new Error('Session expired. Sign in again. If you were charged, your payment is safe: contact support with your payment ID.')
          const verifyRes = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/verify-mock-interview-payment`,
            { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${verifySession.access_token}` },
              body: JSON.stringify(payment) },
          )
          const result = await verifyRes.json().catch(() => ({}))
          if (!verifyRes.ok) throw new Error(result.error || 'Payment verification failed.')
        } catch (e) {
          setErr(((e as Error).message || 'Payment verification failed.') + ' If you were charged, it will be activated automatically within a few minutes, or contact support@applymate.in.')
        } finally {
          setPaying(false)
          await load()
        }
      }, () => setPaying(false))
    } catch (e) {
      setErr((e as Error).message); setPaying(false)
    }
  }

  const userTz = (() => { try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return null } })()

  async function bookTime(start: Date) {
    if (!booking) return
    setScheduling(true); setErr(null)
    const { error } = await supabase.rpc('book_mock_interview_time', {
      p_booking_id: booking.id, p_start: start.toISOString(), p_timezone: userTz,
    })
    if (error) { setErr(error.message); setScheduling(false); return }
    track('mock_interview_booked', {})
    await load()
    setScheduling(false)
  }

  async function rescheduleTo(start: Date) {
    if (!booking) return
    setScheduling(true); setErr(null)
    const { error } = await supabase.rpc('reschedule_mock_interview_time', {
      p_booking_id: booking.id, p_new_start: start.toISOString(), p_timezone: userTz,
    })
    if (error) { setErr(error.message); setScheduling(false); return }
    track('mock_interview_rescheduled', {})
    setRescheduling(false)
    await load()
    setScheduling(false)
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
          A real one-hour video interview over Google Meet with our team, plus feedback afterward.
        </p>

        {err && <p style={{ color: '#b91c1c', fontSize: 13, marginBottom: 16 }}>{err}</p>}

        {loadErr && <div role="alert"><p>{loadErr}</p><button onClick={load}>Retry</button></div>}

        {/* Terminal notice for most recent finished session (still allows booking another) */}
        {!loadErr && !booking && lastFinished?.status === 'completed' && (
          <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 14, marginBottom: 16 }}>
            <p style={{ fontSize: 14, color: '#166534', fontWeight: 600 }}>Interview completed. Thanks for taking it!</p>
            <p style={{ fontSize: 13, color: '#166534', marginTop: 4 }}>You can book another mock interview below.</p>
          </div>
        )}
        {!loadErr && !booking && lastFinished?.status === 'no_show' && (
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 12, padding: 14, marginBottom: 16 }}>
            <p style={{ fontSize: 14, color: '#b91c1c' }}>
              Marked as a no-show for your previous slot. Contact support if this is a mistake, or book another session below.
            </p>
          </div>
        )}

        {/* No live booking (none, cancelled, completed, or an abandoned pending order): show pay screen */}
        {!loadErr && (!booking || booking.status === 'cancelled' || booking.status === 'pending') && (
          <>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 18, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
                <span style={{ color: '#6b6b6b' }}>Mock interview</span>
                <span style={{ fontWeight: 600 }}>{fmt(baseAmount, currency)}</span>
              </div>
              {feePct > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 13, color: '#9ca3af', marginBottom: 8 }}>
                  <span>Processing fee ({feePct}%)</span>
                  <span>{fmt(totalAmount - baseAmount, currency)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 15, fontWeight: 700, paddingTop: 8, borderTop: '1px solid #e5e5e5' }}>
                <span>Total</span>
                <span>{fmt(totalAmount, currency)}</span>
              </div>
            </div>
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Email</label>
              <input type="email" value={contactEmail} onChange={e => { setContactEmail(e.target.value); setContactErr(p => ({ ...p, email: undefined })) }}
                placeholder="you@gmail.com" style={{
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
              This is a non-refundable, one-time purchase. After payment, you'll pick any date and time that suits you.
              We'll send your Google Meet link on WhatsApp 24 hours before the interview. You can change your slot
              up to 24 hours before it starts.
            </p>
            <button onClick={pay} disabled={paying || !profile?.pricing_country} style={{
              width: '100%', height: 48, background: '#0f0f0f', color: '#fff', border: 'none', borderRadius: 12,
              fontSize: 15, fontWeight: 600, cursor: paying ? 'default' : 'pointer', opacity: paying ? 0.6 : 1,
            }}>
              {paying ? 'Opening payment…' : `Pay ${fmt(totalAmount, currency)}`}
            </button>
          </>
        )}

        {/* Paid, needs a slot (first booking, or rescheduling an existing one) */}
        {!loadErr && booking && (booking.status === 'paid' || (booking.status === 'booked' && rescheduling)) && (
          <>
            <p style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
              {booking.status === 'paid' ? 'Payment received — choose your date and time' : 'Pick a new date and time'}
            </p>
            <p style={{ fontSize: 12.5, color: '#9ca3af', marginBottom: 14 }}>
              Choose a time at least 24 hours from now. We'll send your Google Meet link on WhatsApp 24 hours before.
            </p>
            <SlotCalendar
              minStart={new Date(Date.now() + 24 * 3600 * 1000)}
              maxStart={new Date(Date.now() + 60 * 24 * 3600 * 1000)}
              busy={scheduling}
              confirmLabel={booking.status === 'paid' ? 'Book' : 'Move to'}
              onConfirm={booking.status === 'paid' ? bookTime : rescheduleTo}
            />
            {booking.status === 'booked' && (
              <button onClick={() => setRescheduling(false)} style={{ marginTop: 16, fontSize: 13, color: '#9ca3af', background: 'none', border: 'none', cursor: 'pointer' }}>
                Cancel
              </button>
            )}
          </>
        )}

        {/* Booked and not currently rescheduling */}
        {!loadErr && booking && booking.status === 'booked' && !rescheduling && (
          <>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 18, marginBottom: 16 }}>
              <p style={{ fontSize: 13, color: '#166534', fontWeight: 600, marginBottom: 4 }}>Slot confirmed</p>
              <p style={{ fontSize: 15, fontWeight: 700 }}>
                {bookedSlotTime && new Date(bookedSlotTime).toLocaleString('en-IN', { dateStyle: 'full', timeStyle: 'short' })}
              </p>
            </div>
            <p style={{ fontSize: 13, color: '#6b6b6b', marginBottom: 16 }}>
              We'll send your Google Meet link on WhatsApp 24 hours before the interview.
            </p>
            {booking.contact_phone && <p style={{ fontSize: 13, marginBottom: 12 }}>WhatsApp: {booking.contact_phone}</p>}
            {booking.meet_link && validMeetLink(booking.meet_link) && <p style={{ marginBottom: 16 }}>
              <a href={booking.meet_link} target="_blank" rel="noopener noreferrer">Join Google Meet</a>
            </p>}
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

        {/* Terminal states (fallback) */}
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
