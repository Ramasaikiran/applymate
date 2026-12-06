// Shown for the moment between tapping "Pay" and the Razorpay checkout
// modal opening. A receipt "prints" down from the top of the screen —
// purely decorative, it never delays or blocks the actual payment call.
// Reduced-motion users get the finished receipt immediately, no slide
// or stagger.
const CSS = `
@keyframes receiptSlideDown { from { transform: translateY(-100%); } to { transform: translateY(0); } }
@keyframes receiptLineIn { from { opacity: 0; transform: translateY(-6px); } to { opacity: 1; transform: translateY(0); } }
.receipt-paper { animation: receiptSlideDown .5s cubic-bezier(.2,.8,.2,1) both; }
.receipt-line { opacity: 0; animation: receiptLineIn .3s ease-out both; }
@media (prefers-reduced-motion: reduce) {
  .receipt-paper { animation: none; }
  .receipt-line { animation: none; opacity: 1; }
}
`

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
}

// Light haptic "ticks" as each line prints — no-op on browsers/devices
// without vibration support (iOS Safari included).
export function lightHaptic(pattern: number | number[] = 8) {
  try { navigator.vibrate?.(pattern) } catch { /* unsupported — ignore */ }
}

export default function ReceiptPrintOverlay({
  visible, planLabel, amount, isTrial,
}: {
  visible: boolean
  planLabel: string
  amount: string
  isTrial: boolean
}) {
  if (!visible) return null
  const lines = [
    'ApplyMate',
    '— — — — — — — — — —',
    planLabel + (isTrial ? ' (7-day trial)' : ''),
    amount,
    'Redirecting to secure payment…',
  ]
  return (
    <div style={{
      position: 'fixed', inset: 0, zIndex: 200, display: 'flex',
      justifyContent: 'center', alignItems: 'flex-start', paddingTop: 70,
      background: 'rgba(15,15,15,0.35)', backdropFilter: 'blur(2px)',
    }}>
      <style>{CSS}</style>
      <div className="receipt-paper" style={{
        width: 260, background: '#fff', borderRadius: '2px 2px 0 0',
        boxShadow: '0 12px 28px rgba(0,0,0,0.25)', padding: '20px 18px 16px',
        fontFamily: "'Courier New', monospace", color: '#0f0f0f',
        clipPath: 'polygon(0% 0%,100% 0%,100% 96%,95% 100%,90% 96%,85% 100%,80% 96%,75% 100%,70% 96%,65% 100%,60% 96%,55% 100%,50% 96%,45% 100%,40% 96%,35% 100%,30% 96%,25% 100%,20% 96%,15% 100%,10% 96%,5% 100%,0% 96%)',
      }}>
        {lines.map((line, i) => (
          <div key={i} className="receipt-line" style={{
            animationDelay: `${0.15 + i * 0.12}s`,
            textAlign: 'center', fontSize: line.startsWith('—') ? 12 : 13,
            fontWeight: i === 0 ? 700 : 400, letterSpacing: i === 0 ? '0.05em' : 'normal',
            marginBottom: 6, color: '#0f0f0f',
          }}>{line}</div>
        ))}
      </div>
    </div>
  )
}
