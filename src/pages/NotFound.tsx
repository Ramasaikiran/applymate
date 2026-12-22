import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <div className="landing-root min-h-screen flex flex-col items-center justify-center px-6 py-16 text-center" style={{ background: 'var(--lp-bg)', color: 'var(--lp-text)' }}>
      <p className="caption-3 uppercase tracking-widest mb-3" style={{ color: 'var(--lp-text-muted)' }}>404</p>
      <h1 className="heading-2 mb-4" style={{ maxWidth: 680 }}>Page not found</h1>
      <p className="body-3 mb-8" style={{ color: 'var(--lp-text-muted)', maxWidth: 480 }}>
        The link you followed may be broken or the page may have moved. Head back to the main page to explore ApplyMate.
      </p>
      <Link
        to="/"
        className="lp-btn button-md rounded-lg px-3 py-2 no-underline inline-flex items-center gap-2"
        style={{ background: 'var(--lp-accent-bg)', color: 'var(--lp-accent-text)' }}
      >
        Back to home
      </Link>
    </div>
  )
}
