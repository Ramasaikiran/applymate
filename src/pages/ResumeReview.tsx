import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { openRazorpayCheckout } from '../lib/razorpay'

interface Order {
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
  const [loading, setLoading] = useState(true)
  const [paying, setPaying] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const [contactEmail, setContactEmail] = useState('')

  useEffect(() => { if (profile) setContactEmail(profile.email ?? user?.email ?? '') }, [profile, user])

  const isIndia = profile?.pricing_country === 'IN'
  const currency = isIndia ? 'INR' : 'USD'
  const baseAmount = isIndia ? 9900 : 1000
  const feePct = isIndia ? 3 : 5
  const totalAmount = Math.round(baseAmount * (1 + feePct / 100))

  useEffect(() => { load() }, [user?.id])

  async function load() {
    if (!user) { setLoading(false); return }
    setLoading(true)
    const { data: rows } = await supabase.from('resume_review_orders')
      .select('*').eq('user_id', user.id).order('created_at', { ascending: false })
    const live = ((rows ?? []) as Order[]).find(r => ['paid', 'reviewed'].includes(r.status)) ?? null
    setOrder(live)
    setLoading(false)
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

        {(!order || order.status === 'cancelled') && (
          <>
            <div style={{ background: '#f7f7f7', borderRadius: 12, padding: 18, marginBottom: 20 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 14, marginBottom: 8 }}>
                <span style={{ color: '#6b6b6b' }}>Resume review</span>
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
              <label style={{ display: 'block', fontSize: 13, fontWeight: 600, marginBottom: 6 }}>Email to schedule your session</label>
              <input type="email" value={contactEmail} onChange={e => setContactEmail(e.target.value)}
                placeholder="you@example.com" style={{
                  width: '100%', padding: '10px 12px', borderRadius: 8, fontSize: 14, border: '1px solid #e5e5e5',
                }} />
            </div>
            <p style={{ fontSize: 12, color: '#b5b5b5', marginBottom: 20 }}>
              This is a non-refundable, one-time purchase. We review the resume currently on your
              profile — upload the version you want reviewed there first. After payment, our team
              contacts you by email to schedule your live session.
            </p>
            <button onClick={pay} disabled={paying || !profile?.pricing_country} style={{
              width: '100%', height: 48, background: '#0f0f0f', color: '#fff', border: 'none', borderRadius: 12,
              fontSize: 15, fontWeight: 600, cursor: paying ? 'default' : 'pointer', opacity: paying ? 0.6 : 1,
            }}>
              {paying ? 'Opening payment…' : `Pay ${fmt(totalAmount, currency)}`}
            </button>
          </>
        )}

        {order && order.status === 'paid' && (
          <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: 18 }}>
            <p style={{ fontSize: 13, color: '#92400e', fontWeight: 600, marginBottom: 4 }}>Payment received</p>
            <p style={{ fontSize: 13, color: '#6b6b6b' }}>
              Our team will contact you by email to schedule your live 1:1 session.
            </p>
          </div>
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
