import { useMemo, useState } from 'react'
import { isSessionTime } from '../lib/sessionHours'

// Free-choice booking calendar. The user picks ANY day and time between
// `minStart` and `maxStart` (in their own time zone, 30-minute steps).
// There are no admin-defined slots.
interface Props {
  minStart: Date
  maxStart: Date
  busy?: boolean
  confirmLabel: string
  onConfirm: (start: Date) => void
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const monthIndex = (d: Date) => d.getFullYear() * 12 + d.getMonth()

export default function SlotCalendar({ minStart, maxStart, busy, confirmLabel, onConfirm }: Props) {
  const tz = useMemo(() => {
    try { return Intl.DateTimeFormat().resolvedOptions().timeZone } catch { return '' }
  }, [])
  const [view, setView] = useState(() => new Date(minStart.getFullYear(), minStart.getMonth(), 1))
  const [day, setDay] = useState<Date | null>(null)
  const [picked, setPicked] = useState<Date | null>(null)

  // A day is pickable only if at least one session time on it is inside the allowed window.
  const dayAllowed = (d: Date) => {
    if (new Date(d.getFullYear(), d.getMonth(), d.getDate(), 23, 45) < minStart || startOfDay(d) > maxStart) return false
    for (let h = 0; h < 24; h++) for (const m of [0, 30]) {
      const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), h, m)
      if (t >= minStart && t <= maxStart && isSessionTime(t)) return true
    }
    return false
  }

  const cells: (Date | null)[] = []
  const first = new Date(view.getFullYear(), view.getMonth(), 1)
  for (let i = 0; i < first.getDay(); i++) cells.push(null)
  const daysInMonth = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate()
  for (let n = 1; n <= daysInMonth; n++) cells.push(new Date(view.getFullYear(), view.getMonth(), n))

  const times: Date[] = []
  if (day) {
    for (let h = 0; h < 24; h++) for (const m of [0, 30]) {
      const t = new Date(day.getFullYear(), day.getMonth(), day.getDate(), h, m)
      if (isSessionTime(t)) times.push(t)
    }
  }

  const canPrev = monthIndex(view) > monthIndex(minStart)
  const canNext = monthIndex(view) < monthIndex(maxStart)
  const label = (d: Date) => d.toLocaleString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })

  const navBtn = (enabled: boolean): React.CSSProperties => ({
    width: 32, height: 32, borderRadius: 8, border: '1px solid #e5e5e5', background: '#fff',
    cursor: enabled ? 'pointer' : 'default', opacity: enabled ? 1 : 0.35, fontSize: 16,
  })

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
        <button type="button" aria-label="Previous month" disabled={!canPrev} style={navBtn(canPrev)}
          onClick={() => setView(new Date(view.getFullYear(), view.getMonth() - 1, 1))}>‹</button>
        <span style={{ fontSize: 14, fontWeight: 600 }}>
          {view.toLocaleString(undefined, { month: 'long', year: 'numeric' })}
        </span>
        <button type="button" aria-label="Next month" disabled={!canNext} style={navBtn(canNext)}
          onClick={() => setView(new Date(view.getFullYear(), view.getMonth() + 1, 1))}>›</button>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, 1fr)', gap: 4, textAlign: 'center' }}>
        {WEEKDAYS.map(w => <div key={w} style={{ fontSize: 11, color: '#9ca3af', padding: '4px 0' }}>{w}</div>)}
        {cells.map((d, i) => {
          if (!d) return <div key={`e${i}`} />
          const ok = dayAllowed(d)
          const sel = day && sameDay(d, day)
          return (
            <button key={d.toISOString()} type="button" disabled={!ok}
              aria-label={d.toDateString()} aria-pressed={!!sel}
              onClick={() => { setDay(d); setPicked(null) }}
              style={{ height: 36, borderRadius: 8, fontSize: 13, border: sel ? '1.5px solid #0f0f0f' : '1px solid transparent',
                background: sel ? '#0f0f0f' : ok ? '#f7f7f7' : 'transparent', color: sel ? '#fff' : ok ? '#0f0f0f' : '#d4d4d4',
                cursor: ok ? 'pointer' : 'default', fontWeight: sel ? 700 : 500 }}>
              {d.getDate()}
            </button>
          )
        })}
      </div>

      {day && (
        <div style={{ marginTop: 16 }}>
          <p style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
            {day.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })}
          </p>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6, maxHeight: 190, overflowY: 'auto', paddingRight: 2 }}>
            {times.map(t => {
              const ok = t >= minStart && t <= maxStart
              const sel = picked && picked.getTime() === t.getTime()
              return (
                <button key={t.getTime()} type="button" disabled={!ok} aria-pressed={!!sel}
                  onClick={() => setPicked(t)}
                  style={{ padding: '8px 0', borderRadius: 8, fontSize: 12.5, border: `1px solid ${sel ? '#0f0f0f' : '#e5e5e5'}`,
                    background: sel ? '#0f0f0f' : '#fff', color: sel ? '#fff' : ok ? '#0f0f0f' : '#d4d4d4',
                    cursor: ok ? 'pointer' : 'default', fontWeight: sel ? 700 : 500 }}>
                  {t.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
                </button>
              )
            })}
          </div>
        </div>
      )}

      <p style={{ fontSize: 12, color: '#9ca3af', marginTop: 12 }}>
        Sessions run Monday to Saturday, 10 AM to 8 PM IST.{tz ? ` Times shown in your time zone: ${tz}.` : ''}
      </p>
      <button type="button" disabled={!picked || busy} onClick={() => picked && onConfirm(picked)}
        style={{ width: '100%', height: 46, marginTop: 14, background: '#0f0f0f', color: '#fff', border: 'none', borderRadius: 12,
          fontSize: 14.5, fontWeight: 600, cursor: picked && !busy ? 'pointer' : 'default', opacity: picked && !busy ? 1 : 0.4 }}>
        {busy ? 'Saving…' : picked ? `${confirmLabel}: ${label(picked)}` : 'Pick a date and time'}
      </button>
    </div>
  )
}
