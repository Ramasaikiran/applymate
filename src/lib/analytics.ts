// Thin GA4 wrapper. GA4 only reports "key events" for events we actually send,
// so every funnel step (sign-up, checkout, purchase) is tracked here.
// In GA4: Admin > Events > mark sign_up, begin_checkout and purchase as key events.
type Params = Record<string, string | number | boolean | undefined | Array<Record<string, unknown>>>

export function track(event: string, params: Params = {}): void {
  try {
    const g = (window as unknown as { gtag?: (...a: unknown[]) => void }).gtag
    if (typeof g === 'function') g('event', event, params)
  } catch { /* analytics must never break the app */ }
}
