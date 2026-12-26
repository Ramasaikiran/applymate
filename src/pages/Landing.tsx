import { track } from '../lib/analytics'
import { useEffect, useState, useRef, Suspense, lazy, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { recruiterHome } from '../lib/routing'
import { getCountry, COUNTRIES, planPrice, formatMoney, type PaidPlanId } from '../lib/pricing'
import { supabase } from '../lib/supabase'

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
  const [showSticky, setShowSticky] = useState(false)
  const [countryCode, setCountryCode] = useState<string>(() => {
    try {
      const saved = localStorage.getItem('applymate-country')
      if (saved && getCountry(saved)) return saved
    } catch { /* ignore */ }
    return 'IN'
  })
  const [newsletterEmail, setNewsletterEmail] = useState('')
  const [newsletterBusy, setNewsletterBusy] = useState(false)
  const [newsletterMsg, setNewsletterMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null)

  function handleCountryChange(code: string) {
    setCountryCode(code)
    try { localStorage.setItem('applymate-country', code) } catch { /* ignore */ }
  }

  async function handleNewsletterSubmit(e: React.FormEvent) {
    e.preventDefault()
    const email = newsletterEmail.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setNewsletterMsg({ type: 'err', text: 'Enter a valid email address.' })
      return
    }
    setNewsletterBusy(true)
    setNewsletterMsg(null)
    try {
      const { error } = await supabase
        .from('newsletter_subscribers')
        .insert({ email, source: 'landing_footer' })
      if (error) {
        if (error.code === '23505') {
          setNewsletterMsg({ type: 'ok', text: 'You are already subscribed.' })
        } else {
          setNewsletterMsg({ type: 'err', text: error.message || 'Could not subscribe. Try again later.' })
        }
      } else {
        setNewsletterMsg({ type: 'ok', text: 'Subscribed. We will keep you updated.' })
        setNewsletterEmail('')
      }
    } catch {
      setNewsletterMsg({ type: 'err', text: 'Could not subscribe. Try again later.' })
    } finally {
      setNewsletterBusy(false)
    }
  }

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

  /* Show sticky bottom bar after scrolling past hero */
  useEffect(() => {
    let rafId = 0
    const update = () => {
      rafId = 0
      setShowSticky(window.scrollY > 520)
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
  }, [])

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

  const selectedCountry = getCountry(countryCode) ?? getCountry('IN')!
  const isIndia = selectedCountry.code === 'IN'
  const addonPriceLabel = isIndia ? '₹99 + 3% fee' : '$10 + 5% fee'
  const PLANS: { name: string; price: string; per: string; tag?: string; points: string[]; cta: string; highlight?: boolean }[] = [
    {
      name: 'Free',
      price: formatMoney(0, selectedCountry),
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
      price: formatMoney(planPrice(selectedCountry, id).price, selectedCountry),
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
              50+ interview calls for members · 1 member hired at Nestack Technologies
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
          <h2 className="caption-3 uppercase tracking-widest text-center mb-2 px-6" style={{ color: 'var(--lp-text-muted)' }}>
            Companies our users interviewed at
          </h2>
          <p className="caption-2 text-center mb-6 px-6" style={{ color: 'var(--lp-text-muted)' }}>
            Nestack Technologies, Google, Amazon, Salesforce, Wipro, Stripe, Turing, micro1, Growth School and Moodle
          </p>
          <div className="w-full overflow-hidden">
            <div className="inbox-marquee-track flex w-max gap-3 py-1" role="list" aria-label="Companies our users interviewed at">
              {[...COMPANIES, ...COMPANIES].map((c, i) => (
                <div
                  key={c.name + i}
                  role="listitem"
                  aria-hidden={i >= COMPANIES.length}
                  className="flex items-center justify-center gap-3 shrink-0 h-16 px-6 rounded-2xl border"
                  style={{
                    background: c.dark ? '#0f0f0f' : '#ffffff',
                    borderColor: c.dark ? '#272727' : '#e5e5e5',
                  }}
                >
                  {c.wordmark ? (
                    <CompanyImg name={c.name} src={c.logo} wordmark width={Math.round((c.logoW ?? 180) * 0.7)} dark={c.dark} />
                  ) : c.logo ? (
                    <>
                      <CompanyImg name={c.name} src={c.logo} width={32} />
                      <span className="title-4 whitespace-nowrap" style={{ color: c.color ?? '#2b2b2b' }}>{c.name}</span>
                    </>
                  ) : (
                    <>
                      <span aria-hidden="true" className="w-8 h-8 rounded-full text-white body-4 flex items-center justify-center shrink-0" style={{ background: c.color }}>
                        {c.name[0]}
                      </span>
                      <span className="title-4 whitespace-nowrap" style={{ color: c.color ?? '#2b2b2b' }}>{c.name}</span>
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
            <h2 className="heading-2 mb-4 text-white">50+ interview calls</h2>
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
            <div className="max-w-[680px] mx-auto text-center mb-10">
              <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>Pricing</p>
              <h2 className="heading-2 mb-4" style={{ color: 'var(--lp-text)' }}>Simple pricing. No auto renewal.</h2>
              <p className="body-3 mb-6" style={{ color: 'var(--lp-text-muted)' }}>
                Start free and apply yourself, or let our team apply for you.
              </p>
              <div className="inline-flex items-center gap-2 rounded-lg border px-3 py-2" style={{ background: 'var(--lp-surface-elevated)', borderColor: 'var(--lp-border)' }}>
                <label htmlFor="pricing-country" className="caption-2" style={{ color: 'var(--lp-text-muted)' }}>Country</label>
                <select
                  id="pricing-country"
                  value={selectedCountry.code}
                  onChange={e => handleCountryChange(e.target.value)}
                  className="body-5 bg-transparent border-0 outline-none cursor-pointer"
                  style={{ color: 'var(--lp-text)' }}
                >
                  {COUNTRIES.map(c => (
                    <option key={c.code} value={c.code} style={{ color: '#000000', background: '#ffffff' }}>
                      {c.name} ({c.currency})
                    </option>
                  ))}
                </select>
              </div>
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

            <p className="caption-2 text-center mt-6 max-w-[680px] mx-auto" style={{ color: 'var(--lp-text-muted)' }}>
              Prices shown for {selectedCountry.name} ({selectedCountry.currency}). Pay once with no auto renewal.{' '}
              <a href="/pricing.html" className="underline" style={{ color: 'var(--lp-text)' }}>Full pricing and countries</a>
            </p>

            {/* Editorial Live Session Cards (matching Image 2 layout) */}
            <div className="mt-20">
              <p className="caption-3 uppercase tracking-widest mb-2" style={{ color: 'var(--lp-text-muted)' }}>
                Continue your preparation
              </p>
              <h3 className="heading-3 mb-8" style={{ color: 'var(--lp-text)' }}>
                Ready for more? Book a live session
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {/* Card 1: Live Mock Interview */}
                <article
                  id="mock-interview"
                  onClick={goMockInterview}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goMockInterview() } }}
                  className="lp-btn group relative rounded-2xl overflow-hidden border cursor-pointer flex flex-col justify-end min-h-[380px] p-6"
                  style={{ borderColor: 'var(--lp-border)', background: '#000000' }}
                >
                  <img
                    src="/card-mock-interview.jpg"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.55) 48%, #000000 88%)' }}
                  />
                  <div className="relative z-10 text-white">
                    <p className="caption-3 mb-2" style={{ color: '#d4d4d4' }}>
                      No subscription needed · {addonPriceLabel}
                    </p>
                    <h4 className="heading-4 mb-2 text-white">Live Mock Interview</h4>
                    <p className="body-6 mb-5 max-w-md" style={{ color: '#d4d4d4' }}>
                      Practice with our team in a real one hour video interview tailored to your target role, followed by direct feedback.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 caption-4" style={{ color: '#e5e5e5' }}>
                      <span className="inline-flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" aria-hidden="true"><circle cx="128" cy="128" r="96" /><polyline points="128 72 128 128 168 128" /></svg>
                        1 Hour
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" aria-hidden="true"><rect x="32" y="56" width="192" height="144" rx="16" /><line x1="88" y1="224" x2="168" y2="224" /></svg>
                        Google Meet
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" aria-hidden="true"><circle cx="128" cy="128" r="96" /><path d="M36 128h184M128 32a140 140 0 0 1 0 192M128 32a140 140 0 0 0 0 192" /></svg>
                        13 Countries
                      </span>
                    </div>
                  </div>
                </article>

                {/* Card 2: Live 1:1 Resume Review */}
                <article
                  id="resume-review"
                  onClick={goResumeReview}
                  role="button"
                  tabIndex={0}
                  onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); goResumeReview() } }}
                  className="lp-btn group relative rounded-2xl overflow-hidden border cursor-pointer flex flex-col justify-end min-h-[380px] p-6"
                  style={{ borderColor: 'var(--lp-border)', background: '#000000' }}
                >
                  <img
                    src="/card-resume-review.jpg"
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="absolute inset-0 w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-105"
                  />
                  <div
                    aria-hidden="true"
                    className="absolute inset-0"
                    style={{ background: 'linear-gradient(180deg, rgba(0,0,0,0.05) 0%, rgba(0,0,0,0.55) 48%, #000000 88%)' }}
                  />
                  <div className="relative z-10 text-white">
                    <p className="caption-3 mb-2" style={{ color: '#d4d4d4' }}>
                      No subscription needed · {addonPriceLabel}
                    </p>
                    <h4 className="heading-4 mb-2 text-white">Live 1:1 Resume Review</h4>
                    <p className="body-6 mb-5 max-w-md" style={{ color: '#d4d4d4' }}>
                      Pick a slot on the calendar and join our team to refine your resume structure, wording, and measurable impact.
                    </p>
                    <div className="flex flex-wrap items-center gap-4 caption-4" style={{ color: '#e5e5e5' }}>
                      <span className="inline-flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" aria-hidden="true"><circle cx="128" cy="128" r="96" /><polyline points="128 72 128 128 168 128" /></svg>
                        1 Hour
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" aria-hidden="true"><rect x="32" y="56" width="192" height="144" rx="16" /><line x1="88" y1="224" x2="168" y2="224" /></svg>
                        Live 1:1 Session
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <svg width="14" height="14" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="20" aria-hidden="true"><circle cx="128" cy="128" r="96" /><path d="M36 128h184M128 32a140 140 0 0 1 0 192M128 32a140 140 0 0 0 0 192" /></svg>
                        13 Countries
                      </span>
                    </div>
                  </div>
                </article>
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

          <p className="caption-2 mt-6 text-center" style={{ color: 'var(--lp-text-muted)' }}>
            More questions? <a href="/faq.html" className="underline" style={{ color: 'var(--lp-text)' }}>See all FAQs</a>
          </p>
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

      {/* FOOTER (Bordered two-panel layout matching Image 1; no X crossmark; monochrome Subscribe button) */}
      <footer className="px-6 pt-16 pb-28" style={{ background: '#000000', color: '#ffffff' }}>
        <div className="max-w-5xl mx-auto border rounded-none grid grid-cols-1 lg:grid-cols-12" style={{ borderColor: '#272727' }}>
          {/* Left column: Brand + Copyright + Socials + Currency */}
          <div className="lg:col-span-4 p-8 flex flex-col justify-between gap-10 border-b lg:border-b-0 lg:border-r" style={{ borderColor: '#272727' }}>
            <div className="lg:my-auto lg:text-center">
              <div className="inline-flex items-center gap-2 mb-3">
                <img src="/logo-mark-96.webp" alt="ApplyMate" width={24} height={24} loading="lazy" decoding="async" className="w-6 h-6 object-contain" />
                <span className="heading-5 text-white">ApplyMate</span>
              </div>
              <p className="caption-5 m-0" style={{ color: '#a3a3a3' }}>
                © 2026 ApplyMate. All rights reserved.
              </p>
            </div>

            <div className="flex flex-wrap items-center lg:justify-center gap-2">
              <a
                href="https://www.linkedin.com/company/applym-ate/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ApplyMate on LinkedIn"
                className="lp-btn w-9 h-9 rounded-md border flex items-center justify-center"
                style={{ borderColor: '#272727', background: '#181818', color: '#ffffff' }}
              >
                <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <rect x="32" y="32" width="192" height="192" rx="16" />
                  <line x1="120" y1="112" x2="120" y2="176" />
                  <line x1="88" y1="112" x2="88" y2="176" />
                  <path d="M120 140a28 28 0 0 1 56 0v36" />
                  <circle cx="88" cy="84" r="10" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href="https://whatsapp.com/channel/0029VbA37aS0AgWJ2nQNYT2D"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ApplyMate WhatsApp channel"
                className="lp-btn w-9 h-9 rounded-md border flex items-center justify-center"
                style={{ borderColor: '#272727', background: '#181818', color: '#ffffff' }}
              >
                <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M45.4 177A95.9 95.9 0 1 1 79 210.6l-36.7 12.2a8 8 0 0 1-10.1-10.1Z" />
                  <path d="M152 152c-16 0-40-24-40-40l12-12-12-20-12 8c-8 16 12 60 52 72l8-12-20-12Z" />
                </svg>
              </a>
              <a
                href="https://www.instagram.com/applymate.in"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ApplyMate on Instagram"
                className="lp-btn w-9 h-9 rounded-md border flex items-center justify-center"
                style={{ borderColor: '#272727', background: '#181818', color: '#ffffff' }}
              >
                <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <circle cx="128" cy="128" r="40" />
                  <rect x="36" y="36" width="184" height="184" rx="48" />
                  <circle cx="180" cy="76" r="10" fill="currentColor" stroke="none" />
                </svg>
              </a>
              <a
                href="https://t.me/+NB5jne1iHO4yZjdl"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="ApplyMate Telegram channel"
                className="lp-btn w-9 h-9 rounded-md border flex items-center justify-center"
                style={{ borderColor: '#272727', background: '#181818', color: '#ffffff' }}
              >
                <svg width="16" height="16" viewBox="0 0 256 256" fill="none" stroke="currentColor" strokeWidth="18" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M88 134.9 177.9 214a8 8 0 0 0 13.1-4.2L228.6 45.6a8 8 0 0 0-10.7-9.2L33.3 108.9c-7.4 2.9-6.4 13.7 1.4 15.3l53.3 10.7Z" />
                  <line x1="88" y1="134.9" x2="224.1" y2="36.6" />
                </svg>
              </a>

              <label htmlFor="footer-country" className="sr-only">Currency and country</label>
              <select
                id="footer-country"
                value={selectedCountry.code}
                onChange={e => handleCountryChange(e.target.value)}
                className="h-9 px-2.5 rounded-md border caption-4 cursor-pointer outline-none"
                style={{ borderColor: '#272727', background: '#181818', color: '#ffffff' }}
              >
                {COUNTRIES.map(c => (
                  <option key={c.code} value={c.code} style={{ color: '#000000', background: '#ffffff' }}>
                    {c.currency} ({c.code})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Right column: Links (top) + Newsletter (bottom) */}
          <div className="lg:col-span-8 flex flex-col">
            <div className="p-8 grid grid-cols-2 sm:grid-cols-4 gap-8 flex-1">
              {[
                { title: 'PRODUCT', links: [['Pricing', '/pricing.html'], ['How it works', '/how-it-works.html'], ['FAQ', '/faq.html'], ['Compare', '/compare-ways-to-apply.html'], ['Resume review', '/resume-review.html']] },
                { title: 'EXPLORE', links: [['India', '/job-application-service-india.html'], ['Countries', '/countries.html'], ['Status', '/status']] },
                { title: 'COMPANY', links: [['About', '/about'], ['Contact', '/contact'], ['For recruiters', '/#recruiters']] },
                { title: 'LEGAL', links: [['Terms', '/terms'], ['Privacy', '/privacy'], ['Refund policy', '/refund-policy']] },
              ].map(col => (
                <div key={col.title}>
                  <p className="caption-3 tracking-wider mb-4" style={{ color: '#ffffff' }}>{col.title}</p>
                  <div className="flex flex-col gap-2.5">
                    {col.links.map(([label, href]) => (
                      <a key={href} href={href} className="body-6 no-underline hover:underline" style={{ color: '#a3a3a3' }}>
                        {label}
                      </a>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <div className="p-8 border-t flex flex-col sm:flex-row sm:items-center justify-between gap-4" style={{ borderColor: '#272727' }}>
              <div>
                <p className="body-4 text-white m-0">Join our newsletter</p>
                <p className="caption-5 m-0 mt-1" style={{ color: '#a3a3a3' }}>Keep up to date with everything ApplyMate</p>
              </div>
              <div className="w-full sm:w-auto">
                <form onSubmit={handleNewsletterSubmit} className="flex flex-col sm:flex-row w-full sm:w-auto rounded-md overflow-hidden border" style={{ borderColor: '#272727' }}>
                  <label htmlFor="newsletter-email" className="sr-only">Email address</label>
                  <input
                    id="newsletter-email"
                    type="email"
                    value={newsletterEmail}
                    disabled={newsletterBusy}
                    onChange={e => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email"
                    className="body-6 px-4 py-2.5 bg-white text-black border-0 outline-none w-full sm:w-56"
                  />
                  <button
                    type="submit"
                    disabled={newsletterBusy}
                    className="lp-btn button-sm px-5 py-2.5 bg-white text-black border-0 sm:border-l border-[#e5e5e5] cursor-pointer shrink-0 font-semibold"
                    style={{ background: '#ffffff', color: '#000000' }}
                  >
                    {newsletterBusy ? 'Saving…' : 'Subscribe'}
                  </button>
                </form>
                {newsletterMsg && (
                  <p className="caption-5 mt-2 m-0" style={{ color: newsletterMsg.type === 'ok' ? '#e5e5e5' : '#f87171' }}>
                    {newsletterMsg.text}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>
      </footer>

      {/* Sticky bottom conversion bar */}
      <div
        role="region"
        aria-label="Quick signup"
        className="fixed bottom-0 left-0 right-0 z-[180] border-t px-6 py-4"
        style={{
          background: '#000000',
          borderColor: '#272727',
          transform: showSticky ? 'translateY(0)' : 'translateY(100%)',
          transition: 'transform 500ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4">
          <p className="title-1 text-white m-0 font-semibold">
            ApplyMate Job Application Service
          </p>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={goSignUp}
              className="lp-btn button-sm rounded-lg border-0 cursor-pointer px-4 py-2.5 shrink-0"
              style={{ background: '#ffffff', color: '#000000' }}
            >
              Get started for free
            </button>
            <div className="hidden sm:flex items-center pl-4 border-l gap-2" style={{ borderColor: '#272727' }}>
              <span className="body-6 line-through" style={{ color: '#a3a3a3' }}>
                {formatMoney(planPrice(selectedCountry, 'basic').price, selectedCountry)}
              </span>
              <span className="body-4 text-white">Free to start</span>
            </div>
          </div>
        </div>
      </div>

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
      `}</style>
    </div>
  )
}
