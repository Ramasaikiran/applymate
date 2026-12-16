import { useEffect, useState } from 'react'
import { supabase } from '../../lib/supabase'
import AdminNav from './AdminNav'

interface Slot {
  id: string
  start_time: string
  duration_minutes: number
  status: 'open' | 'booked' | 'cancelled'
}

interface Booking {
  id: string
  user_id: string
  slot_id: string | null
  currency: string
  base_amount_minor: number
  fee_amount_minor: number
  total_amount_minor: number
  status: 'pending' | 'paid' | 'booked' | 'completed' | 'cancelled' | 'no_show'
  meet_link_sent: boolean
  reschedule_count: number
  created_at: string
  contact_email: string | null
  contact_phone: string | null
  user_name?: string
  slot_time?: string
}

function fmtAmount(minor: number, currency: string) {
  return new Intl.NumberFormat(currency === 'INR' ? 'en-IN' : 'en-US', {
    style: 'currency', currency, maximumFractionDigits: 2,
  }).format(minor / 100)
}

export default function AdminMockInterviews() {
  const [slots, setSlots] = useState<Slot[]>([])
  const [bookings, setBookings] = useState<Booking[]>([])
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [newSlotTime, setNewSlotTime] = useState('')
  const [newSlotErr, setNewSlotErr] = useState<string | null>(null)

  useEffect(() => { load() }, [])

  async function load() {
    setLoading(true)
    const { data: slotRows } = await supabase.from('mock_interview_slots')
      .select('*').order('start_time', { ascending: true })
    const { data: bookingRows } = await supabase.from('mock_interview_bookings')
      .select('*').order('created_at', { ascending: false })

    const ids = Array.from(new Set((bookingRows ?? []).map(b => b.user_id)))
    const { data: people } = ids.length
      ? await supabase.from('profiles').select('id, full_name').in('id', ids)
      : { data: [] }
    const byId = new Map((people ?? []).map(p => [p.id, p]))
    const slotById = new Map((slotRows ?? []).map((s: Slot) => [s.id, s]))

    setSlots((slotRows ?? []) as Slot[])
    setBookings((bookingRows ?? []).map((b: Booking) => ({
      ...b,
      // Contact info comes from the booking itself (collected at
      // checkout) — reliable even for a user who never completed
      // onboarding and so has no profile.email/mobile_number yet.
      user_name: byId.get(b.user_id)?.full_name ?? 'Unknown',
      slot_time: b.slot_id ? slotById.get(b.slot_id)?.start_time : undefined,
    })))
    setLoading(false)
  }

  async function addSlot() {
    setNewSlotErr(null)
    if (!newSlotTime) { setNewSlotErr('Pick a date and time.'); return }
    const iso = new Date(newSlotTime).toISOString()
    const { error } = await supabase.rpc('admin_add_mock_interview_slot', { p_start_time: iso, p_duration_minutes: 60 })
    if (error) { setNewSlotErr(error.message); return }
    setNewSlotTime('')
    load()
  }

  async function cancelSlot(id: string) {
    setBusyId(id)
    await supabase.rpc('admin_cancel_mock_interview_slot', { p_slot_id: id })
    await load()
    setBusyId(null)
  }

  async function markSent(id: string) {
    setBusyId(id)
    await supabase.rpc('admin_mark_meet_link_sent', { p_booking_id: id })
    await load()
    setBusyId(null)
  }

  async function setStatus(id: string, status: 'completed' | 'no_show' | 'cancelled') {
    setBusyId(id)
    await supabase.rpc('admin_set_mock_interview_status', { p_booking_id: id, p_status: status })
    await load()
    setBusyId(null)
  }

  const openSlots = slots.filter(s => s.status === 'open')

  return (
    <div style={{ minHeight: '100vh', background: '#fafafa' }}>
      <AdminNav title="Mock interviews" />
      <div style={{ maxWidth: 1100, margin: '0 auto', padding: '32px 24px' }}>

        <section style={{ marginBottom: 32 }}>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Add a slot</h2>
          <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            <input type="datetime-local" value={newSlotTime} onChange={e => setNewSlotTime(e.target.value)}
              style={{ padding: '8px 10px', borderRadius: 8, border: '1px solid #e5e5e5', fontSize: 13 }} />
            <button onClick={addSlot}
              style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#0f0f0f', color: '#fff',
                fontSize: 13, fontWeight: 600, cursor: 'pointer' }}>
              Add slot (1 hour)
            </button>
          </div>
          {newSlotErr && <p style={{ color: '#b91c1c', fontSize: 13, marginTop: 8 }}>{newSlotErr}</p>}

          <div style={{ marginTop: 16 }}>
            <h3 style={{ fontSize: 13, fontWeight: 600, color: '#6b6b6b', marginBottom: 8 }}>
              Open slots ({openSlots.length})
            </h3>
            {openSlots.length === 0 && <p style={{ fontSize: 13, color: '#9ca3af' }}>No open slots. Add one above.</p>}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
              {openSlots.map(s => (
                <div key={s.id} style={{ display: 'flex', alignItems: 'center', gap: 8,
                  border: '1px solid #e5e5e5', borderRadius: 8, padding: '6px 10px', fontSize: 13 }}>
                  {new Date(s.start_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })}
                  <button onClick={() => cancelSlot(s.id)} disabled={busyId === s.id}
                    style={{ border: 'none', background: 'none', color: '#b91c1c', cursor: 'pointer', fontSize: 12 }}>
                    Cancel
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section>
          <h2 style={{ fontSize: 16, fontWeight: 600, marginBottom: 12 }}>Bookings</h2>
          {loading ? <p>Loading…</p> : bookings.length === 0 ? <p style={{ fontSize: 13, color: '#9ca3af' }}>No bookings yet.</p> : (
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                <thead>
                  <tr style={{ textAlign: 'left', borderBottom: '1px solid #e5e5e5', color: '#6b6b6b' }}>
                    <th style={{ padding: '8px 6px' }}>Name</th>
                    <th style={{ padding: '8px 6px' }}>Contact</th>
                    <th style={{ padding: '8px 6px' }}>Slot</th>
                    <th style={{ padding: '8px 6px' }}>Paid</th>
                    <th style={{ padding: '8px 6px' }}>Status</th>
                    <th style={{ padding: '8px 6px' }}>Meet link</th>
                    <th style={{ padding: '8px 6px' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {bookings.map(b => (
                    <tr key={b.id} style={{ borderBottom: '1px solid #f0f0f0' }}>
                      <td style={{ padding: '8px 6px' }}>{b.user_name}</td>
                      <td style={{ padding: '8px 6px' }}>
                        <div>{b.contact_email}</div>
                        <div style={{ color: '#6b6b6b' }}>{b.contact_phone}</div>
                      </td>
                      <td style={{ padding: '8px 6px' }}>
                        {b.slot_time ? new Date(b.slot_time).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : '—'}
                        {b.reschedule_count > 0 && <div style={{ color: '#9ca3af' }}>Rescheduled ×{b.reschedule_count}</div>}
                      </td>
                      <td style={{ padding: '8px 6px' }}>{fmtAmount(b.total_amount_minor, b.currency)}</td>
                      <td style={{ padding: '8px 6px' }}>{b.status}</td>
                      <td style={{ padding: '8px 6px' }}>
                        {b.status === 'booked' && !b.meet_link_sent && (
                          <button onClick={() => markSent(b.id)} disabled={busyId === b.id}
                            style={{ border: 'none', background: 'none', color: '#2563eb', cursor: 'pointer', fontSize: 12 }}>
                            Mark sent
                          </button>
                        )}
                        {b.meet_link_sent && <span style={{ color: '#16a34a' }}>Sent ✓</span>}
                      </td>
                      <td style={{ padding: '8px 6px' }}>
                        {b.status === 'booked' && (
                          <div style={{ display: 'flex', gap: 6 }}>
                            <button onClick={() => setStatus(b.id, 'completed')} disabled={busyId === b.id}
                              style={{ border: '1px solid #e5e5e5', background: '#fff', borderRadius: 6, padding: '3px 8px', fontSize: 11, cursor: 'pointer' }}>
                              Completed
                            </button>
                            <button onClick={() => setStatus(b.id, 'no_show')} disabled={busyId === b.id}
                              style={{ border: '1px solid #e5e5e5', background: '#fff', borderRadius: 6, padding: '3px 8px', fontSize: 11, cursor: 'pointer' }}>
                              No-show
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
