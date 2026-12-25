import { useEffect, useState } from 'react'

// The sale starts at 6 PM IST on 25 Dec 2026. The banner counts down to it and
// the landing page hides it once the time passes (see Landing.tsx).
export const SALE_AT = new Date('2026-12-25T18:00:00+05:30')

function pad(n: number) { return String(n).padStart(2, '0') }

export default function SaleBanner({ target = SALE_AT }: { target?: Date }) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 1000)
    return () => window.clearInterval(id)
  }, [])

  const t = Math.max(0, Math.floor((target.getTime() - now) / 1000))
  const parts = [
    { label: 'Hours', v: Math.floor(t / 3600) },
    { label: 'Mins', v: Math.floor((t % 3600) / 60) },
    { label: 'Secs', v: t % 60 },
  ]

  return (
    <div
      role="region"
      aria-label="Sale countdown"
      className="fixed top-0 left-0 right-0 z-[250] flex flex-wrap items-center justify-center gap-x-4 gap-y-1 px-4 py-2"
      style={{ background: '#0f0f0f', color: '#fff', minHeight: 40 }}
    >
      <span style={{ fontSize: 13.5, fontWeight: 600, fontFamily: "'Inter',sans-serif" }}>
        Our biggest sale drops at 6 PM IST today
      </span>
      <span role="timer" aria-label="Time until the sale starts" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {parts.map((p, i) => (
          <span key={p.label} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <span style={{ display: 'inline-flex', alignItems: 'baseline', gap: 3 }}>
              <span style={{
                minWidth: 30, padding: '3px 6px', borderRadius: 6, textAlign: 'center', lineHeight: 1.1,
                fontSize: 14, fontWeight: 700, fontVariantNumeric: 'tabular-nums', fontFamily: "'Inter',sans-serif",
                background: i === 2 ? '#e8b96b' : 'rgba(255,255,255,0.12)',
                color: i === 2 ? '#0f0f0f' : '#fff',
                border: `1px solid ${i === 2 ? '#e8b96b' : 'rgba(255,255,255,0.18)'}`,
              }}>{pad(p.v)}</span>
              <span style={{ fontSize: 10, letterSpacing: '0.06em', textTransform: 'uppercase', color: 'rgba(255,255,255,0.6)' }}>{p.label}</span>
            </span>
          </span>
        ))}
      </span>
    </div>
  )
}
