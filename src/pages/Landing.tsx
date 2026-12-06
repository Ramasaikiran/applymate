import { useEffect, useState, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import { recruiterHome } from '../lib/routing'
import CallbackHighlights from '../components/CallbackHighlights'
import Testimonials from '../components/Testimonials'
import BlackFridayLogo from '../components/BlackFridayLogo'
import BlackFridayCountdown from '../components/BlackFridayCountdown'
import CordPullToggle from '../components/CordPullToggle'

import { getCountry, planPrice, formatMoney, type PaidPlanId } from '../lib/pricing'
import inboxProof1 from '../assets/inbox-proof/proof-1.webp'
import inboxProof2 from '../assets/inbox-proof/proof-2.webp'
import inboxProof3 from '../assets/inbox-proof/proof-3.webp'
import inboxProof4 from '../assets/inbox-proof/proof-4.webp'
import inboxProof5 from '../assets/inbox-proof/proof-5.webp'
import inboxProof6 from '../assets/inbox-proof/proof-6.webp'

import inboxProof7 from '../assets/inbox-proof/proof-7.webp'
import inboxProof8 from '../assets/inbox-proof/proof-8.webp'
import inboxProof9 from '../assets/inbox-proof/proof-9.webp'
import inboxProof10 from '../assets/inbox-proof/proof-10.webp'
import inboxProof11 from '../assets/inbox-proof/proof-11.webp'
import inboxProof12 from '../assets/inbox-proof/proof-12.webp'

const INBOX_PROOFS = [inboxProof1, inboxProof2, inboxProof3, inboxProof4, inboxProof5, inboxProof6, inboxProof7, inboxProof8, inboxProof9, inboxProof10, inboxProof11, inboxProof12]

/* ── tiny helpers ─────────────────────────────────────────────── */
const TICK = () => (
 <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" style={{ flexShrink: 0, marginTop: 2 }}>
 <polyline points="20 6 9 17 4 12"/>
 </svg>
)
const CROSS = () => (
 <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" style={{ flexShrink: 0, marginTop: 2 }}>
 <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
 </svg>
)

// Eager-loaded (lazy images inside the scrolling marquee never fetched in time)
// and falls back to the company name if the file fails to load.
function CompanyImg({ name, src, width, wordmark, dark }: { name: string; src: string; width: number; wordmark?: boolean; dark?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <span style={{ fontSize: 15, fontWeight: 600, color: dark ? '#fff' : '#2b2b2b', whiteSpace: 'nowrap' }}>{wordmark ? name : ''}</span>
  }
  return wordmark ? (
    <img src={src} alt={`${name} logo`} loading="eager" decoding="async" width={width} height={28} onError={() => setFailed(true)}
      style={{ height: 28, width: 'auto', maxWidth: 150, flexShrink: 0, objectFit: 'contain' }} />
  ) : (
    <img src={src} alt={`${name} logo`} loading="eager" decoding="async" width={32} height={32} onError={() => setFailed(true)}
      style={{ width: 32, height: 32, flexShrink: 0, objectFit: 'contain' }} />
  )
}

export default function Landing() {
 const { session, subscription, profile, isRecruiter, recruiter } = useAuth()
 const navigate = useNavigate()
 const [theme, setTheme] = useState<'light' | 'dark'>(() => {
 const saved = localStorage.getItem('applymate-theme')
 if (saved === 'light' || saved === 'dark') return saved
 return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
 })
 function toggleTheme() {
 setTheme(t => {
 const next = t === 'light' ? 'dark' : 'light'
 localStorage.setItem('applymate-theme', next)
 return next
 })
 }
 const [showSticky, setShowSticky] = useState(false)
 const [openFaq, setOpenFaq] = useState<number | null>(null)
 const [howItWorksInView, setHowItWorksInView] = useState(false)
 const [jobRefundClaimed, setJobRefundClaimed] = useState(0)
 const [jobRefundTotal, setJobRefundTotal] = useState(10)
 const [jobRefundBarFilled, setJobRefundBarFilled] = useState(false)

 /* Black Friday countdown: ends 28 Nov 2026 12:00 AM IST */
 const BF_END = new Date('2026-11-28T00:00:00+05:30').getTime()
 const [bfLeft, setBfLeft] = useState(() => BF_END - Date.now())
 useEffect(() => {
   if (BF_END - Date.now() <= 0) { setBfLeft(0); return }
   const id = setInterval(() => {
     const left = BF_END - Date.now()
     setBfLeft(left > 0 ? left : 0)
     if (left <= 0) clearInterval(id)
   }, 1000)
   return () => clearInterval(id)
 }, [BF_END])

 const bfSale = bfLeft > 0
 const bfShort = `${Math.floor(bfLeft / 86400000)}d ${Math.floor((bfLeft % 86400000) / 3600000)}h`
 const scrollToId = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })

 /* job-refund promo counter */
 useEffect(() => {
 let cancelled = false
 supabase.from('job_refund_program').select('claimed_count, total_slots').eq('id', 1).single()
 .then(({ data }) => {
 if (cancelled || !data) return
 setJobRefundClaimed(data.claimed_count)
 setJobRefundTotal(data.total_slots)
 // Trigger the fill-in animation a tick after mount so the CSS
 // transition actually runs instead of snapping to final width.
 requestAnimationFrame(() => requestAnimationFrame(() => setJobRefundBarFilled(true)))
 })
 return () => { cancelled = true }
 }, [])

 /* auth redirect */
 useEffect(() => {
 if (!session) return
 if (profile === null) return
 if (profile?.is_admin) { navigate('/admin', { replace: true }); return }
 if (isRecruiter) { navigate(recruiterHome(recruiter?.status ?? null), { replace: true }); return }
 if (!profile?.user_type) { navigate('/onboarding', { replace: true }); return }
 if (!subscription) { navigate('/subscription', { replace: true }); return }
 navigate('/dashboard', { replace: true })
 }, [session, profile, subscription, isRecruiter, recruiter])

 useEffect(() => {
 const onScroll = () => setShowSticky(window.scrollY > 600)
 window.addEventListener('scroll', onScroll, { passive: true })
 return () => window.removeEventListener('scroll', onScroll)
 }, [])

 const howItWorksRef = useRef<HTMLDivElement>(null)
 useEffect(() => {
 const el = howItWorksRef.current
 if (!el) return
 const observer = new IntersectionObserver(
 ([entry]) => { if (entry.isIntersecting) setHowItWorksInView(true) },
 { threshold: 0.35 }
 )
 observer.observe(el)
 return () => observer.disconnect()
 }, [])

 const goSignUp = () => navigate('/sign-up')

 const COMPANIES = [
 { name: 'Nestack Technologies', logo: '/logos/nestack.png' },
 { name: 'Google', logo: '/logos/google.svg', color: '#4285F4' },
 { name: 'Amazon', logo: '/logos/amazon.png', wordmark: true, logoW: 114 },
 { name: 'Salesforce', logo: '/logos/salesforce.png', wordmark: true, logoW: 56 },
 { name: 'Wipro', logo: '/logos/wipro.svg', color: '#341C53' },
 { name: 'Stripe', logo: '/logos/stripe.svg', color: '#635BFF' },
 { name: 'Turing', logo: '/logos/turing.png', wordmark: true, dark: true, logoW: 200 },
 { name: 'micro1', logo: '/logos/micro1.png', wordmark: true, dark: true, logoW: 178 },
 { name: 'Growth School', logo: '/logos/growthschool.png', wordmark: true, logoW: 92 },
 { name: 'Moodle', logo: '/logos/moodle.svg', color: '#F98012' },
 { name: 'Tross', logo: '/logos/tross.png', wordmark: true, logoW: 150 },
 ]

 const FAQS = [
 {
 q: 'What is the 100% money-back program?',
 a: 'A limited offer for the first 10 subscribers who land a job through an ApplyMate application. Send us your offer letter within 7 days of receiving the offer, and we verify it. Record a short podcast episode with us about your job search and get 100% of one month\'s fee back. Prefer to skip the podcast, or decline it later? You get 50%. Once 10 members claim it, the program closes for good. It is separate from the standard refund policy.',
 },
 {
 q: 'Is this live? How do I know you\'ll actually apply?',
 a: 'We\'re onboarding our first founding members right now. Once your profile is active, your dashboard shows every single application: company, role, date, matched skills, and status.',
 },
 {
 q: 'Do you write generic cover letters or tailored ones?',
 a: 'Every application is tailored to the JD. We match your skills, highlight relevant projects, and write a cover letter specific to that company.',
 },
 {
 q: 'How many applications per day?',
 a: 'Our target is 8–10 tailored applications a day once your profile is active. It is a target, not a guarantee. The real number depends on how many suitable, open jobs match your profile, and it can be lower on weekends, holidays, or when few good roles are open. We never apply to unsuitable jobs just to hit a number.',
 },
 {
 q: 'Can I cancel anytime?',
 a: 'Yes. No auto-renewal, no lock-in. Plans are one-time payments. When your period ends, you decide if you want to continue.',
 },
 {
 q: 'I\'m a fresher with no experience. Will this work?',
 a: 'Built especially for freshers. We highlight your projects, college, skills, and internships, and target fresher-friendly roles at companies that actively hire from colleges.',
 },
 {
 q: 'Why join now instead of waiting?',
 a: 'We\'re limiting our first batch so every profile gets proper attention from our team.',
 },
 {
 q: 'What if I get a job, or want out?',
 a: 'Land a job on your plan? We keep applying to find you an even better offer, and unused days are not refunded once an offer is on record. The only exception is the limited Job Refund Promotion (first 10 members, see the 100% money-back question above). Want out before that happens? We refund unused days, minus days used and Razorpay\'s 2% fee.',
 },
 ]

 return (
 <div className="landing-root" data-theme={theme} style={{
 fontFamily: "'Inter',-apple-system,sans-serif", background: 'var(--lp-bg)', color: 'var(--lp-text)',
 minHeight: '100vh', transition: 'background 0.4s ease, color 0.4s ease',
 }}>
 <CordPullToggle theme={theme} onToggle={toggleTheme} />

 {/* ── NAV ────── */}
 <div style={{ position: 'sticky', top: 0, zIndex: 100 }}>
        {/* Black Friday Sale banner: applymate10, 10% off all plans, until 28 Nov 2026 12:00 AM IST */}
        {bfLeft > 0 && (
          <div style={{ background: 'linear-gradient(90deg, #0f0f0f, #2a2a2a)', padding: '8px 16px',
            display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap', columnGap: 14, rowGap: 6 }}>
            <BlackFridayLogo size={15} />
            <p style={{ color: '#e8b96b', fontSize: 13, fontWeight: 500, margin: 0, lineHeight: 1.5, textAlign: 'center' }}>
              <strong style={{ color: '#fff', fontWeight: 700 }}>10% off</strong> across all plans. Code{' '}
              <strong style={{ color: '#fff', fontWeight: 700 }}>applymate10</strong> ends in
            </p>
            <BlackFridayCountdown ms={bfLeft} />
            <a href="/sign-up" onClick={(e) => { e.preventDefault(); goSignUp() }}
              style={{ color: '#fff', fontSize: 13, fontWeight: 600, textDecoration: 'underline', whiteSpace: 'nowrap' }}>Claim it →</a>
          </div>
        )}


 {/* ── NAV ───────────────────────────────────────────────── */}
 <nav style={{
 background: theme === 'dark' ? 'rgba(15,15,15,0.92)' : 'rgba(255,255,255,0.97)', backdropFilter: 'blur(16px)',
 borderBottom: theme === 'dark' ? '1px solid rgba(255,255,255,0.08)' : '1px solid #f0f0f0' }}>
 <div className="nav-inner" style={{ maxWidth: 1100, margin: '0 auto', padding: '0 24px',
 height: 64, display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
 <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
 <div style={{ width: 38, height: 38, borderRadius: 10, background: 'var(--lp-surface-alt)',
 border: '1px solid #ececec', display: 'flex', alignItems: 'center', justifyContent: 'center',
 flexShrink: 0 }}>
 <img src="/logo-mark.png" alt="ApplyMate" style={{ width: 26, height: 26, objectFit: 'contain' }} />
 </div>
 <span style={{ fontSize: 15, fontWeight: 700, letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>ApplyMate</span>
 </div>
 <div className="nav-links" style={{ display: 'flex', alignItems: 'center', gap: 22 }}>
 {[['How it works', 'how-it-works'], ['Pricing', 'pricing'], ['For recruiters', 'recruiters']].map(([label, id]) => (
 <button key={id} onClick={() => scrollToId(id)} style={{ background: 'none', border: 'none', fontSize: 14,
 color: 'var(--lp-text-muted)', cursor: 'pointer', fontFamily: "'Inter',sans-serif", fontWeight: 500, padding: '8px 0' }}>{label}</button>
 ))}
 </div>
 <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0 }}>
 <button onClick={goSignUp} className="nav-free-pill" style={{
 fontSize: 13, color: '#22c55e', fontWeight: 600,
 background: '#f0fdf4', padding: '4px 12px', borderRadius: 999,
 border: '1px solid #bbf7d0', cursor: 'pointer', fontFamily: "'Inter',sans-serif",
 whiteSpace: 'nowrap',
 }}>
 Free to start
 </button>
 <button onClick={() => navigate('/sign-in')} className="nav-signin" style={{
 background: 'none', border: 'none', fontSize: 14, color: 'var(--lp-text-muted)',
 cursor: 'pointer', fontFamily: "'Inter',sans-serif", padding: '8px 6px',
 whiteSpace: 'nowrap',
 }}>Sign in</button>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none',
 padding: '9px 18px', borderRadius: 8, fontSize: 14, fontWeight: 600,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif", whiteSpace: 'nowrap', flexShrink: 0,
 }}>Get started →</button>
 </div>
 </div>
 </nav>
 </div>

 {/* ── HERO ──────────────────────────────────────────────── */}
 <section style={{ maxWidth: 780, margin: '0 auto', padding: '40px 24px 56px', textAlign: 'center' }}>

 <h1 style={{
 fontFamily: "'Instrument Serif',Georgia,serif",
 fontSize: 'clamp(48px, 9vw, 84px)',
 fontWeight: 400, lineHeight: 1.04,
 letterSpacing: '-0.03em', color: 'var(--lp-text)',
 marginBottom: 28,
 }}>
 Stop applying.<br />
 Start interviewing.<br />
 <span style={{ color: 'var(--lp-text-muted)' }}>We apply for you, daily</span>
 </h1>

 <p style={{ fontSize: 20, color: 'var(--lp-text-muted)', lineHeight: 1.65,
 maxWidth: 560, margin: '0 auto 44px', fontWeight: 400 }}>
 ApplyMate matches you to 8–10 relevant jobs a day and applies on official
 career portals. Fill a 4-minute profile, start free, or let our team apply for you.
 </p>

 {/* Primary CTA */}
 <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 12 }}>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none',
 padding: '20px 56px', borderRadius: 14, fontSize: 19, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif",
 letterSpacing: '-0.02em',
 boxShadow: '0 8px 32px rgba(0,0,0,0.18)',
 }}>
 Get started for free
 </button>
 <p style={{ fontSize: 14.5, color: 'var(--lp-text)', fontWeight: 600, margin: '6px 0 0', lineHeight: 1.5 }}>
 50+ interview calls for members · 1 member hired at Nestack Technologies
 </p>
 <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 16, flexWrap: 'wrap', marginTop: 4 }}>
 {['Free to start', 'No card required', 'Official career portals only', 'Cancel anytime'].map((t, i) => (
 <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 5, fontSize: 12.5, color: 'var(--lp-text-muted)' }}>
 <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
 {t}
 </span>
 ))}
 </div>
 {bfSale && (
 <button onClick={() => scrollToId('pricing')} style={{ marginTop: 6, background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none',
 borderRadius: 999, padding: '9px 18px', fontSize: 13.5, fontWeight: 600, cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>
 Black Friday Sale: <span style={{ color: '#e8b96b' }}>10% off paid plans</span> · code applymate10 · {bfShort} left →
 </button>
 )}
 <button onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })} style={{
 background: 'none', border: 'none', color: 'var(--lp-text-muted)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
 textDecoration: 'underline', textUnderlineOffset: 3, fontFamily: "'Inter',sans-serif", marginTop: 6,
 }}>
 See how it works ↓
 </button>
 <button onClick={() => document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' })} style={{
 background: 'none', border: 'none', color: 'var(--lp-text-muted)', fontSize: 14, fontWeight: 600, cursor: 'pointer',
 textDecoration: 'underline', textUnderlineOffset: 3, fontFamily: "'Inter',sans-serif", marginTop: 2,
 }}>
 See pricing ↓
 </button>
 </div>
 </section>

 <a href="tel:+916303728397" style={{
 position: 'fixed', bottom: 90, left: 20, right: 20, zIndex: 150,
 background: 'var(--lp-bg)', borderRadius: 999, padding: '14px 22px',
 display: 'flex', alignItems: 'center', gap: 14, textDecoration: 'none',
 boxShadow: '0 8px 24px rgba(0,0,0,0.12)', maxWidth: 420, margin: '0 auto',
 opacity: showSticky ? 0 : 1,
 pointerEvents: showSticky ? 'none' : 'auto',
 transform: showSticky ? 'translateY(20px)' : 'translateY(0)',
 transition: 'opacity 0.25s ease, transform 0.25s ease',
 }}>
 <span style={{ width: 40, height: 40, borderRadius: '50%', background: '#0ea5e9',
 display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
 <svg width="18" height="18" viewBox="0 0 24 24" fill="#fff">
 <path d="M6.62 10.79a15.05 15.05 0 006.59 6.59l2.2-2.2a1 1 0 011.01-.24 11.3 11.3 0 003.55.57 1 1 0 011 1V20a1 1 0 01-1 1C10.4 21 3 13.6 3 4a1 1 0 011-1h3.5a1 1 0 011 1 11.3 11.3 0 00.57 3.55 1 1 0 01-.25 1.02l-2.2 2.2z"/>
 </svg>
 </span>
 <span>
 <span style={{ display: 'block', fontSize: 12, color: 'var(--lp-text-muted)' }}>Have questions? Call</span>
 <span style={{ display: 'block', fontSize: 20, fontWeight: 700, color: 'var(--lp-text)' }}>+91 63037 28397</span>
 </span>
 </a>



 {/* ── COMPANIES STRIP ───────────────────────────────────── */}
 <section style={{ maxWidth: '100%', padding: '0 0 64px', overflow: 'hidden' }}>
 <h2 className="eyebrow-label" style={{ textAlign: 'center', margin: '0 0 8px', padding: '0 24px' }}>
 Companies our users interviewed at
 </h2>
 <p style={{ fontSize: 12.5, color: 'var(--lp-text-muted)', textAlign: 'center', margin: '0 0 28px', padding: '0 24px' }}>
 Nestack Technologies, Google, Amazon, Salesforce, Wipro, Stripe, Turing, micro1, Growth School &amp; Moodle
 </p>
 <div style={{ width: '100%', overflow: 'hidden',
 WebkitMaskImage: 'linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)',
 maskImage: 'linear-gradient(90deg,transparent,#000 8%,#000 92%,transparent)' }}>
 <div className="inbox-marquee-track" role="list" aria-label="Companies our users interviewed at" style={{ display: 'flex', width: 'max-content', gap: 14,
 animationDuration: '42s', padding: '4px 0' }}>
 {[...COMPANIES, ...COMPANIES].map((c, i) => (
 <div key={c.name + i} role="listitem" aria-hidden={i >= COMPANIES.length} style={{
 display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, flexShrink: 0,
 height: 64, padding: '0 26px', borderRadius: 14,
 background: c.dark ? '#0f0f0f' : '#fafafa',
 border: c.dark ? '1px solid #0f0f0f' : '1px solid #ececec',
 }}>
 {c.wordmark ? (
 <CompanyImg name={c.name} src={c.logo} wordmark width={Math.round((c.logoW ?? 180) * 0.7)} dark={c.dark} />
 ) : c.logo ? (
 <>
 <CompanyImg name={c.name} src={c.logo} width={32} />
 <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--lp-text-muted)', whiteSpace: 'nowrap', letterSpacing: '-0.01em' }}>{c.name}</span>
 </>
 ) : (
 <>
 <span aria-hidden="true" style={{
 width: 32, height: 32, borderRadius: '50%', background: c.color,
 color: '#fff', fontSize: 15, fontWeight: 700,
 display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
 }}>
 {c.name[0]}
 </span>
 <span style={{ fontSize: 16, fontWeight: 600, color: 'var(--lp-text-muted)', whiteSpace: 'nowrap', letterSpacing: '-0.01em' }}>{c.name}</span>
 </>
 )}
 </div>
 ))}
 </div>
 </div>
 </section>

 {/* ── HOW IT WORKS ──────────────────────────────────────── */}
      <section id="how-it-works" aria-labelledby="how-title" style={{ margin: '0 0 96px', scrollMarginTop: 72 }}>
        <div style={{ background: '#0f0f0f', padding: '64px 24px 56px', textAlign: 'center' }}>
          <h2 id="how-title" style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 'clamp(38px,8vw,60px)',
            fontWeight: 400, letterSpacing: '-0.02em', color: '#22c55e', textTransform: 'uppercase', margin: '0 0 18px' }}>
            How it works?
          </h2>
          <p style={{ fontSize: 17, lineHeight: 1.65, color: 'rgba(255,255,255,0.6)', maxWidth: 520, margin: '0 auto' }}>
            4 minutes setup. Applications for months. You set up once, we do the grind,
            and you focus on being ready when they call.
          </p>
        </div>

        <div style={{ maxWidth: 580, margin: '0 auto', padding: '40px 20px 0' }}>
          <div ref={howItWorksRef} style={{ background: '#0f0f0f', borderRadius: 28, overflow: 'hidden',
            boxShadow: '0 20px 50px rgba(0,0,0,0.14)' }}>
            {[
              { step: '1', title: 'Fill your profile', time: '4 min',
                desc: 'Skills, resume, preferred roles, location. One time. Never repeat.' },
              { step: '2', title: 'Pick a plan', time: '2 min',
                desc: 'Free to start. No hidden charges. Cancel any time instantly.' },
              { step: '3', title: 'We apply daily', time: 'Ongoing',
                desc: 'Our team finds matches and applies with tailored cover letters. You get notified of every single one.' },
            ].map((s, i, arr) => (
              <div key={s.step} style={{
                position: 'relative', display: 'flex', gap: 20, alignItems: 'flex-start', padding: '32px 24px',
                borderTop: i ? '1px solid rgba(255,255,255,0.1)' : 'none',
                opacity: howItWorksInView ? 1 : 0,
                transform: howItWorksInView ? 'translateY(0)' : 'translateY(14px)',
                transition: `opacity 0.5s ease ${i * 0.15}s, transform 0.5s ease ${i * 0.15}s`,
              }}>
                {i < arr.length - 1 && (
                  <span aria-hidden="true" style={{ position: 'absolute', left: 49, top: 86, bottom: 0, width: 4,
                    background: 'rgba(255,255,255,0.85)', borderRadius: 2 }} />
                )}
                {i > 0 && (
                  <span aria-hidden="true" style={{ position: 'absolute', left: 49, top: 0, height: 32, width: 4,
                    background: 'rgba(255,255,255,0.85)', borderRadius: 2 }} />
                )}
                <span style={{ position: 'relative', zIndex: 1, flexShrink: 0, width: 54, height: 54, borderRadius: '50%',
                  background: 'var(--lp-bg)', color: 'var(--lp-text)', fontSize: 22, fontWeight: 700,
                  display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.step}</span>
                <div>
                  <p style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 28, lineHeight: 1.15,
                    color: '#fff', margin: '4px 0 8px' }}>{s.title}</p>
                  <p style={{ fontSize: 15, lineHeight: 1.65, color: 'rgba(255,255,255,0.7)', margin: '0 0 10px' }}>{s.desc}</p>
                  <span style={{ fontSize: 11, fontWeight: 600, padding: '3px 10px', borderRadius: 999,
                    background: 'rgba(255,255,255,0.1)', color: 'rgba(255,255,255,0.7)' }}>{s.time}</span>
                </div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: 'center', marginTop: 32 }}>
            <button onClick={goSignUp} style={{
              background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none',
              padding: '14px 36px', borderRadius: 10, fontSize: 15, fontWeight: 600,
              cursor: 'pointer', fontFamily: "'Inter',sans-serif",
            }}>
              Start today →
            </button>
          </div>
        </div>
      </section>

 {/* ── TRUST / PROOF ─────────────────────────────────────── */}
 <section style={{ maxWidth: 900, margin: '0 auto', padding: '0 24px 96px' }}>
 <div style={{ background: 'var(--lp-surface-alt)', border: '1px solid #f0f0f0', borderRadius: 16,
 padding: '40px 32px', display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 28 }}>
 <div>
 <p className="trust-heading" style={{ fontSize: 13, fontWeight: 700, color: 'var(--lp-text)', marginBottom: 6 }}>
 Who applies
 </p>
 <p className="trust-body" style={{ fontSize: 13, color: 'var(--lp-text-muted)', lineHeight: 1.6 }}>
 Basic: you apply. Pro & Max Pro: a real admin applies for you.
 </p>
 </div>
 <div>
 <p className="trust-heading" style={{ fontSize: 13, fontWeight: 700, color: 'var(--lp-text)', marginBottom: 6 }}>
 How matches are chosen
 </p>
 <p className="trust-body" style={{ fontSize: 13, color: 'var(--lp-text-muted)', lineHeight: 1.6 }}>
 We apply only when skills and experience match exactly.
 </p>
 </div>
 <div>
 <p className="trust-heading" style={{ fontSize: 13, fontWeight: 700, color: 'var(--lp-text)', marginBottom: 6 }}>
 What you get
 </p>
 <p className="trust-body" style={{ fontSize: 13, color: 'var(--lp-text-muted)', lineHeight: 1.6 }}>
 Target of 8–10 tailored applications a day. WhatsApp update for each one.
 </p>
 </div>
 </div>
 </section>

      {/* ── CALLBACK STATS (live, aggregate-only) ───────────── */}
 <CallbackHighlights />

 {/* ── STRAIGHT FROM THEIR INBOXES ──────────────────────── */}
 <section id="inbox-proof" style={{ background: '#0f0f0f', padding: '88px 0', overflow: 'hidden', scrollMarginTop: 72 }}>
 <div style={{ maxWidth: 780, margin: '0 auto', padding: '0 24px 48px', textAlign: 'center' }}>
 <p style={{ fontSize: 13, fontWeight: 700, letterSpacing: '0.06em', color: '#22c55e',
 textTransform: 'uppercase', marginBottom: 14 }}>
 Straight from members' inboxes
 </p>
 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontWeight: 400,
 fontSize: 'clamp(30px,5vw,44px)', color: '#fff', marginBottom: 16, letterSpacing: '-0.01em' }}>
 50+ interview calls
 </h2>
 <p style={{ fontSize: 15.5, color: 'var(--lp-text-muted)', lineHeight: 1.6 }}>
 Screening-call invites, interview confirmations, recruiter replies. Every screenshot
 below came straight from a member's own inbox.
 </p>
 </div>

 <div style={{ width: '100%', overflow: 'hidden' }}>
 <div className="inbox-marquee-track" style={{ display: 'flex', gap: 20, width: 'max-content' }}>
 {[...INBOX_PROOFS, ...INBOX_PROOFS].map((src, i) => (
 <div key={i} style={{
 flexShrink: 0, width: 260, borderRadius: 18, overflow: 'hidden',
 border: '1px solid #262626', boxShadow: '0 20px 40px -20px rgba(0,0,0,0.7)',
 background: '#1a1a1a',
 }}>
 <img src={src} width={260} height={400} loading="lazy" decoding="async"
 alt={i < INBOX_PROOFS.length ? 'Recruiter reply to an ApplyMate job application' : ''}
 aria-hidden={i >= INBOX_PROOFS.length ? true : undefined} style={{
 display: 'block', width: '100%', height: 400, objectFit: 'cover', objectPosition: 'top',
 }} />
 </div>
 ))}
 </div>
 </div>

 <div style={{ textAlign: 'center', marginTop: 48, padding: '0 24px' }}>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-bg)', color: 'var(--lp-text)', border: 'none',
 padding: '15px 36px', borderRadius: 12, fontSize: 15, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif",
 }}>
 Get your own inbox proof →
 </button>
 </div>
 </section>

 {/* ── TESTIMONIALS (hidden until real ones are added) ─── */}
 <Testimonials />

 {/* ── WHY APPLYMATE (comparison table) ─────────────────── */}
 <section style={{ background: 'var(--lp-bg)', borderTop: '1px solid #f0f0f0', padding: '88px 0' }}>
 <div style={{ maxWidth: 1000, margin: '0 auto', padding: '0 24px' }}>
 <p className="eyebrow-label" style={{ marginBottom: 10 }}>
 COMPARE
 </p>
 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 34, fontWeight: 400,
 color: 'var(--lp-text)', letterSpacing: '-0.02em', marginBottom: 8 }}>
 Why ApplyMate?
 </h2>
 <p style={{ fontSize: 14, color: 'var(--lp-text-muted)' }} className="why-swipe-hint">
 Swipe to compare →
 </p>
 </div>

 <div style={{ overflowX: 'auto', padding: '28px 24px 8px', WebkitOverflowScrolling: 'touch' }}>
 <div style={{ display: 'grid', gridTemplateColumns: '150px 240px 200px 200px',
 gap: 0, minWidth: 790, maxWidth: 1000, margin: '0 auto' }}>

 {/* header row */}
 <div />
 <div style={{ background: '#0f0f0f', borderRadius: '14px 14px 0 0', padding: '18px 20px', textAlign: 'center' }}>
 <span style={{ display: 'inline-block', fontSize: 11, fontWeight: 700, color: 'var(--lp-text)',
 background: 'var(--lp-bg)', padding: '3px 10px', borderRadius: 999, marginBottom: 10 }}>
 ★ MOST EFFECTIVE
 </span>
 <p className="compare-title" style={{ fontSize: 16, fontWeight: 700, color: '#fff' }}>ApplyMate</p>
 <p className="compare-sub" style={{ fontSize: 12, color: 'rgba(255,255,255,0.5)' }}>Done for you</p>
 </div>
 <div style={{ padding: '18px 16px', textAlign: 'center' }}>
 <p className="compare-title" style={{ fontSize: 15, fontWeight: 700, color: 'var(--lp-text)' }}>Applying solo</p>
 <p className="compare-sub" style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>DIY, manual</p>
 </div>
 <div style={{ padding: '18px 16px', textAlign: 'center' }}>
 <p className="compare-title" style={{ fontSize: 15, fontWeight: 700, color: 'var(--lp-text)' }}>Staffing agencies</p>
 <p className="compare-sub" style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>Agencies & consultancies</p>
 </div>

 {[
 { label: 'Your salary', us: 'Keep 100% of your salary', them1: 'Keep 100% (but wastes your time)', them2: '20–30% salary commission' },
 { label: 'Job selection', us: 'Matched to your skills daily', them1: 'You scroll and guess', them2: 'Manual, slow selection' },
 { label: 'Resume', us: 'Resume rewritten to match each JD', them1: 'Same resume for most jobs', them2: 'Same resume for most jobs' },
 { label: 'Volume', us: 'Target: 8–10 tailored applications/day', them1: '3–5/day before burnout', them2: 'Limited applications' },
 { label: 'The work', us: 'We apply. You just interview.', them1: 'You do everything, alone', them2: 'Manual process, slow' },
 { label: 'Tracking', us: 'Live dashboard, every application', them1: 'A messy spreadsheet, maybe', them2: 'Little or no transparency' },
 { label: 'Where we apply', us: 'Official career pages, every time.', them1: 'Mostly job boards, Easy Apply', them2: 'Mostly job boards & Easy Apply' },
 { label: 'Cost', us: 'Free to start, cancel anytime', them1: 'Free, but costs your time', them2: 'High upfront fees ($1,200+)' },
 ].map((row, i) => (
 <>
 <div key={row.label + 'l'} style={{ padding: '16px 12px', display: 'flex', alignItems: 'center',
 borderTop: '1px solid #f0f0f0', fontSize: 12, fontWeight: 700, color: 'var(--lp-text)',
 letterSpacing: '0.02em', textTransform: 'uppercase' }}>
 {row.label}
 </div>
 <div key={row.label + 'us'} style={{ padding: '16px 20px', background: 'var(--lp-surface-alt)',
 borderTop: '1px solid #e8edff', display: 'flex', alignItems: 'flex-start', gap: 10,
 borderLeft: '1px solid #e8edff', borderRight: '1px solid #e8edff',
 borderBottom: i === 7 ? '1px solid #e8edff' : 'none',
 borderRadius: i === 7 ? '0 0 14px 14px' : 0 }}>
 <TICK /><span className="compare-us-text" style={{ fontSize: 13, fontWeight: 600, color: 'var(--lp-text)', lineHeight: 1.4 }}>{row.us}</span>
 </div>
 <div key={row.label + 't1'} style={{ padding: '16px 16px', borderTop: '1px solid #f0f0f0',
 display: 'flex', alignItems: 'flex-start', gap: 10 }}>
 <CROSS /><span className="compare-them-text" style={{ fontSize: 13, color: 'var(--lp-text-muted)', lineHeight: 1.4 }}>{row.them1}</span>
 </div>
 <div key={row.label + 't2'} style={{ padding: '16px 16px', borderTop: '1px solid #f0f0f0',
 display: 'flex', alignItems: 'flex-start', gap: 10 }}>
 <CROSS /><span className="compare-them-text" style={{ fontSize: 13, color: 'var(--lp-text-muted)', lineHeight: 1.4 }}>{row.them2}</span>
 </div>
 </>
 ))}
 </div>
 </div>

 <div style={{ textAlign: 'center', marginTop: 8 }}>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none',
 padding: '14px 32px', borderRadius: 12, fontSize: 15, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif",
 }}>
 Start now, 4 min setup →
 </button>
 </div>
 </section>

 {/* ── PRICING (visible before sign-up: price is the top objection) ───────── */}
 <section id="pricing" style={{ maxWidth: 1000, margin: '0 auto', padding: '0 24px 96px', scrollMarginTop: 72 }}>
 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 40, fontWeight: 400,
 textAlign: 'center', letterSpacing: '-0.025em', color: 'var(--lp-text)', marginBottom: 12 }}>
 Simple pricing. No auto-renewal.
 </h2>
 <p style={{ fontSize: 16, color: 'var(--lp-text-muted)', textAlign: 'center', maxWidth: 520, margin: '0 auto 40px', lineHeight: 1.6 }}>
 Start free and apply yourself, or let our team apply for you.
 </p>
 {bfSale && (
 <p style={{ textAlign: 'center', margin: '-20px 0 28px' }}>
 <span style={{ display: 'inline-block', background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', borderRadius: 999, padding: '8px 18px', fontSize: 13.5, fontWeight: 600 }}>
 Black Friday Sale: 10% off every paid plan. Code <span style={{ color: '#e8b96b' }}>applymate10</span> at checkout
 </span>
 </p>
 )}
 <div className="pricing-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 16 }}>
 {(() => {
 const IN = getCountry('IN')!
 const cards: { name: string; price: string; sale?: string; per: string; tag?: string; points: string[]; cta: string; dark?: boolean }[] = [
 { name: 'Free', price: formatMoney(0, IN), per: 'always free', points: ['Daily matched job feed', 'You apply yourself', 'Up to 30 applications a month'], cta: 'Start free' },
 ...([['Basic', 'basic', ['Daily matched job feed', 'You apply yourself', 'Save and track jobs']],
 ['Pro', 'pro', ['Our team applies for you', 'Tailored cover letter per job', 'Live application tracker']],
 ['Max Pro', 'maxpro', ['Everything in Pro', 'Interview support']]] as [string, PaidPlanId, string[]][]).map(([name, id, points]) => ({
 name, price: formatMoney(planPrice(IN, id).price, IN), sale: bfSale ? formatMoney(Math.round(planPrice(IN, id).price * 90) / 100, IN) : undefined, per: 'for 30 days', points,
 tag: id === 'basic' ? undefined : 'We apply for you', cta: 'Get started', dark: id === 'pro',
 })),
 ]
 return cards.map(c => (
 <div key={c.name} className="pricing-card" style={{ border: c.dark ? '2px solid #0f0f0f' : '1px solid #e5e5e5', borderRadius: 16,
 padding: '24px 20px', background: 'var(--lp-bg)', display: 'flex', flexDirection: 'column' }}>
 <div style={{ minHeight: 22, marginBottom: 6 }}>
 {c.tag && <span style={{ fontSize: 11, fontWeight: 700, color: '#15803d', background: '#f0fdf4', border: '1px solid #bbf7d0',
 borderRadius: 999, padding: '3px 10px' }}>{c.tag}</span>}
 </div>
 <p style={{ fontSize: 15, fontWeight: 700, color: 'var(--lp-text)', margin: '0 0 4px' }}>{c.name}</p>
 <p style={{ margin: '0 0 16px' }}>
 {c.sale && <span style={{ fontSize: 16, color: 'var(--lp-text-muted)', textDecoration: 'line-through', marginRight: 8 }}>{c.price}</span>}
 <span style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 38, color: 'var(--lp-text)', letterSpacing: '-0.02em' }}>{c.sale ?? c.price}</span>
 <span style={{ fontSize: 13, color: 'var(--lp-text-muted)' }}> {c.per}</span>
 {c.sale && <span style={{ display: 'block', fontSize: 11.5, fontWeight: 700, color: '#b45309', marginTop: 2 }}>10% OFF · code applymate10</span>}
 </p>
 <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 20px', flex: 1 }}>
 {c.points.map(pt => (
 <li key={pt} style={{ fontSize: 13.5, color: 'var(--lp-text-muted)', lineHeight: 1.5, marginBottom: 8, display: 'flex', gap: 8 }}>
 <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5" style={{ flexShrink: 0, marginTop: 3 }}><polyline points="20 6 9 17 4 12"/></svg>
 {pt}
 </li>
 ))}
 </ul>
 <button onClick={goSignUp} style={{ background: c.dark ? '#0f0f0f' : '#fff', color: c.dark ? '#fff' : '#0f0f0f',
 border: '1px solid #0f0f0f', padding: '12px 16px', borderRadius: 10, fontSize: 14, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>{c.cta}</button>
 </div>
 ))
 })()}
 </div>
 <p style={{ fontSize: 13, color: 'var(--lp-text-muted)', textAlign: 'center', margin: '24px auto 0', maxWidth: 620, lineHeight: 1.6 }}>
 Prices shown for India. Other countries pay the same number in their local currency, for example $50 for Pro in the US.
 7-day trial available once per account. One-time payment, no auto-renewal.{' '}
 <a href="/pricing.html" style={{ color: 'var(--lp-text-muted)' }}>Full pricing and countries</a>
 </p>
 </section>

 {/* ── 100% MONEY BACK PROGRAM ──────────────────────────── */}
 <section style={{ maxWidth: 780, margin: '0 auto', padding: '0 24px 96px' }}>
 <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 20, padding: '40px 32px' }}>
 <div style={{ display: 'inline-flex', alignItems: 'center', gap: 10, background: '#dcfce7',
 border: '1px solid #bbf7d0', borderRadius: 999, padding: '6px 18px 6px 6px', marginBottom: 24 }}>
 <span style={{ background: '#16a34a', color: '#fff', fontSize: 11, fontWeight: 800,
 letterSpacing: '0.02em', borderRadius: 999, padding: '5px 12px' }}>FIRST 10</span>
 <span style={{ fontSize: 12.5, fontWeight: 700, color: '#15803d', letterSpacing: '0.03em' }}>
 MEMBERS ONLY · MONEY-BACK PROGRAM
 </span>
 </div>

 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontWeight: 400,
 fontSize: 'clamp(26px,4.5vw,36px)', color: 'var(--lp-text)', marginBottom: 16, letterSpacing: '-0.01em' }}>
 Land a job. Get your money back.
 </h2>
 <p style={{ fontSize: 15.5, color: '#4b5563', lineHeight: 1.7, marginBottom: 32 }}>
 The first 10 subscribers who land a job through an ApplyMate application get a{' '}
 <strong style={{ color: 'var(--lp-text)' }}>100% refund</strong> of one month&apos;s fee, just do a short podcast
                episode with us about your job search. Prefer to skip the podcast? You'll still get{' '}
 <strong style={{ color: 'var(--lp-text)' }}>50% back</strong>. Send your offer letter within 7 days of the offer so we can verify it.
 </p>

 <div style={{ background: 'var(--lp-bg)', border: '1px solid #bbf7d0', borderRadius: 14, padding: '22px 24px' }}>
 <p style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, fontWeight: 700,
 color: '#15803d', marginBottom: 18 }}>
 <span style={{ width: 8, height: 8, borderRadius: '50%', background: '#16a34a', display: 'inline-block' }} />
 This program is limited to the first {jobRefundTotal} placements
 </p>

 <div style={{ position: 'relative', height: 6, background: '#dcfce7', borderRadius: 999 }}>
 <div style={{
 position: 'absolute', top: 0, left: 0, height: 6, borderRadius: 999,
 background: '#16a34a',
 width: jobRefundBarFilled ? `${Math.min(100, (jobRefundClaimed / jobRefundTotal) * 100)}%` : '0%',
 transition: 'width 1.1s cubic-bezier(0.22,1,0.36,1)',
 }} />
 <div style={{
 position: 'absolute', top: '50%', left: 0, width: 14, height: 14,
 borderRadius: '50%', background: '#16a34a', transform: 'translate(-50%,-50%)',
 }} />
 <div style={{
 position: 'absolute', top: '50%', width: 10, height: 10, borderRadius: '50%',
 background: 'var(--lp-bg)', border: '2px solid #16a34a',
 left: jobRefundBarFilled ? `${Math.min(100, (jobRefundClaimed / jobRefundTotal) * 100)}%` : '0%',
 transform: 'translate(-50%,-50%)',
 transition: 'left 1.1s cubic-bezier(0.22,1,0.36,1)',
 }} />
 <div style={{
 position: 'absolute', top: '50%', right: 0, width: 14, height: 14,
 borderRadius: '50%', border: '1.5px solid #bbf7d0', background: 'var(--lp-bg)',
 transform: 'translate(50%,-50%)',
 }} />
 </div>
 <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 10 }}>
 <span style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>0</span>
 <span style={{ fontSize: 12, color: 'var(--lp-text-muted)' }}>{jobRefundTotal}</span>
 </div>
 <p style={{ fontSize: 13, color: '#4b5563', marginTop: 6 }}>
 <strong style={{ color: 'var(--lp-text)' }}>{jobRefundClaimed} of {jobRefundTotal}</strong> spots claimed so far
 </p>

 {/* Verified placement */}
 <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 18, paddingTop: 16,
 borderTop: '1px solid #dcfce7' }}>
 <img src="/nestack-logo.png" alt="Nestack Technologies logo" width={44} height={44}
 style={{ width: 44, height: 44, borderRadius: '50%', flexShrink: 0, border: '1px solid #e5e7eb' }} />
 <p style={{ fontSize: 13.5, color: '#4b5563', lineHeight: 1.5, margin: 0 }}>
 <strong style={{ color: 'var(--lp-text)' }}>1 member has landed a job</strong> at{' '}
 <strong style={{ color: 'var(--lp-text)' }}>Nestack Technologies</strong> through an ApplyMate application.
 </p>
 </div>
 </div>

 <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 16,
 marginTop: 24, flexWrap: 'wrap' }}>
 <p style={{ fontSize: 13, color: '#15803d', fontWeight: 600 }}>
 First come, first served. Once {jobRefundTotal} members claim it, it's gone for good.
 </p>
 <button onClick={goSignUp} style={{
 background: '#16a34a', color: '#fff', border: 'none', flexShrink: 0,
 padding: '13px 28px', borderRadius: 10, fontSize: 14.5, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif", whiteSpace: 'nowrap',
 }}>
 Claim your spot →
 </button>
 </div>
 </div>
 </section>

 {/* ── FAQ ───────────────────────────────────────────────── */}
 <section style={{ background: 'var(--lp-bg)', padding: '96px 24px' }}>
 <div style={{ maxWidth: 680, margin: '0 auto' }}>
 <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify({
 '@context': 'https://schema.org',
 '@type': 'FAQPage',
 mainEntity: FAQS.map(faq => ({
 '@type': 'Question',
 name: faq.q,
 acceptedAnswer: { '@type': 'Answer', text: faq.a },
 })),
 }) }} />
 <p className="eyebrow-label" style={{ textAlign: 'center', marginBottom: 12 }}>
 FAQ
 </p>
 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 40,
 fontWeight: 400, textAlign: 'center', letterSpacing: '-0.025em',
 color: 'var(--lp-text)', marginBottom: 52 }}>
 Every question you have.
 </h2>

 {FAQS.map((faq, i) => (
 <div key={i} style={{ borderBottom: '1px solid #ebebeb' }}>
 <button
 onClick={() => setOpenFaq(openFaq === i ? null : i)}
 style={{
 width: '100%', background: 'none', border: 'none', padding: '22px 0',
 display: 'flex', justifyContent: 'space-between', alignItems: 'center',
 cursor: 'pointer', textAlign: 'left', fontFamily: "'Inter',sans-serif",
 }}>
 <span className="faq-question" style={{ fontSize: 16, fontWeight: 600, color: 'var(--lp-text)', paddingRight: 24 }}>
 {faq.q}
 </span>
 <span style={{ fontSize: 22, color: 'var(--lp-text-muted)', flexShrink: 0,
 transform: openFaq === i ? 'rotate(45deg)' : 'none',
 transition: 'transform 0.2s', display: 'block' }}>+</span>
 </button>
 <div style={{
 display: 'grid',
 gridTemplateRows: openFaq === i ? '1fr' : '0fr',
 transition: 'grid-template-rows 0.3s ease',
 }}>
 <div style={{ overflow: 'hidden' }}>
 <p className="faq-answer" style={{ fontSize: 15, color: 'var(--lp-text-muted)', lineHeight: 1.7,
 paddingBottom: 22, paddingRight: 32 }}>
 {faq.a}
 </p>
 </div>
 </div>
 </div>
 ))}

 <div style={{ textAlign: 'center', marginTop: 48 }}>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none',
 padding: '16px 40px', borderRadius: 12, fontSize: 15, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif",
 }}>
 I'm ready. Count me in
 </button>
 </div>
 </div>
 </section>

 {/* ── FINAL CTA ─────────────────────────────────────────── */}
 <section style={{ background: '#0f0f0f', padding: '100px 24px', textAlign: 'center' }}>
 <p className="eyebrow-label" style={{ color: 'rgba(255,255,255,0.35)', marginBottom: 20 }}>
 YOUR MOVE
 </p>
 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif",
 fontSize: 'clamp(36px,6vw,64px)', fontWeight: 400,
 color: '#fff', lineHeight: 1.1, letterSpacing: '-0.03em', marginBottom: 16 }}>
 Every day you wait<br />
 <span style={{ color: 'rgba(255,255,255,0.35)' }}>is a day someone else</span><br />
 gets the role you wanted.
 </h2>
 <p style={{ fontSize: 18, color: 'rgba(255,255,255,0.55)', marginBottom: 48, maxWidth: 480, margin: '0 auto 48px' }}>
 {bfSale ? <>Black Friday Sale: <strong style={{ color: '#e8b96b' }}>10% off</strong> paid plans with code <strong style={{ color: '#fff' }}>applymate10</strong>.</> : 'Free to start. Paid plans apply for you.'}
 </p>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-bg)', color: 'var(--lp-text)', border: 'none',
 padding: '20px 56px', borderRadius: 14, fontSize: 19, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif", letterSpacing: '-0.02em',
 boxShadow: '0 8px 40px rgba(255,255,255,0.15)',
 }}>
 Start now, 4 min setup →
 </button>
 <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.3)', marginTop: 18 }}>
 Setup in 4 min, Free to start, No auto-renewal, Cancel anytime
 </p>
 </section>

 {/* ── FOR RECRUITERS ────────────────────────────────────── */}
 <section id="recruiters" style={{ background: 'var(--lp-surface-alt)', borderTop: '1px solid #e8e8e8', maxWidth: '100%', margin: 0, padding: '72px 24px', scrollMarginTop: 72 }}>
 <div style={{ maxWidth: 760, margin: '0 auto', textAlign: 'center', background: 'var(--lp-bg)', border: '1px solid #e5e5e5',
 borderRadius: 20, padding: '48px 28px', boxShadow: '0 8px 32px rgba(0,0,0,0.06)' }}>
 <p className="eyebrow-label" style={{ marginBottom: 12, color: 'var(--lp-text-muted)' }}>FOR RECRUITERS</p>
 <h2 style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 40,
 fontWeight: 400, letterSpacing: '-0.025em', color: 'var(--lp-text)', marginBottom: 12 }}>
 Hiring? Meet candidates who are ready to interview.
 </h2>
 <p style={{ fontSize: 16, color: 'var(--lp-text-muted)', lineHeight: 1.6, marginBottom: 32 }}>
 Browse candidate profiles, post jobs and connect with job seekers from around the world.
 </p>
 <div style={{ display: 'flex', justifyContent: 'center', gap: 12, flexWrap: 'wrap', marginBottom: 32 }}>
 {['Browse candidate profiles', 'Post jobs for review', 'Company email required'].map(t => (
 <span key={t} style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 13.5, color: 'var(--lp-text-muted)',
 background: 'var(--lp-bg)', border: '1px solid #e8e8e8', borderRadius: 999, padding: '8px 16px' }}>
 <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="#22c55e" strokeWidth="2.5"><polyline points="20 6 9 17 4 12"/></svg>
 {t}
 </span>
 ))}
 </div>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)', border: 'none', borderRadius: 12,
 padding: '14px 32px', fontSize: 15, fontWeight: 600, cursor: 'pointer', fontFamily: "'Inter',sans-serif",
 }}>
 Join as a recruiter →
 </button>
 <p style={{ fontSize: 12.5, color: 'var(--lp-text-muted)', marginTop: 14 }}>
 Recruiter accounts are reviewed before access.
 </p>
 </div>
 </section>

{/* ── FOOTER ────────────────────────────────────────────── */}
 <footer style={{ background: '#0f0f0f', borderTop: '1px solid rgba(255,255,255,0.08)', padding: '56px 24px 88px', position: 'relative', overflow: 'hidden' }}>
 <div style={{ maxWidth: 1100, margin: '0 auto', position: 'relative', zIndex: 1 }}>

 {/* CTA */}
 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 24, flexWrap: 'wrap',
 paddingBottom: 40, borderBottom: '1px solid rgba(255,255,255,0.08)' }}>
 <div style={{ minWidth: 260 }}>
 {bfLeft > 0 ? (
 <>
 <BlackFridayLogo size={26} />
 <p style={{ color: 'rgba(255,255,255,0.7)', fontSize: 15, margin: '14px 0 0', lineHeight: 1.6 }}>
 10% off across all plans. Code{' '}
 <strong style={{ color: 'var(--lp-text)', background: '#e8b96b', borderRadius: 6, padding: '2px 8px', fontWeight: 700 }}>applymate10</strong>{' '}
 ends in
 </p>
 <div style={{ marginTop: 18 }}><BlackFridayCountdown ms={bfLeft} size="lg" /></div>
 </>
 ) : (
 <p style={{ fontFamily: "'Instrument Serif',Georgia,serif", color: '#fff', fontSize: 28, margin: 0 }}>
 We apply. You get interviews.
 </p>
 )}
 </div>
 <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
 <button onClick={goSignUp} style={{ background: 'var(--lp-bg)', color: 'var(--lp-text)', border: 'none', borderRadius: 10,
 padding: '12px 22px', fontSize: 14, fontWeight: 600, cursor: 'pointer', fontFamily: "'Inter',sans-serif" }}>
 Start for free
 </button>
 <a href="/pricing.html" style={{ background: 'rgba(255,255,255,0.08)', color: '#fff', borderRadius: 10,
 padding: '12px 22px', fontSize: 14, fontWeight: 600, textDecoration: 'none', fontFamily: "'Inter',sans-serif" }}>
 View plans
 </a>
 </div>
 </div>

 {/* LINK COLUMNS */}
 <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 32, padding: '40px 0 32px' }}>
 {[
 { title: 'Product', links: [['Pricing', '/pricing.html'], ['How it works', '/how-it-works.html'], ['FAQ', '/faq.html'], ['Compare', '/compare-ways-to-apply.html']] },
 { title: 'Explore', links: [['India', '/job-application-service-india.html'], ['Countries', '/countries.html'], ['Status', '/status']] },
 { title: 'Company', links: [['About', '/about'], ['Contact', '/contact'], ['For recruiters', '/#recruiters']] },
 { title: 'Legal', links: [['Terms', '/terms'], ['Privacy', '/privacy'], ['Refund policy', '/refund-policy']] },
 ].map(col => (
 <div key={col.title}>
 <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', margin: '0 0 14px', fontWeight: 500 }}>{col.title}</p>
 <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
 {col.links.map(([label, href]) => (
 <a key={href} href={href} className="footer-link"
 style={{ fontSize: 14, color: 'rgba(255,255,255,0.8)', textDecoration: 'none' }}>{label}</a>
 ))}
 </div>
 </div>
 ))}
 <div>
 <p style={{ fontSize: 13, color: 'rgba(255,255,255,0.4)', margin: '0 0 14px', fontWeight: 500 }}>Community</p>
 <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
 <a href="https://www.linkedin.com/company/applym-ate/" target="_blank" rel="noopener noreferrer" aria-label="ApplyMate on LinkedIn">
 <svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#0a66c2"/><text x="16" y="21.5" textAnchor="middle" fontSize="15" fontWeight="700" fill="#fff" fontFamily="Inter,Arial,sans-serif">in</text></svg>
 </a>
 <a href="https://whatsapp.com/channel/0029VbA37aS0AgWJ2nQNYT2D" target="_blank" rel="noopener noreferrer" aria-label="ApplyMate WhatsApp channel">
 <svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#25d366"/><path d="M16 7.5a8.5 8.5 0 0 0-7.3 12.9L7.5 24.5l4.2-1.1A8.5 8.5 0 1 0 16 7.5z" fill="none" stroke="#fff" strokeWidth="1.8" strokeLinejoin="round"/><path d="M13 12.6c.6 2.4 2.9 4.7 5.8 5.8l1.2-1.4-2-1.2-.9.8c-.9-.5-1.9-1.4-2.4-2.4l.8-.9-1.2-2z" fill="#fff"/></svg>
 </a>
 <a href="https://www.instagram.com/applymate.in" target="_blank" rel="noopener noreferrer" aria-label="ApplyMate on Instagram">
 <svg width="32" height="32" viewBox="0 0 32 32"><defs><linearGradient id="amIg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#feda75"/><stop offset=".35" stopColor="#fa7e1e"/><stop offset=".65" stopColor="#d62976"/><stop offset="1" stopColor="#4f5bd5"/></linearGradient></defs><circle cx="16" cy="16" r="16" fill="url(#amIg)"/><rect x="9" y="9" width="14" height="14" rx="4" fill="none" stroke="#fff" strokeWidth="1.8"/><circle cx="16" cy="16" r="3.3" fill="none" stroke="#fff" strokeWidth="1.8"/><circle cx="20.2" cy="11.8" r="1" fill="#fff"/></svg>
 </a>
 <a href="https://t.me/+NB5jne1iHO4yZjdl" target="_blank" rel="noopener noreferrer" aria-label="ApplyMate Telegram channel">
 <svg width="32" height="32" viewBox="0 0 32 32"><circle cx="16" cy="16" r="16" fill="#229ed9"/><path d="M8 15.6l15-5.8c.7-.3 1.3.2 1.1 1.2l-2.6 12c-.2.9-.7 1.1-1.4.7l-4-2.9-1.9 1.9c-.2.2-.4.4-.8.4l.3-4.1 7.4-6.7c.3-.3-.1-.4-.5-.2l-9.2 5.8-4-1.2c-.9-.3-.9-.9.2-1.3z" fill="#fff"/></svg>
 </a>
 </div>
 </div>
 </div>

 {/* BOTTOM */}
 <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12, flexWrap: 'wrap',
 paddingTop: 20, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
 <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
 <div style={{ width: 26, height: 26, borderRadius: 7, background: 'rgba(255,255,255,0.08)',
 display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
 <img src="/logo-mark.png" alt="ApplyMate" style={{ width: 18, height: 18, objectFit: 'contain' }} />
 </div>
 <span style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.6)' }}>ApplyMate</span>
 </div>
 <p style={{ fontSize: 12, color: 'rgba(255,255,255,0.35)', margin: 0 }}>© 2026 ApplyMate. All rights reserved.</p>
 </div>
 </div>

 {/* watermark */}
 <div aria-hidden="true" style={{ fontFamily: "'Instrument Serif',Georgia,serif", fontSize: 'clamp(64px, 16vw, 200px)',
 lineHeight: 0.8, textAlign: 'center', color: 'rgba(255,255,255,0.04)', marginTop: 24, userSelect: 'none', letterSpacing: '-0.03em' }}>
 applymate
 </div>
 </footer>

 {/* ── STICKY CTA BAR ────────────────────────────────────── */}
 <div style={{
 position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 200,
 background: '#0f0f0f', borderTop: '1px solid rgba(255,255,255,0.1)',
 padding: '14px 24px',
 display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 24,
 transform: showSticky ? 'translateY(0)' : 'translateY(100%)',
 transition: 'transform 0.3s ease',
 boxShadow: '0 -8px 32px rgba(0,0,0,0.3)',
 }}>
 <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
 <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22c55e',
 display: 'block', boxShadow: '0 0 0 3px rgba(34,197,94,0.25)' }} />
 <span className="sticky-bar-text" style={{ fontSize: 14, color: '#fff', fontWeight: 500 }}>
 bfSale ? <><strong>Black Friday: 10% off</strong> · code applymate10 · {bfShort} left</> : <><strong>Free to start.</strong> Paid plans apply for you.</>
 </span>
 </div>
 <button onClick={goSignUp} style={{
 background: 'var(--lp-bg)', color: 'var(--lp-text)', border: 'none',
 padding: '10px 28px', borderRadius: 8, fontSize: 14, fontWeight: 700,
 cursor: 'pointer', fontFamily: "'Inter',sans-serif", whiteSpace: 'nowrap',
 }}>
 Get started →
 </button>
 </div>

 <style>{`
 .eyebrow-label {
 font-size: 11px;
 font-weight: 700;
 letter-spacing: 0.12em;
 text-transform: uppercase;
 color: #b5b5b5;
 }
 @keyframes fadeInUp {
 from { opacity: 0; transform: translateY(10px); }
 to { opacity: 1; transform: translateY(0); }
 }
 @keyframes inboxMarquee {
 from { transform: translateX(0); }
 to { transform: translateX(-50%); }
 }
 .inbox-marquee-track { animation: inboxMarquee 38s linear infinite; }
 .inbox-marquee-track:hover { animation-play-state: paused; }
 @media (prefers-reduced-motion: reduce) {
 .inbox-marquee-track { animation: none; }
 }
 @media (max-width: 1024px) and (min-width: 769px) {
 .pricing-grid { grid-template-columns: repeat(2,1fr) !important; }
 }
 @media (max-width: 900px) { .nav-links { display: none !important; } }
 @media (max-width: 600px) {
 .nav-free-pill { display: none !important; }
 .nav-signin { display: none !important; }
 .nav-inner { padding: 0 16px !important; gap: 6px !important; }
 }
 @media (max-width: 640px) {
 .eyebrow-label { font-size: 12px !important; }
 .compare-title { font-size: 15px !important; }
 .compare-sub { font-size: 12.5px !important; }
 .compare-us-text { font-size: 14.5px !important; }
 .compare-them-text { font-size: 13.5px !important; }
 .trust-heading { font-size: 14px !important; }
 .trust-body { font-size: 14.5px !important; }
 .price-label { font-size: 14px !important; }
 .price-tagline { font-size: 13px !important; }
 .price-amount { font-size: 30px !important; }
 .price-sub { font-size: 12.5px !important; }
 .faq-question { font-size: 15px !important; }
 .faq-answer { font-size: 14.5px !important; }
 .footer-link { font-size: 13px !important; }
 .step-title { font-size: 20px !important; }
 .step-desc { font-size: 14.5px !important; }
 .activity-pill-text { font-size: 14.5px !important; }
 .sticky-bar-text { font-size: 13.5px !important; }
 }
 @media (max-width: 640px) {
 .steps-card, .pricing-card { animation: fadeInUp 0.5s ease both !important; }
 }
 @media (max-width: 640px) and (prefers-reduced-motion: no-preference) {
 @keyframes fadeInUpMobile {
 from { opacity: 0; transform: translateY(18px); }
 to { opacity: 1; transform: translateY(0); }
 }
 .steps-card { animation: fadeInUpMobile 0.55s ease both !important; }
 }
 @media (max-width: 768px) {
 .steps-progress-track, .steps-progress-fill { display: none !important; }
 .steps-grid {
 display: flex !important;
 overflow-x: auto !important;
 scroll-snap-type: x mandatory !important;
 -webkit-overflow-scrolling: touch !important;
 gap: 0 !important;
 border-radius: 16px !important;
 scrollbar-width: none !important;
 }
 .steps-grid::-webkit-scrollbar { display: none !important; }
 .steps-card {
 flex: 0 0 86vw !important;
 scroll-snap-align: center !important;
 }
 div[style*="repeat(3,1fr)"] { grid-template-columns: 1fr !important; }
 div[style*="1fr 1fr"] { grid-template-columns: 1fr !important; }
 div[style*="gridTemplateColumns: '1fr 1fr'"] { grid-template-columns: 1fr !important; }

 .pricing-grid {
 display: flex !important;
 overflow-x: auto !important;
 scroll-snap-type: x mandatory !important;
 -webkit-overflow-scrolling: touch !important;
 gap: 14px !important;
 padding: 4px 24px 20px !important;
 margin: 0 -24px !important;
 max-width: 100vw !important;
 scrollbar-width: none !important;
 }
 .pricing-grid::-webkit-scrollbar { display: none !important; }
 .pricing-card {
 flex: 0 0 82vw !important;
 scroll-snap-align: center !important;
 transform: none !important;
 }
 }
 `}</style>
 </div>
 )
}
