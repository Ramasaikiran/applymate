import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import AdminNav from './AdminNav'

// Users pick any date and time themselves, so there are no slots to manage here.
// This page is the work queue: who booked, when, and who still needs their
// Google Meet link sent on WhatsApp (24 hours before the interview).

interface Booking {
  id: string
  user_id: string
  slot_id: string | null
  slot_start: string | null
  currency: string
  total_amount_minor: number
  status: 'pending' | 'paid' | 'booked' | 'completed' | 'cancelled' | 'no_show'
  meet_link_sent: boolean
  meet_link: string | null
  user_timezone: string | null
  reschedule_count: number
  created_at: string
  booked_at: string | null
  contact_email: string | null
  contact_phone: string | null
  user_name?: string
  when?: string | null   // interview start (new bookings: slot_start; older ones: their slot)
}

const HOUR = 3600 * 1000

function fmtAmount(minor: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(minor / 100)
}
function fmtIn(iso: string, tz: string) {
  try { return new Date(iso).toLocaleString('en-IN', { timeZone: tz, weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) }
  catch { return new Date(iso).toLocaleString('en-IN', { timeZone: 'UTC', weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) + ' UTC' }
}
const MEET_RE = /^https:\/\/meet\.google\.com\/[a-z0-9-]+/i

export default function AdminMockInterviews() {
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [links, setLinks] = useState<Record<string, string>>({})
  const [rowErr, setRowErr] = useState<Record<string, string>>({})
  const [loadErr, setLoadErr] = useState<string | null>(null)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    setLoadErr(null)
    const { data: bookingRows, error: bookingsErr } = await supabase.from('mock_interview_bookings')
      .select('*').order('created_at', { ascending: false })
    if (bookingsErr) { setLoadErr(bookingsErr.message); setLoading(false); return }
    const rows = (bookingRows ?? []) as Booking[]

    const ids = Array.from(new Set(rows.map(b => b.user_id)))
    const { data: people } = ids.length
      ? await supabase.from('profiles').select('id, full_name').in('id', ids)
      : { data: [] }
    const byId = new Map((people ?? []).map(p => [p.id, p]))

    // Older bookings were made against admin-created slots
    const slotIds = rows.filter(b => !b.slot_start && b.slot_id).map(b => b.slot_id as string)
    const { data: slotRows } = slotIds.length
      ? await supabase.from('mock_interview_slots').select('id, start_time').in('id', slotIds)
      : { data: [] }
    const slotTime = new Map((slotRows ?? []).map(s => [s.id, s.start_time as string]))

    const merged = rows.map(b => ({
      ...b,
      user_name: byId.get(b.user_id)?.full_name ?? 'Unknown',
      when: b.slot_start ?? (b.slot_id ? slotTime.get(b.slot_id) ?? null : null),
    }))
    // Upcoming interviews first (soonest first), everything else after, newest first
    merged.sort((a, b) => {
      const au = a.status === 'booked' && a.when, bu = b.status === 'booked' && b.when
      if (au && bu) return new Date(a.when!).getTime() - new Date(b.when!).getTime()
      if (au) return -1
      if (bu) return 1
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    })
    setBookings(merged)
    setLinks(Object.fromEntries(merged.filter(b => b.meet_link).map(b => [b.id, b.meet_link as string])))
    setLoading(false)
  }

  async function saveLink(b: Booking) {
    const link = (links[b.id] ?? '').trim()
    if (!MEET_RE.test(link)) { setRowErr(p => ({ ...p, [b.id]: 'Enter a Google Meet link (https://meet.google.com/...)' })); return }
    setBusyId(b.id); setRowErr(p => ({ ...p, [b.id]: '' }))
    const { error } = await supabase.rpc('admin_save_meet_link', { p_booking_id: b.id, p_link: link })
    if (error) setRowErr(p => ({ ...p, [b.id]: error.message }))
    await load(); setBusyId(null)
  }
  async function markSent(b: Booking) {
    if (!b.meet_link) { setRowErr(p => ({ ...p, [b.id]: 'Save the Meet link first.' })); return }
    setBusyId(b.id); setRowErr(p => ({ ...p, [b.id]: '' }))
    const { error } = await supabase.rpc('admin_mark_meet_link_sent', { p_booking_id: b.id })
    if (error) setRowErr(p => ({ ...p, [b.id]: error.message }))
    await load(); setBusyId(null)
  }
  async function setStatus(id: string, status: 'completed' | 'no_show' | 'cancelled') {
    setBusyId(id); setRowErr(p => ({ ...p, [id]: '' }))
    const { error } = await supabase.rpc('admin_set_mock_interview_status', { p_booking_id: id, p_status: status })
    if (error) setRowErr(p => ({ ...p, [id]: error.message }))
    await load(); setBusyId(null)
  }

  function whatsappUrl(b: Booking) {
    const digits = (b.contact_phone ?? '').replace(/\D/g, '')
    if (!digits || !b.when || !b.meet_link) return null
    const first = (b.user_name ?? '').split(' ')[0] || 'there'
    const text = `Hi ${first}, your ApplyMate mock interview is on ${fmtIn(b.when, b.user_timezone || 'Asia/Kolkata')}` +
      `${b.user_timezone ? ` (${b.user_timezone})` : ' IST'}. Join on Google Meet: ${b.meet_link}`
    return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`
  }

  const now = Date.now()
  // Only upcoming interviews need a link; past ones just need an outcome
  const needLink = bookings.filter(b => b.status === 'booked' && !b.meet_link_sent && (!b.when || new Date(b.when).getTime() > now))
  const visible = showAll ? bookings : bookings.filter(b => b.status !== 'pending')
  const th: React.CSSProperties = { padding: '8px 6px' }
  const td: React.CSSProperties = { padding: '10px 6px', verticalAlign: 'top' }
  const btn: React.CSSProperties = { border: '1px solid #e5e5e5', background: '#fff', borderRadius: 6, padding: '4px 9px', fontSize: 12, cursor: 'pointer' }

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa' }}>
      <AdminNav title="Mock interviews" />
      <div style={{ maxWidth: 1150, margin: '0 auto', padding: '32px 24px' }}>
        <p style={{ fontSize: 13, color: '#6b6b6b', marginBottom: 16 }}>
          Users pick their own date and time (at least 24 hours ahead). Send each Google Meet link on WhatsApp 24 hours before the interview.
        </p>
        <div style={{ display: 'flex', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
          <div style={{ background: '#fff', border: '1px solid #e8e8e8', borderRadius: 12, padding: '12px 18px' }}>
            <div style={{ fontSize: 22, fontWeight: 700 }}>{needLink.length}</div>
            <div style={{ fontSize: 12, color: '#6b6b6b' }}>waiting for Meet link</div>
          </div>
          <div style={{ background: '#fff', border: '1px solid #e8e8e8', borderRadius: 12, padding: '12px 18px' }}>
            <div style={{ fontSize: 22, fontWeight: 700, color: '#b91c1c' }}>
              {needLink.filter(b => b.when && new Date(b.when).getTime() - 24 * HOUR < now).length}
            </div>
            <div style={{ fontSize: 12, color: '#6b6b6b' }}>send-by time already passed</div>
          </div>
        </div>

        <p style={{ fontSize: 12, color: '#6b6b6b', marginBottom: 12 }}>Save the Meet link, open the WhatsApp message, press Send in WhatsApp, then mark it sent here.</p>
        <button onClick={load} disabled={loading} style={{ ...btn, marginBottom: 12 }}>Refresh bookings</button>
        <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Bookings</h2>
        <label style={{ fontSize: 12, color: '#6b6b6b', display: 'block', marginBottom: 8 }}>
          <input type="checkbox" checked={showAll} onChange={e => setShowAll(e.target.checked)} /> Show unpaid (pending) orders
        </label>
        {loadErr && <p style={{ color: '#b91c1c', fontSize: 13 }}>Could not load bookings: {loadErr}</p>}
        {loading ? <p>Loading…</p> : loadErr ? null : visible.length === 0 ? <p style={{ fontSize: 13, color: '#9ca3af' }}>No bookings yet.</p> : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ textAlign: 'left', borderBottom: '1px solid #e5e5e5', color: '#6b6b6b' }}>
                  <th style={th}>Name</th><th style={th}>Contact</th><th style={th}>Interview time</th>
                  <th style={th}>Send link by</th><th style={th}>Paid</th><th style={th}>Status</th>
                  <th style={th}>Meet link &amp; WhatsApp</th><th style={th}>Outcome</th>
                </tr>
              </thead>
              <tbody>
                {visible.map(b => {
                  const sendBy = b.when ? new Date(b.when).getTime() - 24 * HOUR : null
                  const isPast = !!b.when && new Date(b.when).getTime() <= now
                  const overdue = b.status === 'booked' && !b.meet_link_sent && !isPast && sendBy !== null && sendBy < now
                  const isNew = b.status === 'booked' && !b.meet_link_sent && b.booked_at && now - new Date(b.booked_at).getTime() < 48 * HOUR
                  const wa = whatsappUrl(b)
                  const digits = (b.contact_phone ?? '').replace(/\D/g, '')
                  return (
                    <tr key={b.id} style={{ borderBottom: '1px solid #f0f0f0', background: overdue ? '#fef2f2' : undefined }}>
                      <td style={td}>
                        {b.user_name}
                        {isNew && <span style={{ marginLeft: 6, background: '#0f0f0f', color: '#fff', borderRadius: 999, padding: '1px 7px', fontSize: 10, fontWeight: 700 }}>NEW</span>}
                      </td>
                      <td style={td}>
                        <div>{b.contact_email}</div>
                        <div style={{ color: '#6b6b6b' }}>{b.contact_phone}</div>
                      </td>
                      <td style={td}>
                        {b.when ? <>
                          <div style={{ fontWeight: 600 }}>{fmtIn(b.when, 'Asia/Kolkata')} IST</div>
                          {b.user_timezone && b.user_timezone !== 'Asia/Kolkata' && b.user_timezone !== 'Asia/Calcutta' &&
                            <div style={{ color: '#6b6b6b' }}>{fmtIn(b.when, b.user_timezone)} ({b.user_timezone})</div>}
                        </> : '—'}
                        {b.reschedule_count > 0 && <div style={{ color: '#9ca3af' }}>Rescheduled ×{b.reschedule_count}</div>}
                      </td>
                      <td style={td}>
                        {b.status === 'booked' && sendBy !== null
                          ? (isPast ? <span style={{ color: '#9ca3af' }}>Interview time passed</span> : b.meet_link_sent
                              ? <span style={{ color: '#16a34a' }}>Sent ✓</span>
                              : <span style={{ color: overdue ? '#b91c1c' : '#0f0f0f', fontWeight: overdue ? 700 : 500 }}>
                                  {overdue ? 'Overdue: send now' : fmtIn(new Date(sendBy).toISOString(), 'Asia/Kolkata') + ' IST'}
                                </span>)
                          : '—'}
                      </td>
                      <td style={td}>{['paid', 'booked', 'completed', 'no_show'].includes(b.status) ? fmtAmount(b.total_amount_minor, b.currency) : '—'}</td>
                      <td style={td}>{b.status}</td>
                      <td style={{ ...td, minWidth: 260 }}>
                        {b.status === 'booked' && (
                          <>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <input value={links[b.id] ?? ''} onChange={e => setLinks(p => ({ ...p, [b.id]: e.target.value }))}
                                placeholder="https://meet.google.com/abc-defg-hij"
                                style={{ flex: 1, minWidth: 0, padding: '5px 8px', borderRadius: 6, border: '1px solid #e5e5e5', fontSize: 12 }} />
                              <button onClick={() => saveLink(b)} disabled={busyId === b.id} style={btn}>Save</button>
                            </div>
                            {rowErr[b.id] && <div style={{ color: '#b91c1c', fontSize: 11, marginTop: 4 }}>{rowErr[b.id]}</div>}
                            <div style={{ display: 'flex', gap: 6, marginTop: 6, flexWrap: 'wrap' }}>
                              {wa
                                ? <a href={wa} target="_blank" rel="noopener noreferrer"
                                    style={{ ...btn, background: '#25d366', color: '#fff', border: 'none', textDecoration: 'none' }}>Open WhatsApp message</a>
                                : <span style={{ fontSize: 11, color: '#9ca3af' }}>{digits ? 'Save the Meet link to enable WhatsApp' : 'No phone number'}</span>}
                              {!b.meet_link_sent && <button onClick={() => markSent(b)} disabled={busyId === b.id || !b.meet_link} style={btn}>Mark sent</button>}
                            </div>
                          </>
                        )}
                      </td>
                      <td style={td}>
                        {b.status === 'booked' && isPast && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => setStatus(b.id, 'completed')} disabled={busyId === b.id} style={btn}>Completed</button>
                            <button onClick={() => setStatus(b.id, 'no_show')} disabled={busyId === b.id} style={btn}>No-show</button>
                          </div>
                        )}
                        {b.status === 'booked' && !isPast && (
                          <span style={{ fontSize: 12, color: '#9ca3af' }}>Available after session time</span>
                        )}
                        {b.status !== 'booked' && rowErr[b.id] && <div style={{ color: '#b91c1c', fontSize: 11 }}>{rowErr[b.id]}</div>}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}
