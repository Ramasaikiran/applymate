import { useState } from 'react'

// The sale runs on coupon applymate10, which the server stops accepting at this
// time (see COUPONS in supabase/functions/create-razorpay-order). The landing
// page hides the banner once it passes.
export const SALE_END = new Date('2026-12-26T12:00:00+05:30')
export const SALE_CODE = 'APPLYMATE10'

export default function SaleBanner() {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(SALE_CODE)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      // Clipboard unavailable (older browser or blocked): the code is still visible to type.
    }
  }

  return (
    <div
      role="region"
      aria-label="Sale"
      className="fixed top-0 left-0 right-0 z-[250] flex flex-wrap items-center justify-center gap-x-3 gap-y-1 px-4 py-2"
      style={{ background: '#0f0f0f', color: '#fff', minHeight: 40, fontFamily: "'Inter',sans-serif" }}
    >
      <span style={{ fontSize: 13.5, fontWeight: 700 }}>Sale is live</span>
      <span style={{ fontSize: 13.5, color: 'rgba(255,255,255,0.8)' }}>
        Coupon code
      </span>
      <button
        type="button"
        onClick={copy}
        aria-label={`Copy coupon code ${SALE_CODE}`}
        style={{
          background: '#e8b96b', color: '#0f0f0f', border: 'none', borderRadius: 6,
          padding: '3px 10px', fontSize: 13.5, fontWeight: 700, letterSpacing: '0.04em', cursor: 'pointer',
        }}
      >
        {copied ? 'Copied' : SALE_CODE}
      </button>
      <span style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.6)' }}>
        10% off monthly plans · ends 26 Dec, 12 PM IST
      </span>
    </div>
  )
}
