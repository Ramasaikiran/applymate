import { useEffect, useRef, useState } from 'react'

// Illustrative roles only. No company names, so nothing reads as a claim.
const ROLES = ['Product Analyst', 'Frontend Engineer', 'Data Analyst', 'Business Analyst', 'Backend Engineer', 'QA Engineer']
const STEPS = ['Checked against your skills', 'Cover letter tailored', 'Submitted on company portal', 'Logged on your dashboard']

const LEFT = 'M -40 150 C 150 30, 330 30, 600 100'
const RIGHT = 'M 600 100 C 870 170, 1050 170, 1240 50'
const REPEAT = 4

function Lane({ d, id, items, band, ink }: { d: string; id: string; items: string[]; band: string; ink: string }) {
  const unit = items.map(i => `${i}\u2003\u25CF\u2003`).join('')
  const path = useRef<SVGTextPathElement>(null)
  const measure = useRef<SVGTextElement>(null)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    let raf = 0
    let last = 0
    let offset = 0
    const tick = (now: number) => {
      const width = measure.current?.getComputedTextLength?.() ?? 0
      if (width && last) {
        offset = (offset + (now - last) * 0.035) % width
        path.current?.setAttribute('startOffset', String(offset - width))
      }
      last = now
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [])

  return (
    <g fontSize="15" fontWeight="600">
      <path id={id} d={d} fill="none" stroke={band} strokeWidth="38" />
      <text ref={measure} visibility="hidden" xmlSpace="preserve">{unit}</text>
      <text fill={ink} dy="5" xmlSpace="preserve">
        <textPath ref={path} href={`#${id}`}>{unit.repeat(REPEAT)}</textPath>
      </text>
    </g>
  )
}

export default function ApplyRoute() {
  const [step, setStep] = useState(0)

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const timer = setInterval(() => setStep(s => (s + 1) % STEPS.length), 2400)
    return () => clearInterval(timer)
  }, [])

  return (
    <figure className="mt-10 w-full overflow-hidden" aria-label="How a matched role becomes a submitted application on Pro and Max Pro">
      <svg viewBox="400 30 400 170" className="w-full h-auto md:hidden" aria-hidden="true">
        <Route suffix="s" step={step} />
      </svg>
      <svg viewBox="0 30 1200 170" className="w-full h-auto hidden md:block" aria-hidden="true">
        <Route suffix="l" step={step} />
      </svg>
      <figcaption className="caption-5 text-center" style={{ color: 'var(--lp-text-muted)' }}>
        Sample roles. Our team applies on Pro and Max Pro.
      </figcaption>
    </figure>
  )
}

function Route({ suffix, step }: { suffix: string; step: number }) {
  return (
    <>
      <Lane id={`route-in-${suffix}`} d={LEFT} items={ROLES} band="var(--lp-surface-alt)" ink="var(--lp-text)" />
      <Lane id={`route-out-${suffix}`} d={RIGHT} items={STEPS} band="var(--lp-accent-bg)" ink="var(--lp-accent-text)" />
      <circle cx="600" cy="100" r="48" fill="#22c55e" stroke="var(--lp-bg)" strokeWidth="6" />
      <text x="600" y="97" textAnchor="middle" fontSize="15" fontWeight="700" fill="#052e16">Our</text>
      <text x="600" y="115" textAnchor="middle" fontSize="15" fontWeight="700" fill="#052e16">team</text>
      <text x="600" y="185" textAnchor="middle" fontSize="15" fill="var(--lp-text)">{STEPS[step]}</text>
    </>
  )
}
