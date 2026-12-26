import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { openRazorpayCheckout } from '../lib/razorpay'
import SlotCalendar from '../components/SlotCalendar'
import { normalizeMobile, validateMobile, mobileHint, mobilePlaceholder } from '../lib/phone'
import { DAY_MS, sessionTime, validMeetLink, type ReviewSchedule } from '../lib/sessionBooking'

interface Order extends ReviewSchedule {
  id: string
  resume_url: string | null
  currency: string
  base_amount_minor: number
  fee_pct: number
  total_amount_minor: number
  status: 'pending' | 'paid' | 'reviewed' | 'cancelled'
  feedback_notes: string | null
  feedback_file_url: string | null
  reviewed_at: string | null
}

function fmt(minor: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(minor / 100)
}

export default function ResumeReview() {
  const { user, profile } = useAuth()
  const [order, setOrder] = useState<Order | null>(null)
  const [lastReviewed, setLastReviewed] = useState<Order | null>(null)
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [contactEmail, setContactEmail] = useState('')
  const [contactPhone, setContactPhone] = useState('')
  const [scheduling, setScheduling] = useState(false)
  const [editing, setEditing] = useState(false)
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC'

  useEffect(() => { if (profile) setContactEmail(profile.email ?? user?.email ?? '') }, [profile, user])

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
    const { data: rows, error } = await supabase.from('resume_review_orders')
      .select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    if (error) { setLoadErr('Could not load your payment. Please retry before making another payment.'); setLoading(false); return }
    // Only an active paid order blocks a new purchase; once reviewed, the user can book another.
    const allRows = (rows ?? []) as Order[]
    const live = allRows.find(r => r.status === 'paid') ?? null
    const reviewed = live ? null : (allRows.find(r => r.status === 'reviewed') ?? null)
    setOrder(live)
    setLastReviewed(reviewed)
    setContactPhone(live?.contact_phone ?? profile?.mobile_number ?? '')
    setLoading(false)
  }

  async function bookTime(start: Date) {
    if (!order) return
    const phoneError = validateMobile(contactPhone, profile?.pricing_country)
    if (phoneError) { setErr(phoneError); return }
    setScheduling(true); setErr(null)
    try {
      const { error } = await supabase.rpc('book_resume_review_time', {
        p_order_id: order.id, p_start: start.toISOString(),
        p_phone: normalizeMobile(contactPhone, profile?.pricing_country),
        p_timezone: timezone, p_expected_start: order.slot_start ?? null,
      })
      if (error) throw error
      setEditing(false)
      await load()
    } catch (e) { setErr((e as Error).message || 'Could not save your session. Please retry.') }
    finally { setScheduling(false) }
  }

  async function pay() {
    if (!profile?.pricing_country) { setErr('Select your country in your profile before paying.'); return }
    setErr(null); setPaying(true)
    try {
      const { data: { session } } = await supabase.auth.getSession()
      const orderRes = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-resume-review-order`,
        { method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${session?.access_token}` },
          body: JSON.stringify({ contact_email: contactEmail.trim().toLowerCase() }) },
      )
      const orderData = await orderRes.json()
      if (!orderRes.ok) throw new Error(orderData.error || 'Could not start payment.')

      await openRazorpayCheckout(orderData, async (payment) => {
        try {
          // Fresh token: the modal may have been open long enough for the old one to expire.
          const { data: { session: verifySession } } = await supabase.auth.getSession()
          if (!verifySession) throw new Error('Session expired. Sign in again. If you were charged, your payment is safe: contact support with your payment ID.')
          const verifyRes = await fetch(
            `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/verify-resume-review-payment`,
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

  const wrap: React.CSSProperties = { minHeight: '100vh', background: '#fafafa', fontFamily: "'Inter',sans-serif", padding: '0 24px' }
  const card: React.CSSProperties = { background: '#fff', border: '1.5px solid #e8e8e8', borderRadius: 16, padding: 28, maxWidth: 480, width: '100%' }

  if (loading) return <div style={wrap} />

  return (
    <div style={{ ...wrap, display: 'flex', alignItems: 'center', justifyContent: 'center', paddingTop: 40, paddingBottom: 40 }}>
      <div style={card}>
        <Link to="/dashboard" style={{ fontSize: 13, color: '#9ca3af', textDecoration: 'none' }}>← Back to dashboard</Link>
        <h1 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 28, fontWeight: 400, margin: '12px 0 6px' }}>
          Resume Review
        </h1>
        <p style={{ fontSize: 14, color: '#6b6b6b', marginBottom: 20 }}>
          A live 1:1 session with our team. We go through the resume on your profile together.
        </p>

        {err && <p style={{ color: '#b91c1c', fontSize: 13, marginBottom: 16 }}>{err}</p>}

        {loadErr && <div role="alert"><p>{loadErr}</p><button onClick={load}>Retry</button></div>}

        {!loadErr && !order && lastReviewed && (
          <div style={{ marginBottom: 20 }}>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 18, marginBottom: 12 }}>
              <p style={{ fontSize: 13, color: '#166534', fontWeight: 600, marginBottom: 8 }}>Session complete</p>
              <p style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{lastReviewed.feedback_notes}</p>
            </div>
            {lastReviewed.feedback_file_url && (
              <button onClick={async () => {
                const { data } = await supabase.storage.from('resumes').createSignedUrl(lastReviewed.feedback_file_url!, 3600)
                if (data?.signedUrl) window.open(data.signedUrl, '_blank')
              }} style={{
                width: '100%', height: 44, background: '#fff', color: '#0f0f0f', border: '1px solid #e5e5e5',
                borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
                Download resume notes
              </button>
            )}
          </div>
        )}

        {!loadErr && (!order || order.status === 'cancelled') && (
          <>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 18, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
                <span style={{ color: '#6b6b6b' }}>Resume review</span>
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
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Contact email</label>
              <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                placeholder="you@example.com" style={{
                  width: '100%', padding: '10px 12px', borderRadius: 8, fontSize: 14, border: '1px solid #e5e5e5',
                }} />
            </div>
            <p style={{ fontSize: 12, color: '#b5b5b5', marginBottom: 20 }}>
              This is a non-refundable, one-time purchase. We review the resume currently on your
              profile — upload the version you want reviewed there first. After payment, choose your date,
              time and WhatsApp number. Book at least 24 hours ahead; our admin will send your
              Google Meet link on WhatsApp at least 24 hours before your session.
            </p>
            <button onClick={pay} disabled={paying || !profile?.pricing_country} style={{
              width: '100%', height: 48, background: '#0f0f0f', color: '#fff', border: 'none', borderRadius: 12,
              fontSize: 15, fontWeight: 600, cursor: paying ? 'default' : 'pointer', opacity: paying ? 0.6 : 1,
            }}>
              {paying ? 'Opening payment…' : `Pay ${fmt(totalAmount, currency)}`}
            </button>
          </>
        )}

        {!loadErr && order?.status === 'paid' && (
          <>
            <p style={{ color: '#166534', fontWeight: 600, marginBottom: 12 }}>Payment received</p>
            {(!order.slot_start || editing) ? <>
              <h2 style={{ fontSize: 17, fontWeight: 600 }}>Choose your session date and time</h2>
              <p style={{ fontSize: 13, color: '#6b6b6b', margin: '8px 0 16px' }}>
                Choose a time at least 24 hours ahead, within the next 60 days.
                Our admin will send your Google Meet link on WhatsApp at least 24 hours before your session.
              </p>
              <label htmlFor="review-whatsapp" style={{ display: 'block', fontSize: 13, fontWeight: 600 }}>WhatsApp number</label>
              <input id="review-whatsapp" type="tel" autoComplete="tel" value={contactPhone} disabled={scheduling}
                onChange={e => setContactPhone(e.target.value)} placeholder={mobilePlaceholder(profile?.pricing_country)}
                style={{ width: '100%', padding: 12, border: '1px solid #e5e5e5', borderRadius: 8, marginTop: 6 }} />
              <p style={{ fontSize: 12, color: '#6b6b6b', margin: '6px 0 16px' }}>{mobileHint(profile?.pricing_country)}</p>
              <SlotCalendar minStart={new Date(Date.now() + DAY_MS)} maxStart={new Date(Date.now() + 60 * DAY_MS)}
                busy={scheduling} confirmLabel={editing ? 'Update session' : 'Book session'} onConfirm={bookTime} />
              {editing && <button disabled={scheduling} onClick={() => { setEditing(false); setErr(null) }} style={{ marginTop: 12 }}>Cancel changes</button>}
            </> : <>
              <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 18 }}>
                <p style={{ color: '#166534', fontWeight: 600 }}>Session booked</p>
                <p style={{ fontWeight: 600, marginTop: 8 }}>{sessionTime(order.slot_start, order.user_timezone || timezone)}</p>
                <p style={{ fontSize: 13, marginTop: 8 }}>WhatsApp: {order.contact_phone}</p>
              </div>
              <p style={{ fontSize: 13, margin: '14px 0' }}>
                {order.meet_link_sent_at ? 'Admin marked your Google Meet link as sent on WhatsApp.' :
                  `Our admin will send your Google Meet link on WhatsApp by ${sessionTime(new Date(new Date(order.slot_start).getTime() - DAY_MS).toISOString(), order.user_timezone || timezone)}.`}
              </p>
              {order.meet_link && validMeetLink(order.meet_link) && <p style={{ marginBottom: 14 }}><a href={order.meet_link} target="_blank" rel="noopener noreferrer">Join Google Meet</a></p>}
              {new Date(order.slot_start).getTime() > Date.now() + DAY_MS
                ? <button onClick={() => { setContactPhone(order.contact_phone || ''); setEditing(true) }}>Change date, time or WhatsApp number</button>
                : <p style={{ fontSize: 12, color: '#6b6b6b' }}>For changes within 24 hours of your session, contact support@applymate.in.</p>}
            </>}
          </>
        )}

        {order && order.status === 'reviewed' && (
          <>
            <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 12, padding: 18, marginBottom: 16 }}>
              <p style={{ fontSize: 13, color: '#166534', fontWeight: 600, marginBottom: 8 }}>Session complete</p>
              <p style={{ fontSize: 14, whiteSpace: 'pre-wrap' }}>{order.feedback_notes}</p>
            </div>
            {order.feedback_file_url && (
              <button onClick={async () => {
                const { data } = await supabase.storage.from('resumes').createSignedUrl(order.feedback_file_url!, 3600)
                if (data?.signedUrl) window.open(data.signedUrl, '_blank')
              }} style={{
                width: '100%', height: 44, background: '#fff', color: '#0f0f0f', border: '1px solid #e5e5e5',
                borderRadius: 12, fontSize: 14, fontWeight: 600, cursor: 'pointer',
              }}>
                Download resume notes
              </button>
            )}
          </>
        )}
      </div>
    </div>
  )
}
