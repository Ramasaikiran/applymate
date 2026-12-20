import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import { DAY_MS, sessionTime, validMeetLink, reviewWhatsAppUrl, type ReviewSchedule } from '../lib/sessionBooking'

interface Props {
  order: ReviewSchedule & { id: string; status: string }
  onSaved: () => Promise<void>
}

export default function AdminReviewSchedule({ order, onSaved }: Props) {
  const [link, setLink] = useState(order.meet_link || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [now, setNow] = useState(Date.now())
  useEffect(() => { setLink(order.meet_link || '') }, [order.meet_link])
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(timer) }, [])

  async function save(markSent: boolean) {
    if (!markSent && !validMeetLink(link.trim())) { setError('Enter a Google Meet link such as https://meet.google.com/abc-defg-hij.'); return }
    setBusy(true); setError('')
    try {
      const { error: rpcError } = markSent
        ? await supabase.rpc('admin_mark_resume_review_link_sent', {
          p_order_id: order.id, p_expected_start: order.slot_start,
          p_expected_link: order.meet_link, p_expected_phone: order.contact_phone,
        })
        : await supabase.rpc('admin_save_resume_review_meet_link', {
          p_order_id: order.id, p_link: link.trim(), p_expected_start: order.slot_start,
        })
      if (rpcError) throw rpcError
      await onSaved()
    } catch (e) { setError((e as Error).message || 'Could not save. Please retry.') }
    finally { setBusy(false) }
  }

  if (!order.slot_start) return order.status === 'paid'
    ? <p style={{ fontSize: 13, marginBottom: 12 }}>Awaiting date, time and WhatsApp number from the user.</p> : null

  const start = new Date(order.slot_start).getTime()
  const deadline = start - DAY_MS
  const overdue = order.status === 'paid' && !order.meet_link_sent_at && now >= deadline
  const wa = reviewWhatsAppUrl(order)
  const unsaved = link.trim() !== (order.meet_link || '')
  const btn: React.CSSProperties = { padding: '8px 12px', border: '1px solid #ddd', borderRadius: 8, background: '#fff', fontSize: 13 }

  return <section aria-label="Session scheduling" style={{ padding: 14, marginBottom: 16, background: overdue ? '#fef2f2' : '#f9fafb', borderRadius: 10 }}>
    <p style={{ fontSize: 14, fontWeight: 600 }}>Session: {sessionTime(order.slot_start, 'Asia/Kolkata')}</p>
    {order.user_timezone && !['Asia/Kolkata', 'Asia/Calcutta'].includes(order.user_timezone) &&
      <p style={{ fontSize: 12 }}>User’s time: {sessionTime(order.slot_start, order.user_timezone)}</p>}
    <p style={{ fontSize: 13, marginTop: 6 }}>WhatsApp: {order.contact_phone || 'Not provided'}</p>
    <p style={{ fontSize: 13, margin: '8px 0', color: overdue ? '#b91c1c' : '#166534' }}>
      {order.meet_link_sent_at ? `Marked sent: ${sessionTime(order.meet_link_sent_at, 'Asia/Kolkata')}` :
        `${overdue ? (now >= start ? 'Session time passed — link not marked sent. ' : 'Overdue — send now. ') : ''}Send link by: ${sessionTime(new Date(deadline).toISOString(), 'Asia/Kolkata')}`}
    </p>
    {order.status === 'paid' && <>
      <label htmlFor={`meet-${order.id}`} style={{ display: 'block', fontSize: 13 }}>Google Meet link</label>
      <div style={{ display: 'flex', gap: 8, margin: '6px 0 10px', flexWrap: 'wrap' }}>
        <input id={`meet-${order.id}`} type="url" value={link} disabled={busy} onChange={e => setLink(e.target.value)}
          placeholder="https://meet.google.com/abc-defg-hij"
          style={{ flex: 1, minWidth: 200, padding: 8, border: '1px solid #ddd', borderRadius: 8 }} />
        <button disabled={busy} onClick={() => save(false)} style={btn}>Save Meet link</button>
      </div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
        {wa && !unsaved && !busy && <a href={wa} target="_blank" rel="noopener noreferrer" style={{ ...btn, color: '#166534' }}>Open WhatsApp message</a>}
        {!order.meet_link_sent_at && <button disabled={busy || !wa || unsaved} onClick={() => save(true)} style={btn}>Mark as sent on WhatsApp</button>}
      </div>
      <p style={{ fontSize: 12, color: '#6b6b6b', marginTop: 8 }}>
        Save the link, send the pre-filled message in WhatsApp, then mark it sent here. Opening WhatsApp does not send it automatically.
      </p>
    </>}
    {error && <p role="alert" style={{ color: '#b91c1c', fontSize: 13, marginTop: 8 }}>{error}</p>}
  </section>
}
