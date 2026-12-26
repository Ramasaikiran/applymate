import { track } from '../lib/analytics'
import { useEffect, useState, useRef, Suspense, lazy, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { recruiterHome } from '../lib/routing'
import { getCountry, planPrice, formatMoney, COUNTRIES, type PaidPlanId } from '../lib/pricing'

const CallbackHighlights = lazy(() => import('../components/CallbackHighlights'))
const Testimonials = lazy(() => import('../components/Testimonials'))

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

const INBOX_PROOFS = [
  inboxProof1, inboxProof2, inboxProof3, inboxProof4, inboxProof5, inboxProof6,
  inboxProof7, inboxProof8, inboxProof9, inboxProof10, inboxProof11, inboxProof12,
]

/* Phosphor-style icons (B6) */
function IconCheck({ className = '' }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <polyline points="216 72 104 184 48 128" />
    </svg>
  )
}
function IconX({ className = '' }: { className?: string }) {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <line x1="200" y1="56" x2="56" y2="200" />
      <line x1="200" y1="200" x2="56" y2="56" />
    </svg>
  )
}
function IconArrowRight() {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="40" y1="128" x2="216" y2="128" />
      <polyline points="144 56 216 128 144 200" />
    </svg>
  )
}
function IconSun() {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="128" cy="128" r="56" />
      <line x1="128" y1="24" x2="128" y2="40" /><line x1="128" y1="216" x2="128" y2="232" />
      <line x1="24" y1="128" x2="40" y2="128" /><line x1="216" y1="128" x2="232" y2="128" />
      <line x1="54" y1="54" x2="66" y2="66" /><line x1="190" y1="190" x2="202" y2="202" />
      <line x1="202" y1="54" x2="190" y2="66" /><line x1="66" y1="190" x2="54" y2="202" />
    </svg>
  )
}
function IconMoon() {
  return (
    <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M216.7 152.6A91.9 91.9 0 0 1 103.4 39.3a92 92 0 1 0 113.3 113.3Z" />
    </svg>
  )
}
function IconBriefcase() {
  return (
    <svg width="20" height="20" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="32" y="72" width="192" height="144" rx="16" />
      <path d="M168 72V56a16 16 0 0 0-16-16h-48a16 16 0 0 0-16 16v16" />
      <path d="M32 128h192" />
    </svg>
  )
}
function IconShieldCheck() {
  return (
    <svg width="20" height="20" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M40 56h176v60c0 68-88 108-88 108S40 184 40 116V56Z" />
      <polyline points="92 124 116 148 164 100" />
    </svg>
  )
}
function IconFileText() {
  return (
    <svg width="20" height="20" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M200 224H56a8 8 0 0 1-8-8V40a8 8 0 0 1 8-8h96l56 56v128a8 8 0 0 1-8 8Z" />
      <polyline points="152 32 152 88 208 88" />
      <line x1="96" y1="136" x2="160" y2="136" />
      <line x1="96" y1="168" x2="160" y2="168" />
    </svg>
  )
}
function IconChartLine() {
  return (
    <svg width="20" height="20" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <polyline points="224 208 32 208 32 48" />
      <polyline points="200 72 128 144 96 112 32 176" />
    </svg>
  )
}

function CompanyImg({ name, src, width, wordmark, dark }: { name: string; src: string; width: number; wordmark?: boolean; dark?: boolean }) {
  const [failed, setFailed] = useState(false)
  if (failed) {
    return <span className="title-4 whitespace-nowrap" style={{ color: dark ? '#ffffff' : 'var(--lp-text)' }}>{wordmark ? name : ''}</span>
  }
  return wordmark ? (
    <img src={src} alt={`${name} logo`} loading="lazy" decoding="async" fetchPriority="low" width={width} height={28} onError={() => setFailed(true)}
      className="h-7 w-auto max-w-[140px] shrink-0 object-contain" />
  ) : (
    <img src={src} alt={`${name} logo`} loading="lazy" decoding="async" fetchPriority="low" width={32} height={32} onError={() => setFailed(true)}
      className="w-8 h-8 shrink-0 object-contain" />
  )
}

/* Footer newsletter signup (Outskill-style email capture) */
function FooterNewsletter() {
  const [email, setEmail] = useState('')
  const [sent, setSent] = useState(false)

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    if (!email.trim()) return
    track('newsletter_signup', { location: 'footer' })
    // TODO: wire to a real newsletter/CRM endpoint. For now we just acknowledge locally.
    setSent(true)
  }

  if (sent) {
    return <p className="body-6 shrink-0" style={{ color: '#ffffff' }}>You're on the list. Thanks!</p>
  }

  return (
    <form onSubmit={submit} className="flex items-center gap-2 w-full sm:w-auto">
      <input
        type="email"
        required
        value={email}
        onChange={e => setEmail(e.target.value)}
        placeholder="Enter your email"
        aria-label="Email address"
        className="flex-1 sm:w-64 min-w-0 rounded-lg px-4 py-2.5 border-0 body-6"
        style={{ background: '#ffffff', color: '#000000' }}
      />
      <button
        type="submit"
        className="lp-btn button-sm rounded-lg border-0 cursor-pointer px-4 py-2.5 shrink-0 font-semibold"
        style={{ background: '#C8FF3D', color: '#0a2e00' }}
      >
        Subscribe
      </button>
    </form>
  )
}

/* Sticky bottom price-anchor CTA bar (Outskill-style) */
function StickyCtaBar({ onCta }: { onCta: () => void }) {
  const { session } = useAuth()
  const [dismissed, setDismissed] = useState(false)
  if (session || dismissed) return null

  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-[150] border-t px-4 py-3 flex items-center justify-between gap-4 flex-wrap"
      style={{ background: '#000000', borderColor: '#272727', color: '#ffffff' }}
    >
      <div className="flex items-center gap-3 min-w-0">
        <span className="title-4 whitespace-nowrap">Start applying today</span>
        <span className="caption-5 whitespace-nowrap" style={{ color: '#a3a3a3' }}>
          Free to start · 7-day plans from{' '}
          <span style={{ textDecoration: 'line-through', color: '#757575' }}>₹500</span>{' '}
          <span style={{ color: '#ffffff' }}>₹99</span>
        </span>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={onCta}
          className="lp-btn button-sm rounded-lg border-0 cursor-pointer px-3 py-2"
          style={{ background: '#ffffff', color: '#000000' }}
        >
          Get started free
        </button>
        <button
          type="button"
          onClick={() => setDismissed(true)}
          aria-label="Dismiss"
          className="lp-btn p-2 rounded-lg border-0 bg-transparent cursor-pointer"
          style={{ color: '#a3a3a3' }}
        >
          <IconX />
        </button>
      </div>
    </div>
  )
}

/* Scroll reveal section (B7: IntersectionObserver, once only, 32px rise, base curve) */
function RevealSection({ children, id, className = '', style }: { children: ReactNode; id?: string; className?: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLElement>(null)
  const [shown, setShown] = useState(false)

  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setShown(true)
      return
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setShown(true)
          observer.disconnect()
        }
      },
      { threshold: 0.12 }
    )
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  return (
    <section
      ref={ref}
      id={id}
      className={`lp-reveal ${className}`}
      style={{
        scrollMarginTop: 96,
        opacity: shown ? 1 : 0,
        transform: shown ? 'translateY(0)' : 'translateY(32px)',
        transition: 'opacity 700ms cubic-bezier(0.22, 1, 0.36, 1), transform 700ms cubic-bezier(0.22, 1, 0.36, 1)',
        ...style,
      }}
    >
      {children}
    </section>
  )
}

/* Mandatory Tagline Reveal Section (B11: word-by-word opacity transition on scroll) */
function TaglineRevealSection() {
  const sectionRef = useRef<HTMLElement>(null)
  const [activeWords, setActiveWords] = useState(0)
  const words = 'Stop spending every evening on job boards. Our team applies through official company portals while you prepare for interviews.'.split(' ')

  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setActiveWords(words.length)
      return
    }
    let rafId = 0
    const update = () => {
      rafId = 0
      const el = sectionRef.current
      if (!el) return
      const rect = el.getBoundingClientRect()
      const vh = window.innerHeight || 800
      const start = vh * 0.82
      const end = vh * 0.28
      const progress = Math.min(1, Math.max(0, (start - rect.top) / (start - end)))
      const count = Math.round(progress * words.length)
      setActiveWords(prev => (count > prev ? count : prev))
    }
    const onScroll = () => {
      if (!rafId) rafId = window.requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      if (rafId) window.cancelAnimationFrame(rafId)
    }
  }, [words.length])

  return (
    <section ref={sectionRef} className="px-6 py-24" style={{ background: 'var(--lp-surface-alt)' }}>
      <div className="max-w-[680px] mx-auto text-center">
        <p className="heading-3" style={{ color: 'var(--lp-text)' }}>
          {words.map((w, i) => (
            <span
              key={i}
              style={{
                opacity: i < activeWords ? 1 : 0.28,
                transition: 'opacity 500ms cubic-bezier(0.22, 1, 0.36, 1)',
                display: 'inline-block',
                marginRight: '0.28em',
              }}
            >
              {w}
            </span>
          ))}
        </p>
      </div>
    </section>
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
  const [menuOpen, setMenuOpen] = useState(false)
  const [openFaq, setOpenFaq] = useState<number | null>(null)
  const [activeNav, setActiveNav] = useState<string>('how-it-works')

  function toggleTheme() {
    setTheme(t => {
      const next = t === 'light' ? 'dark' : 'light'
      localStorage.setItem('applymate-theme', next)
      return next
    })
  }

  const scrollToId = (id: string) => {
    setActiveNav(id)
    setMenuOpen(false)
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  /* Auth redirect */
  useEffect(() => {
    if (!session) return
    if (profile === null) return
    if (profile?.is_admin) { navigate('/admin', { replace: true }); return }
    if (isRecruiter) { navigate(recruiterHome(recruiter?.status ?? null), { replace: true }); return }
    if (!profile?.user_type) { navigate('/onboarding', { replace: true }); return }
    if (!subscription) { navigate('/subscription', { replace: true }); return }
    navigate('/dashboard', { replace: true })
  }, [session, profile, subscription, isRecruiter, recruiter, navigate])

  const goSignUp = () => { track('cta_click', { location: 'landing' }); navigate('/sign-up') }
  const goMockInterview = () => {
    track('cta_click', { location: 'landing_mock_interview' })
    navigate(session ? '/mock-interview' : '/sign-up')
  }
  const goResumeReview = () => {
    track('cta_click', { location: 'landing_resume_review' })
    navigate(session ? '/resume-review' : '/sign-up')
  }

  const COMPANIES = [
    { name: 'Nestack Technologies', logo: '/logos/nestack.webp' },
    { name: 'Google', logo: '/logos/google.svg', color: '#4285F4' },
    { name: 'Amazon', logo: '/logos/amazon.webp', wordmark: true, logoW: 114 },
    { name: 'Salesforce', logo: '/logos/salesforce.webp', wordmark: true, logoW: 56 },
    { name: 'Wipro', logo: '/logos/wipro.svg', color: '#341C53' },
    { name: 'Stripe', logo: '/logos/stripe.svg', color: '#635BFF' },
    { name: 'Turing', logo: '/logos/turing.webp', wordmark: true, dark: true, logoW: 200 },
    { name: 'micro1', logo: '/logos/micro1.webp', wordmark: true, dark: true, logoW: 178 },
    { name: 'Growth School', logo: '/logos/growthschool.webp', wordmark: true, logoW: 92 },
    { name: 'Moodle', logo: '/logos/moodle.svg', color: '#F98012' },
    { name: 'Tross', logo: '/logos/tross.webp', wordmark: true, logoW: 150 },
  ]

  const NAV_ITEMS = [
    { label: 'How it works', id: 'how-it-works' },
    { label: 'Benefits', id: 'benefits' },
    { label: 'Pricing', id: 'pricing' },
    { label: 'FAQ', id: 'faq' },
    { label: 'For recruiters', id: 'recruiters' },
  ]

  const FAQS = [
    {
      q: 'What do I get for free? Do I need a card?',
      a: 'Your free account gives you a matched job feed and lets you save and track up to 30 applications a month. You submit the applications yourself. No card is required to create your account.',
    },
    {
      q: 'How much does it cost?',
      a: 'There is a free plan where you apply yourself. For 30 days in India: Basic ₹399, Pro ₹1,999, Max Pro ₹2,999. In every other supported country you pay 30, 50 and 75 in your own currency, for example $30, $50 and $75 in the US or £30, £50 and £75 in the UK. A 7 day plan is available once per account (₹99 / ₹500 / ₹999 in India, 10 / 20 / 25 elsewhere).',
    },
    {
      q: 'Is this a bot? Do you need my passwords?',
      a: "No bots and no bulk apply tools. On Pro and Max Pro, ApplyMate's team applies for you through official company career portals, and every application is checked against your skills, industry and experience first. We never ask for your job portal or email passwords. You share only your profile and resume.",
    },
    {
      q: 'How many applications per day, and are they tailored?',
      a: 'Our target is 8 to 10 applications a day once your profile is active. It is a target, not a guarantee. The real number depends on how many suitable, open jobs match your profile. Every application is tailored to the job description, with a cover letter written for that company.',
    },
    {
      q: 'Will you guarantee an interview or a job?',
      a: 'We cannot guarantee interviews or offers. Employers make hiring decisions. Our service finds relevant opportunities and, on Pro and Max Pro, handles applications for you.',
    },
    {
      q: 'Can I cancel or get a refund?',
      a: 'Yes. There is no auto renewal and no lock in. Plans are one time payments. Want out early? We refund unused days, minus a processing fee of 2.5% of the original INR payment or 4% of the original international payment. Full terms are on our refund policy page.',
    },
    {
      q: 'Do you offer a mock interview or resume review?',
      a: 'Yes. Both are one time purchases with no subscription needed. Mock Interview is a one hour video interview over Google Meet with our team, plus feedback. Resume Review is a live 1:1 session where we go through your resume together. For both, you pick your own slot and receive the Meet link on WhatsApp.',
    },
  ]

  const IN = getCountry('IN')!
  const PLANS: { name: string; price: string; per: string; tag?: string; points: string[]; cta: string; highlight?: boolean }[] = [
    {
      name: 'Free',
      price: formatMoney(0, IN),
      per: 'always free',
      points: ['Daily matched job feed', 'You apply yourself', 'Up to 30 applications a month'],
      cta: 'Start free',
    },
    ...(
      [
        ['Basic', 'basic', ['Daily matched job feed', 'You apply yourself', 'Save and track jobs']],
        ['Pro', 'pro', ['Our team applies for you', 'Tailored cover letter per job', 'Live application tracker']],
        ['Max Pro', 'maxpro', ['Everything in Pro', 'Interview support']],
      ] as [string, PaidPlanId, string[]][]
    ).map(([name, id, points]) => ({
      name,
      price: formatMoney(planPrice(IN, id).price, IN),
      per: 'for 30 days',
      points,
      tag: id === 'basic' ? undefined : 'We apply for you',
      cta: 'Get started',
      highlight: id === 'pro',
    })),
  ]

  return (
    <div
      className="landing-root min-h-screen"
      data-theme={theme}
      style={{
        background: 'var(--lp-bg)',
        color: 'var(--lp-text)',
        transition: 'background-color 300ms var(--lp-ease), color 300ms var(--lp-ease)',
      }}
    >
      {/* Skip to content link (B10) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[300] button-sm rounded-lg px-3 py-2"
        style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
      >
        Skip to content
      </a>

      {/* Floating compact navigation (B7) */}
      <header className="fixed top-4 left-0 right-0 z-[200] px-4 pointer-events-none">
        <nav
          aria-label="Primary"
          className="pointer-events-auto max-w-4xl mx-auto rounded-2xl px-4 py-2 flex items-center justify-between gap-4 border backdrop-blur-md"
          style={{
            background: 'var(--lp-nav-bg)',
            borderColor: 'var(--lp-border)',
          }}
        >
          <a href="/" className="flex items-center gap-2 no-underline shrink-0" style={{ color: 'var(--lp-text)' }}>
            <span className="w-8 h-8 rounded-lg flex items-center justify-center border" style={{ background: 'var(--lp-surface-alt)', borderColor: 'var(--lp-border)' }}>
              <img src="/logo-mark-96.webp" alt="ApplyMate" width={20} height={20} decoding="async" className="w-5 h-5 object-contain" />
            </span>
            <span className="title-4 font-semibold">ApplyMate</span>
          </a>

          <div className="hidden md:flex items-center gap-6">
            {NAV_ITEMS.map(item => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToId(item.id)}
                aria-current={activeNav === item.id ? 'page' : undefined}
                className="title-4 bg-transparent border-0 cursor-pointer py-1 transition-opacity duration-300"
                style={{
                  color: activeNav === item.id ? 'var(--lp-text)' : 'var(--lp-text-muted)',
                  opacity: activeNav === item.id ? 1 : 0.8,
                }}
              >
                {item.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
              className="lp-btn p-2 rounded-lg border bg-transparent cursor-pointer"
              style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text)' }}
            >
              {theme === 'light' ? <IconMoon /> : <IconSun />}
            </button>

            <button
              type="button"
              onClick={() => navigate('/sign-in')}
              className="hidden sm:inline-flex lp-btn button-sm bg-transparent border-0 cursor-pointer px-3 py-2"
              style={{ color: 'var(--lp-text-muted)' }}
            >
              Sign in
            </button>

            <button
              type="button"
              onClick={goSignUp}
              className="lp-btn button-sm rounded-lg border-0 cursor-pointer px-3 py-2"
              style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
            >
              Get started
            </button>

            {/* Animated menu toggle (B7) */}
            <button
              type="button"
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen(o => !o)}
              className="md:hidden lp-btn w-9 h-9 rounded-lg border flex flex-col items-center justify-center gap-1.5 bg-transparent cursor-pointer"
              style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text)' }}
            >
              <span
                className="block w-4 h-0.5 rounded-full"
                style={{
                  background: 'currentColor',
                  transform: menuOpen ? 'translateY(4px) rotate(45deg)' : 'translateY(0) rotate(0)',
                  transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
              <span
                className="block w-4 h-0.5 rounded-full"
                style={{
                  background: 'currentColor',
                  transform: menuOpen ? 'translateY(-4px) rotate(-45deg)' : 'translateY(0) rotate(0)',
                  transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
                }}
              />
            </button>
          </div>
        </nav>
      </header>

      {/* Full height mobile menu panel (B7: staggered 60ms link entrance, max 400ms) */}
      <div
        aria-hidden={!menuOpen}
        className={`fixed inset-0 z-[190] md:hidden backdrop-blur-xl flex flex-col justify-center px-6 ${menuOpen ? 'pointer-events-auto' : 'pointer-events-none'}`}
        style={{
          background: theme === 'dark' ? 'rgba(0, 0, 0, 0.94)' : 'rgba(255, 255, 255, 0.94)',
          opacity: menuOpen ? 1 : 0,
          transition: 'opacity 300ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div className="flex flex-col gap-6">
          {NAV_ITEMS.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => scrollToId(item.id)}
              className="heading-4 text-left bg-transparent border-0 cursor-pointer"
              style={{
                color: 'var(--lp-text)',
                opacity: menuOpen ? 1 : 0,
                transform: menuOpen ? 'translateY(0)' : 'translateY(24px)',
                transition: `opacity 500ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.min(idx * 60, 400)}ms, transform 500ms cubic-bezier(0.22, 1, 0.36, 1) ${Math.min(idx * 60, 400)}ms`,
              }}
            >
              {item.label}
            </button>
          ))}
          <button
            type="button"
            onClick={() => { setMenuOpen(false); navigate('/sign-in') }}
            className="title-1 text-left bg-transparent border-0 cursor-pointer pt-4"
            style={{ color: 'var(--lp-text-muted)' }}
          >
            Sign in
          </button>
        </div>
      </div>

      <main id="main-content" className="pt-24">
        {/* 1. HERO (A2 + B5: max 680px, gradient text, ONE primary CTA above fold, proof signal, hero visual) */}
        <section className="px-6 pt-12 pb-20 max-w-5xl mx-auto text-center">
          <p className="caption-3 uppercase tracking-widest mb-4" style={{ color: 'var(--lp-text-muted)' }}>
            Job application delegation for 13 countries
          </p>

          <h1 className="heading-1 hero-text-gradient max-w-[680px] mx-auto mb-6">
            Spend less time applying.<br />
            We apply for you, daily.
          </h1>

          <p className="body-3 max-w-[680px] mx-auto mb-8" style={{ color: 'var(--lp-text-muted)' }}>
            Create a free account to find matched jobs and track applications yourself.
            Choose Pro or Max Pro when you want our team to apply for you through official company career portals.
          </p>

          {/* Single Primary CTA above the fold */}
          <div className="flex flex-col items-center gap-3">
            <button
              type="button"
              onClick={goSignUp}
              className="lp-btn button-md rounded-lg border-0 cursor-pointer px-3 py-2 inline-flex items-center gap-2"
              style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
            >
              Get started for free
              <IconArrowRight />
            </button>

            <p className="body-4 mt-2" style={{ color: 'var(--lp-text)' }}>
              150+ interview calls for members · 1 member hired at Nestack Technologies
            </p>

            <div className="flex flex-wrap items-center justify-center gap-4 mt-1">
              {['Free to start', 'No card required', 'Official career portals only', 'Cancel anytime'].map(item => (
                <span key={item} className="caption-2 inline-flex items-center gap-1.5" style={{ color: 'var(--lp-text-muted)' }}>
                  <IconCheck className="text-emerald-500" />
                  {item}
                </span>
              ))}
            </div>
          </div>

          {/* Hero visual: Product Application Tracker preview */}
          <div
            className="mt-12 max-w-3xl mx-auto rounded-2xl border p-3 text-left"
            style={{ background: 'var(--lp-surface-alt)', borderColor: 'var(--lp-border)' }}
          >
            <div
              className="rounded-xl border p-4"
              style={{ background: 'var(--lp-surface-elevated)', borderColor: 'var(--lp-border)' }}
            >
              <div className="flex items-center justify-between gap-4 pb-3 border-b" style={{ borderColor: 'var(--lp-border)' }}>
                <div>
                  <p className="title-4" style={{ color: 'var(--lp-text)' }}>Daily application log</p>
                  <p className="caption-5" style={{ color: 'var(--lp-text-muted)' }}>Submitted on official company portals with tailored cover letters</p>
                </div>
                <span className="caption-3 rounded-lg px-2 py-1" style={{ background: 'var(--lp-surface-alt)', color: 'var(--lp-text)' }}>
                  Target: 8 to 10 / day
                </span>
              </div>
              <div className="divide-y" style={{ borderColor: 'var(--lp-border)' }}>
                {[
                  { role: 'Software Engineer', company: 'Official career portal', match: 'Skills and role matched', status: 'Applied' },
                  { role: 'Product Analyst', company: 'Official career portal', match: 'Tailored cover letter sent', status: 'Applied' },
                  { role: 'Frontend Developer', company: 'Official career portal', match: 'Reviewed against JD', status: 'Interview call' },
                ].map(row => (
                  <div key={row.role} className="py-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="body-4" style={{ color: 'var(--lp-text)' }}>{row.role}</p>
                      <p className="caption-5" style={{ color: 'var(--lp-text-muted)' }}>{row.company} · {row.match}</p>
                    </div>
                    <span className="caption-3 rounded-md px-2 py-1 border" style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text)' }}>
                      {row.status}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* COMPANIES STRIP */}
        <section className="py-12 overflow-hidden border-y" style={{ borderColor: 'var(--lp-border)' }}>
          <h2 className="caption-3 uppercase tracking-widest text-center mb-6 px-6" style={{ color: 'var(--lp-text-muted)' }}>
            Companies our users interviewed at
          </h2>
          <div className="w-full overflow-hidden">
            <div className="inbox-marquee-track flex w-max gap-3 py-1" role="list" aria-label="Companies our users interviewed at">
              {[...COMPANIES, ...COMPANIES].map((c, i) => (
                <div
                  key={c.name + i}
                  role="listitem"
                  aria-hidden={i >= COMPANIES.length}
                  tabIndex={0}
                  onClick={e => e.currentTarget.classList.toggle('lp-color-active')}
                  className="lp-color-reveal flex items-center justify-center gap-3 shrink-0 h-16 px-6 rounded-2xl border cursor-pointer"
                  style={{
                    background: c.dark ? '#181818' : 'var(--lp-surface-alt)',
                    borderColor: c.dark ? '#272727' : 'var(--lp-border)',
                  }}
                >
                  {c.wordmark ? (
                    <CompanyImg name={c.name} src={c.logo} wordmark width={Math.round((c.logoW ?? 180) * 0.7)} dark={c.dark} />
                  ) : c.logo ? (
                    <>
                      <CompanyImg name={c.name} src={c.logo} width={32} />
                      <span className="title-4 whitespace-nowrap" style={{ color: 'var(--lp-text-muted)' }}>{c.name}</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" className="w-8 h-8 rounded-full text-white body-4 flex items-center justify-center shrink-0" style={{ background: c.color }}>
                        {c.name[0]}
                      </span>
                      <span className="title-4 whitespace-nowrap" style={{ color: 'var(--lp-text-muted)' }}>{c.name}</span>
                    </>
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* MANDATORY TAGLINE REVEAL SECTION (B11) */}
        <TaglineRevealSection />

        {/* 2. PROBLEM TO SOLUTION & BENEFITS (A2) */}
        <RevealSection id="benefits" className="px-6 py-24 max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-12">
            <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>
              Why delegation works
            </p>
            <h2 className="heading-2 mb-4" style={{ color: 'var(--lp-text)' }}>
              Every application checked, tailored, and logged.
            </h2>
            <p className="body-3" style={{ color: 'var(--lp-text-muted)' }}>
              Automated bots blast generic resumes to irrelevant listings. ApplyMate pairs human review with your profile so you only apply where your skills match.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              {
                icon: <IconBriefcase />,
                title: 'Official company career portals only',
                desc: 'We apply directly on company career pages instead of low signal job board Easy Apply buttons.',
              },
              {
                icon: <IconFileText />,
                title: 'Tailored cover letter for every role',
                desc: 'Each application includes a cover letter written for that specific job description and company.',
              },
              {
                icon: <IconShieldCheck />,
                title: 'Zero bots and zero shared passwords',
                desc: 'We never ask for your job portal or email passwords. You share only your profile and resume.',
              },
              {
                icon: <IconChartLine />,
                title: 'Live application tracker on your dashboard',
                desc: 'See every company, role, matched skill, and submission date in one place, with WhatsApp updates.',
              },
            ].map(item => (
              <div
                key={item.title}
                className="rounded-2xl border p-6"
                style={{ background: 'var(--lp-surface-alt)', borderColor: 'var(--lp-border)' }}
              >
                <div
                  className="w-10 h-10 rounded-lg border flex items-center justify-center mb-4"
                  style={{ background: 'var(--lp-surface-elevated)', borderColor: 'var(--lp-border)', color: 'var(--lp-text)' }}
                >
                  {item.icon}
                </div>
                <h3 className="title-2 mb-2" style={{ color: 'var(--lp-text)' }}>{item.title}</h3>
                <p className="body-6" style={{ color: 'var(--lp-text-muted)' }}>{item.desc}</p>
              </div>
            ))}
          </div>
        </RevealSection>

        {/* 3. HOW IT WORKS (A2: 3 steps) */}
        <RevealSection id="how-it-works" className="px-6 py-24" style={{ background: 'var(--lp-surface-alt)' }}>
          <div className="max-w-5xl mx-auto">
            <div className="max-w-[680px] mb-12">
              <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>
                How it works
              </p>
              <h2 className="heading-2 mb-4" style={{ color: 'var(--lp-text)' }}>
                Set up in 4 minutes. We handle the daily work.
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                { step: '01', title: 'Fill your profile', time: '4 min', desc: 'Add your skills, resume, preferred roles, and location once.' },
                { step: '02', title: 'Pick a plan', time: '2 min', desc: 'Start free to apply yourself, or choose Pro or Max Pro for daily delegation.' },
                { step: '03', title: 'We apply daily', time: 'Ongoing', desc: 'Our team matches open roles and applies with tailored cover letters. You track every update.' },
              ].map(s => (
                <div
                  key={s.step}
                  className="rounded-2xl border p-6 flex flex-col justify-between"
                  style={{ background: 'var(--lp-surface-elevated)', borderColor: 'var(--lp-border)' }}
                >
                  <div>
                    <div className="flex items-center justify-between mb-6">
                      <span className="heading-5" style={{ color: 'var(--lp-text)' }}>{s.step}</span>
                      <span className="caption-3 rounded-lg px-2 py-1 border" style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text-muted)' }}>
                        {s.time}
                      </span>
                    </div>
                    <h3 className="title-1 mb-2" style={{ color: 'var(--lp-text)' }}>{s.title}</h3>
                    <p className="body-6" style={{ color: 'var(--lp-text-muted)' }}>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        {/* 4. SOCIAL PROOF: LIVE CALLBACK STATS + INBOX SCREENSHOTS */}
        <Suspense fallback={<div className="min-h-[320px]" />}><CallbackHighlights /></Suspense>

        <RevealSection id="inbox-proof" className="py-24 overflow-hidden" style={{ background: '#181818', color: '#ffffff' }}>
          <div className="max-w-[680px] mx-auto px-6 pb-12 text-center">
            <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: '#a3a3a3' }}>
              Straight from members' inboxes
            </p>
            <h2 className="heading-2 mb-4 text-white">150+ interview calls</h2>
            <p className="body-3" style={{ color: '#a3a3a3' }}>
              Screening call invites, interview confirmations, and recruiter replies straight from member inboxes.
            </p>
          </div>

          <div className="w-full overflow-hidden">
            <div className="inbox-marquee-track flex gap-4 w-max">
              {[...INBOX_PROOFS, ...INBOX_PROOFS].map((src, i) => (
                <div
                  key={i}
                  className="shrink-0 w-[260px] rounded-2xl overflow-hidden border"
                  style={{ borderColor: '#272727', background: '#1F1F1F' }}
                >
                  <img
                    src={src}
                    width={260}
                    height={400}
                    loading="lazy"
                    decoding="async"
                    alt={i < INBOX_PROOFS.length ? 'Recruiter reply to an ApplyMate job application' : ''}
                    aria-hidden={i >= INBOX_PROOFS.length ? true : undefined}
                    className="block w-full h-[400px] object-cover object-top"
                  />
                </div>
              ))}
            </div>
          </div>
        </RevealSection>

        <Suspense fallback={<div className="min-h-[320px]" />}><Testimonials /></Suspense>

        {/* COMPARISON TABLE */}
        <RevealSection className="px-6 py-24 max-w-5xl mx-auto">
          <div className="max-w-[680px] mb-8">
            <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>Compare</p>
            <h2 className="heading-2 mb-2" style={{ color: 'var(--lp-text)' }}>Why ApplyMate?</h2>
            <p className="caption-2" style={{ color: 'var(--lp-text-muted)' }}>Compare done for you delegation against applying alone or paying agency commissions.</p>
          </div>

          <div className="overflow-x-auto rounded-2xl border" style={{ borderColor: 'var(--lp-border)' }}>
            <table className="w-full min-w-[680px] text-left border-collapse">
              <thead>
                <tr className="border-b" style={{ borderColor: 'var(--lp-border)', background: 'var(--lp-surface-alt)' }}>
                  <th className="p-4 title-4" style={{ color: 'var(--lp-text-muted)' }}>Factor</th>
                  <th className="p-4 title-4" style={{ color: 'var(--lp-text)' }}>ApplyMate</th>
                  <th className="p-4 title-4" style={{ color: 'var(--lp-text-muted)' }}>Applying solo</th>
                  <th className="p-4 title-4" style={{ color: 'var(--lp-text-muted)' }}>Staffing agencies</th>
                </tr>
              </thead>
              <tbody className="divide-y" style={{ borderColor: 'var(--lp-border)' }}>
                {[
                  { label: 'Your salary', us: 'Keep 100% of your salary', t1: 'Keep 100% (costs your time)', t2: '20% to 30% salary commission' },
                  { label: 'Job selection', us: 'Matched to your skills daily', t1: 'Manual scrolling', t2: 'Slow manual selection' },
                  { label: 'Cover letters', us: 'Tailored to each job description', t1: 'Generic or skipped', t2: 'Generic resume blasts' },
                  { label: 'Volume', us: 'Target: 8 to 10 tailored applications/day', t1: '3 to 5/day before burnout', t2: 'Limited volume' },
                  { label: 'Where we apply', us: 'Official company career portals', t1: 'Job boards and Easy Apply', t2: 'Job boards and Easy Apply' },
                  { label: 'Cost', us: 'Free to start, cancel anytime', t1: 'Free, high time cost', t2: 'High upfront fees ($1,200+)' },
                ].map(row => (
                  <tr key={row.label} style={{ background: 'var(--lp-bg)' }}>
                    <td className="p-4 body-4" style={{ color: 'var(--lp-text)' }}>{row.label}</td>
                    <td className="p-4 body-5" style={{ color: 'var(--lp-text)' }}>
                      <span className="inline-flex items-start gap-2"><IconCheck className="text-emerald-500 shrink-0 mt-0.5" />{row.us}</span>
                    </td>
                    <td className="p-4 body-6" style={{ color: 'var(--lp-text-muted)' }}>
                      <span className="inline-flex items-start gap-2"><IconX className="text-red-500 shrink-0 mt-0.5" />{row.t1}</span>
                    </td>
                    <td className="p-4 body-6" style={{ color: 'var(--lp-text-muted)' }}>
                      <span className="inline-flex items-start gap-2"><IconX className="text-red-500 shrink-0 mt-0.5" />{row.t2}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </RevealSection>

        {/* PRICING + ADD-ONS */}
        <RevealSection id="pricing" className="px-6 py-24" style={{ background: 'var(--lp-surface-alt)' }}>
          <div className="max-w-5xl mx-auto">
            <div className="max-w-[680px] mx-auto text-center mb-12">
              <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>Pricing</p>
              <h2 className="heading-2 mb-4" style={{ color: 'var(--lp-text)' }}>Simple pricing. No auto renewal.</h2>
              <p className="body-3" style={{ color: 'var(--lp-text-muted)' }}>
                Start free and apply yourself, or let our team apply for you.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {PLANS.map(c => (
                <div
                  key={c.name}
                  className="rounded-2xl border p-6 flex flex-col"
                  style={{
                    background: 'var(--lp-surface-elevated)',
                    borderColor: c.highlight ? 'var(--lp-text)' : 'var(--lp-border)',
                    borderWidth: c.highlight ? 2 : 1,
                  }}
                >
                  <div className="min-h-[24px] mb-2">
                    {c.tag && (
                      <span className="caption-3 rounded-lg px-2 py-1 border" style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text)' }}>
                        {c.tag}
                      </span>
                    )}
                  </div>
                  <p className="title-3 mb-1" style={{ color: 'var(--lp-text)' }}>{c.name}</p>
                  <p className="mb-4">
                    <span className="heading-3" style={{ color: 'var(--lp-text)' }}>{c.price}</span>
                    <span className="caption-2 ml-1" style={{ color: 'var(--lp-text-muted)' }}>{c.per}</span>
                  </p>
                  <ul className="list-none p-0 m-0 mb-6 flex-1 space-y-2">
                    {c.points.map(pt => (
                      <li key={pt} className="body-6 flex items-start gap-2" style={{ color: 'var(--lp-text-muted)' }}>
                        <IconCheck className="text-emerald-500 shrink-0 mt-0.5" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                  <button
                    type="button"
                    onClick={goSignUp}
                    className="lp-btn button-md rounded-lg px-3 py-2 cursor-pointer border"
                    style={{
                      background: c.highlight ? 'var(--lp-accent-bg)' : 'transparent',
                      color: c.highlight ? 'var(--lp-accent-text)' : 'var(--lp-text)',
                      borderColor: c.highlight ? 'var(--lp-accent-bg)' : 'var(--lp-border)',
                    }}
                  >
                    {c.cta}
                  </button>
                </div>
              ))}
            </div>


            {/* One-time add-ons */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-12">
              <div id="mock-interview" className="rounded-2xl border p-6 flex flex-col justify-between" style={{ background: 'var(--lp-surface-elevated)', borderColor: 'var(--lp-border)' }}>
                <div>
                  <span className="caption-3 rounded-lg px-2 py-1 border inline-block mb-3" style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text-muted)' }}>
                    No subscription needed
                  </span>
                  <h3 className="heading-5 mb-2" style={{ color: 'var(--lp-text)' }}>Live Mock Interview</h3>
                  <p className="body-6 mb-4" style={{ color: 'var(--lp-text-muted)' }}>
                    A one hour video interview over Google Meet with our team for your target role, plus actionable feedback afterward.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 pt-4 border-t" style={{ borderColor: 'var(--lp-border)' }}>
                  <span className="caption-2" style={{ color: 'var(--lp-text-muted)' }}>₹99</span>
                  <button
                    type="button"
                    onClick={goMockInterview}
                    className="lp-btn button-sm rounded-lg border-0 cursor-pointer px-3 py-2"
                    style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
                  >
                    Book Mock Interview
                  </button>
                </div>
              </div>

              <div id="resume-review" className="rounded-2xl border p-6 flex flex-col justify-between" style={{ background: 'var(--lp-surface-elevated)', borderColor: 'var(--lp-border)' }}>
                <div>
                  <span className="caption-3 rounded-lg px-2 py-1 border inline-block mb-3" style={{ borderColor: 'var(--lp-border)', color: 'var(--lp-text-muted)' }}>
                    No subscription needed
                  </span>
                  <h3 className="heading-5 mb-2" style={{ color: 'var(--lp-text)' }}>Live 1:1 Resume Review</h3>
                  <p className="body-6 mb-4" style={{ color: 'var(--lp-text-muted)' }}>
                    Pick a slot on the calendar and join a live 1:1 session where we review your resume structure, wording, and impact together.
                  </p>
                </div>
                <div className="flex items-center justify-between gap-4 pt-4 border-t" style={{ borderColor: 'var(--lp-border)' }}>
                  <span className="caption-2" style={{ color: 'var(--lp-text-muted)' }}>₹99</span>
                  <button
                    type="button"
                    onClick={goResumeReview}
                    className="lp-btn button-sm rounded-lg border-0 cursor-pointer px-3 py-2"
                    style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
                  >
                    Book Resume Review
                  </button>
                </div>
              </div>
            </div>
          </div>
        </RevealSection>

        {/* 5. FAQ (A2 + A7 AEO) */}
        <RevealSection id="faq" className="px-6 py-24 max-w-3xl mx-auto">
          <script
            type="application/ld+json"
            dangerouslySetInnerHTML={{
              __html: JSON.stringify({
                '@context': 'https://schema.org',
                '@type': 'FAQPage',
                mainEntity: FAQS.map(faq => ({
                  '@type': 'Question',
                  name: faq.q,
                  acceptedAnswer: { '@type': 'Answer', text: faq.a },
                })),
              }),
            }}
          />
          <p className="caption-3 uppercase tracking-widest text-center mb-3" style={{ color: 'var(--lp-text-muted)' }}>FAQ</p>
          <h2 className="heading-2 text-center mb-12" style={{ color: 'var(--lp-text)' }}>Common questions</h2>

          <div className="divide-y border-y" style={{ borderColor: 'var(--lp-border)' }}>
            {FAQS.map((faq, i) => (
              <div key={faq.q}>
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === i ? null : i)}
                  aria-expanded={openFaq === i}
                  aria-controls={`faq-answer-${i}`}
                  className="w-full bg-transparent border-0 py-5 flex items-center justify-between gap-4 text-left cursor-pointer"
                >
                  <span className="title-3" style={{ color: 'var(--lp-text)' }}>{faq.q}</span>
                  <span
                    className="title-1 shrink-0"
                    style={{
                      color: 'var(--lp-text-muted)',
                      transform: openFaq === i ? 'rotate(45deg)' : 'rotate(0deg)',
                      transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1)',
                    }}
                  >
                    +
                  </span>
                </button>
                <div
                  id={`faq-answer-${i}`}
                  aria-hidden={openFaq !== i}
                  style={{
                    display: 'grid',
                    gridTemplateRows: openFaq === i ? '1fr' : '0fr',
                    transition: 'grid-template-rows 300ms cubic-bezier(0.22, 1, 0.36, 1)',
                  }}
                >
                  <div className="overflow-hidden">
                    <p className="body-6 pb-5" style={{ color: 'var(--lp-text-muted)' }}>{faq.a}</p>
                  </div>
                </div>
              </div>
            ))}
          </div>

        </RevealSection>

        {/* 6. FINAL CTA + RISK REVERSAL (A2: identical to top CTA) */}
        <RevealSection className="px-6 py-24 text-center" style={{ background: '#181818', color: '#ffffff' }}>
          <div className="max-w-[680px] mx-auto">
            <p className="caption-3 uppercase tracking-widest mb-4" style={{ color: '#a3a3a3' }}>Get started</p>
            <h2 className="heading-2 text-white mb-4">
              Every day you wait is a day someone else takes the interview.
            </h2>
            <p className="body-3 mb-8" style={{ color: '#a3a3a3' }}>
              Free to start. Prorated refunds on paid plans. No auto renewal, cancel anytime.
            </p>
            <button
              type="button"
              onClick={goSignUp}
              className="lp-btn button-md rounded-lg border-0 cursor-pointer px-3 py-2 inline-flex items-center gap-2 bg-white text-black"
            >
              Get started for free
              <IconArrowRight />
            </button>
          </div>
        </RevealSection>

        {/* FOR RECRUITERS */}
        <RevealSection id="recruiters" className="px-6 py-20 max-w-4xl mx-auto">
          <div className="rounded-2xl border p-8 text-center" style={{ background: 'var(--lp-surface-alt)', borderColor: 'var(--lp-border)' }}>
            <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>For recruiters</p>
            <h2 className="heading-4 mb-3" style={{ color: 'var(--lp-text)' }}>Hiring? Meet candidates ready to interview.</h2>
            <p className="body-3 max-w-xl mx-auto mb-6" style={{ color: 'var(--lp-text-muted)' }}>
              Browse candidate profiles, post jobs for review, and connect with job seekers across 13 countries.
            </p>
            <button
              type="button"
              onClick={goSignUp}
              className="lp-btn button-md rounded-lg border-0 cursor-pointer px-3 py-2"
              style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
            >
              Join as a recruiter
            </button>
          </div>
        </RevealSection>
      </main>

      {/* FOOTER (Outskill-style: bordered card, brand + nav columns, newsletter row) */}
      <footer className="px-6 pt-16 pb-28" style={{ background: '#000000', color: '#ffffff' }}>
        <div className="max-w-5xl mx-auto rounded-2xl border overflow-hidden" style={{ borderColor: '#272727' }}>

          <div className="flex flex-col lg:flex-row">
            {/* Brand column */}
            <div
              className="lg:w-72 shrink-0 p-8 flex flex-col justify-between gap-10 border-b lg:border-b-0 lg:border-r"
              style={{ borderColor: '#272727' }}
            >
              <div>
                <div className="flex items-center gap-2 mb-4">
                  <img src="/logo-mark-96.webp" alt="ApplyMate" width={24} height={24} loading="lazy" decoding="async" className="w-6 h-6 object-contain" />
                  <span className="title-4">ApplyMate</span>
                </div>
                <p className="caption-5" style={{ color: '#a3a3a3' }}>
                  © 2026 ApplyMate. All rights reserved.
                </p>
                <p className="caption-5 mt-3" style={{ color: '#757575' }}>
                  Need help? Write to <a href="mailto:support@applymate.in" className="hover:underline" style={{ color: '#ffffff' }}>support@applymate.in</a>
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-4">
                  <a href="https://www.instagram.com/applymate.in" target="_blank" rel="noopener noreferrer" aria-label="Instagram" className="hover:opacity-80 opacity-100 transition-opacity">
                    <svg width="18" height="18" viewBox="0 0 24 24">
                      <defs>
                        <linearGradient id="igGradFooter" x1="0%" y1="100%" x2="100%" y2="0%">
                          <stop offset="0%" stopColor="#FFDC80"/>
                          <stop offset="25%" stopColor="#FCAF45"/>
                          <stop offset="50%" stopColor="#E1306C"/>
                          <stop offset="75%" stopColor="#C13584"/>
                          <stop offset="100%" stopColor="#5851DB"/>
                        </linearGradient>
                      </defs>
                      <rect x="2" y="2" width="20" height="20" rx="5" fill="none" stroke="url(#igGradFooter)" strokeWidth="2"/>
                      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" fill="none" stroke="url(#igGradFooter)" strokeWidth="2"/>
                      <circle cx="17.5" cy="6.5" r="1.2" fill="#E1306C"/>
                    </svg>
                  </a>
                  <a href="https://x.com/rsk9588" target="_blank" rel="noopener noreferrer" aria-label="X (Twitter)" style={{ color: '#ffffff' }} className="hover:opacity-80 opacity-100 transition-opacity">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>
                  </a>
                  <a href="https://whatsapp.com/channel/0029VbA37aS0AgWJ2nQNYT2D" target="_blank" rel="noopener noreferrer" aria-label="WhatsApp" style={{ color: '#25D366' }} className="hover:opacity-80 opacity-100 transition-opacity">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.297-.497.1-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/></svg>
                  </a>
                  <a href="https://www.linkedin.com/company/applym-ate/" target="_blank" rel="noopener noreferrer" aria-label="LinkedIn" style={{ color: '#0A66C2' }} className="hover:opacity-80 opacity-100 transition-opacity">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.124 2.062 2.062 0 0 1 0 4.124zM7.114 20.452H3.558V9h3.556v11.452z"/></svg>
                  </a>
                </div>

                {/* Country / currency display. Cosmetic only, matches the IN pricing shown above; wiring it to switch prices site-wide is a separate change. */}
                <select
                  aria-label="Currency"
                  defaultValue="IN"
                  className="rounded-lg border px-2 py-1.5 caption-5 bg-transparent cursor-pointer"
                  style={{ borderColor: '#272727', color: '#ffffff' }}
                >
                  {COUNTRIES.map(c => (
                    <option key={c.code} value={c.code} style={{ color: '#000000' }}>{c.currency}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Nav columns */}
            <div className="flex-1 grid grid-cols-2 sm:grid-cols-4 gap-8 p-8">
              {[
                { title: 'Plans', links: [['Free', '/sign-up'], ['Basic', '/pricing.html'], ['Pro', '/pricing.html'], ['Max Pro', '/pricing.html']] },
                { title: 'Product', links: [['How it works', '/how-it-works.html'], ['Compare', '/compare-ways-to-apply.html'], ['Resume review', '/resume-review.html'], ['Mock interview', '/mock-interview']] },
                { title: 'Company', links: [['About', '/about'], ['Contact', '/contact'], ['For recruiters', '/#recruiters'], ['Newsletter', 'https://www.linkedin.com/build-relation/newsletter-follow?entityUrn=7541761876850966528']] },
                { title: 'Legal', links: [['Terms', '/terms'], ['Privacy', '/privacy'], ['Refund policy', '/refund-policy'], ['Status', '/status']] },
              ].map(col => (
                <div key={col.title}>
                  <p className="mb-3" style={{ color: '#ffffff', fontSize: '0.75rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                    {col.title}
                  </p>
                  <div className="flex flex-col gap-2">
                    {col.links.map(([label, href]) => (
                      <a
                        key={label}
                        href={href}
                        target={href.startsWith('http') ? '_blank' : undefined}
                        rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
                        className="body-6 no-underline hover:underline"
                        style={{ color: '#9ca3af' }}
                      >
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Newsletter row */}
          <div className="border-t p-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5" style={{ borderColor: '#272727' }}>
            <div>
              <p className="title-4 mb-1" style={{ color: '#ffffff' }}>Join our newsletter</p>
              <p className="body-6" style={{ color: '#a3a3a3' }}>Job search tips and new features, straight to your inbox.</p>
            </div>
            <FooterNewsletter />
          </div>
        </div>
      </footer>

      {/* Sticky bottom bar (Outskill-style price-anchor CTA) */}
      <StickyCtaBar onCta={goSignUp} />

      <style>{`
        @keyframes inboxMarquee {
          from { transform: translateX(0); }
          to { transform: translateX(-50%); }
        }
        .inbox-marquee-track { animation: inboxMarquee 38s linear infinite; }
        .inbox-marquee-track:hover { animation-play-state: paused; }
        @media (prefers-reduced-motion: reduce) {
          .inbox-marquee-track { animation: none; }
        }
        /* Grayscale to color reveal on hover or tap, like the Outskill logo strip */
        .lp-color-reveal img, .lp-color-reveal svg {
          filter: grayscale(1);
          transition: filter 400ms var(--lp-ease);
        }
        .lp-color-reveal:hover img, .lp-color-reveal:hover svg,
        .lp-color-reveal:focus-visible img, .lp-color-reveal:focus-visible svg,
        .lp-color-reveal.lp-color-active img, .lp-color-reveal.lp-color-active svg {
          filter: grayscale(0);
        }
        @media (prefers-reduced-motion: reduce) {
          .lp-color-reveal img, .lp-color-reveal svg { transition: none; }
        }
      `}</style>
    </div>
  )
}
