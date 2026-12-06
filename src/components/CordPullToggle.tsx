import { useState } from 'react'
import { lightHaptic } from './ReceiptPrintOverlay'

// A hanging pull-cord in the corner of the landing page. Clicking (or
// tapping) it tugs the cord down and flips the page between light and
// dark mode — like pulling a cord on a light fixture. Reduced-motion
// users get an instant theme swap with no cord animation.
const CSS = `
@keyframes cordTug { 0% { transform: translateY(0); } 40% { transform: translateY(14px); } 100% { transform: translateY(0); } }
.cord-pull:active .cord-string { animation: cordTug .35s ease-out; }
.cord-pull .cord-string { transform-origin: top center; transition: transform 0.15s ease; }
.cord-pull:hover .cord-string { transform: translateY(3px); }
@media (prefers-reduced-motion: reduce) {
  .cord-pull:active .cord-string { animation: none; }
  .cord-pull:hover .cord-string { transform: none; }
}
`

export default function CordPullToggle({ theme, onToggle }: { theme: 'light' | 'dark'; onToggle: () => void }) {
  const [pulling, setPulling] = useState(false)

  function handlePull() {
    lightHaptic(10)
    setPulling(true)
    setTimeout(() => setPulling(false), 350)
    onToggle()
  }

  return (
    <button
      type="button"
      className="cord-pull"
      onClick={handlePull}
      aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
      title="Pull for dark mode"
      style={{
        position: 'fixed', top: 64, right: 28, zIndex: 150,
        background: 'none', border: 'none', cursor: 'pointer',
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        padding: 0, WebkitTapHighlightColor: 'transparent',
      }}
    >
      <style>{CSS}</style>
      <div className="cord-string" style={{
        width: 2, height: pulling ? 36 : 26, background: 'var(--lp-text-muted)',
        opacity: 0.55, transition: 'height 0.2s ease',
      }} />
      <div style={{
        width: 14, height: 14, borderRadius: '50%',
        background: theme === 'light' ? '#0f0f0f' : '#e8b96b',
        boxShadow: theme === 'light' ? '0 0 0 3px rgba(15,15,15,0.08)' : '0 0 8px rgba(232,185,107,0.6)',
        transition: 'background 0.3s ease, box-shadow 0.3s ease',
      }} />
    </button>
  )
}
