import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import { uploadResumeWithProgress } from '../../lib/uploadResume'
import AdminNav from './AdminNav'
import AdminReviewSchedule from '../../components/AdminReviewSchedule'
import { type ReviewSchedule } from '../../lib/sessionBooking'

interface Order extends ReviewSchedule {
  id: string
  user_id: string
  resume_url: string | null
  currency: string
  total_amount_minor: number
  status: 'pending' | 'paid' | 'reviewed' | 'cancelled'
  contact_email: string | null
  feedback_notes: string | null
  feedback_file_url: string | null
  created_at: string
  reviewed_at: string | null
  user_name?: string
}

function fmtAmount(minor: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(minor / 100)
}

export default function AdminResumeReviews() {
  const [orders, setOrders] = useState<Order[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [notes, setNotes] = useState<Record<string, string>>({})
  const [rowErr, setRowErr] = useState<Record<string, string>>({})
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    setLoadErr(null)
    const { data: rows, error } = await supabase.from('resume_review_orders')
      .select('*').order('created_at', { ascending: false })
    if (error) { setLoadErr(error.message); setLoading(false); return }
    const list = (rows ?? []) as Order[]

    const ids = Array.from(new Set(list.map(o => o.user_id)))
    const { data: people } = ids.length
      ? await supabase.from('profiles').select('id, full_name').in('id', ids)
      : { data: [] }
    const byId = new Map((people ?? []).map(p => [p.id, p]))

    const merged = list.map(o => ({ ...o, user_name: byId.get(o.user_id)?.full_name ?? 'Unknown' }))
    merged.sort((a, b) => {
      if (a.status === 'paid' && b.status !== 'paid') return -1
      if (b.status === 'paid' && a.status !== 'paid') return 1
      if (a.status === 'paid' && b.status === 'paid' && (a.slot_start || b.slot_start)) {
        return (a.slot_start ? new Date(a.slot_start).getTime() : Infinity) - (b.slot_start ? new Date(b.slot_start).getTime() : Infinity)
      }
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
    setOrders(merged)
    setLoading(false)
  }

  async function viewResume(path: string) {
    const { data, error } = await supabase.storage.from('resumes').createSignedUrl(path, 3600)
    if (data?.signedUrl) window.open(data.signedUrl, '_blank')
    else if (error) alert(error.message)
  }

  async function complete(o: Order, feedbackFilePath: string | null) {
    const text = (notes[o.id] ?? '').trim()
    if (!text) { setRowErr(p => ({ ...p, [o.id]: 'Enter session notes first.' })); return }
    setBusyId(o.id); setRowErr(p => ({ ...p, [o.id]: '' }))
    const { error } = await supabase.rpc('admin_complete_resume_review', {
      p_order_id: o.id, p_feedback_notes: text, p_feedback_file_url: feedbackFilePath,
    })
    if (error) setRowErr(p => ({ ...p, [o.id]: error.message }))
    await load(); setBusyId(null)
  }

  async function handleFeedbackFile(o: Order, file: File | null) {
    if (!file) { complete(o, null); return }
    setBusyId(o.id); setRowErr(p => ({ ...p, [o.id]: '' }))
    try {
      const path = `${o.user_id}/review-feedback-${Date.now()}-${file.name}`
      await uploadResumeWithProgress(file, path)
      await complete(o, path)
    } catch (e) {
      setRowErr(p => ({ ...p, [o.id]: (e as Error).message }))
      setBusyId(null)
    }
  }

  const now = Date.now()
  const visible = showAll ? orders : orders.filter(o => o.status === 'paid' || o.status === 'reviewed')

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa', fontFamily: "'Inter',sans-serif" }}>
      <AdminNav title="Resume reviews" />
      <div style={{ maxWidth: 960, margin: '0 auto', padding: '28px 24px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <h1 style={{ fontSize: 20, fontWeight: 700 }}>Resume reviews</h1>
          <label style={{ fontSize: 13, color: '#6b6b6b', display: 'flex', alignItems: 'center', gap: 6 }}>
            <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} />
            Show unpaid &amp; cancelled
          </label>
        </div>

        <p style={{ fontSize: 13, color: '#6b6b6b', marginBottom: 16 }}>Send each scheduled review’s Google Meet link on WhatsApp at least 24 hours before the selected time. Scheduled reviews appear first, earliest first.</p>
        <button onClick={load} disabled={loading} style={{ marginBottom: 16 }}>Refresh bookings</button>
        {loadErr && <p style={{ color: '#b91c1c', fontSize: 13 }}>{loadErr}</p>}
        {loading ? <p style={{ fontSize: 13, color: '#9ca3af' }}>Loading…</p> : visible.length === 0 ? (
          <p style={{ fontSize: 13, color: '#9ca3af' }}>No resume reviews yet.</p>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            {visible.map(o => (
              <div key={o.id} style={{ background: '#fff', border: '1px solid #e8e8e8', borderRadius: 12, padding: 16 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginBottom: 8 }}>
                  <div>
                    <strong style={{ fontSize: 14 }}>{o.user_name}</strong>
                    <span style={{ fontSize: 12, color: '#9ca3af', marginLeft: 8 }}>{o.contact_email}</span>
                  </div>
                  <span style={{
                    fontSize: 11, fontWeight: 700, padding: '3px 9px', borderRadius: 999,
                    background: o.status === 'paid' ? '#fef3c7' : o.status === 'reviewed' ? '#dcfce7' : '#f3f4f6',
                    color: o.status === 'paid' ? '#92400e' : o.status === 'reviewed' ? '#166534' : '#6b7280',
                  }}>{o.status}</span>
                </div>
                <div style={{ fontSize: 12, color: '#9ca3af', marginBottom: 10 }}>
                  {fmtAmount(o.total_amount_minor, o.currency)} · {new Date(o.created_at).toLocaleString('en-IN')}
                </div>
                {o.resume_url && (
                  <button onClick={() => viewResume(o.resume_url!)} style={{
                    fontSize: 12, fontWeight: 600, color: '#0f0f0f', background: '#f5f5f5',
                    border: 'none', borderRadius: 7, padding: '6px 12px', cursor: 'pointer', marginBottom: 10,
                  }}>
                    View submitted resume
                  </button>
                )}

                <AdminReviewSchedule order={o} onSaved={load} />

                {o.status === 'paid' && o.slot_start && new Date(o.slot_start).getTime() <= now && (
                  <>
                    <textarea value={notes[o.id] ?? ''} onChange={e => setNotes(p => ({ ...p, [o.id]: e.target.value }))}
                      placeholder="Session notes / key takeaways (shown to the candidate after the live session)" rows={3} style={{
                        width: '100%', padding: '8px 10px', borderRadius: 8, fontSize: 13,
                        border: '1px solid #e5e5e5', marginBottom: 8, fontFamily: "'Inter',sans-serif",
                      }} />
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                      <input type="file" accept=".pdf" disabled={busyId === o.id}
                        onChange={e => handleFeedbackFile(o, e.target.files?.[0] ?? null)}
                        style={{ fontSize: 12 }} />
                      <button disabled={busyId === o.id} onClick={() => complete(o, null)} style={{
                        fontSize: 12, fontWeight: 600, color: '#fff', background: '#0f0f0f',
                        border: 'none', borderRadius: 7, padding: '7px 14px', cursor: 'pointer',
                        opacity: busyId === o.id ? 0.6 : 1,
                      }}>
                        Mark reviewed (notes only)
                      </button>
                    </div>
                    {rowErr[o.id] && <p style={{ fontSize: 12, color: '#dc2626', marginTop: 6 }}>{rowErr[o.id]}</p>}
                  </>
                )}

                {o.status === 'paid' && o.slot_start && new Date(o.slot_start).getTime() > now && (
                  <p style={{ fontSize: 12, color: '#6b6b6b' }}>
                    Session notes and completion unlock once the scheduled session time has arrived.
                  </p>
                )}

                {o.status === 'reviewed' && (
                  <p style={{ fontSize: 13, color: '#166534', whiteSpace: 'pre-wrap' }}>{o.feedback_notes}</p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
