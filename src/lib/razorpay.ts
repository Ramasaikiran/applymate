// Razorpay Checkout is a JS modal, not a redirect: we load their script
// once, open the modal with the order an edge function created, and
// handle success/failure right here via callbacks — no round trip
// through query params like a redirect-based flow would need.
declare global {
  interface Window { Razorpay: any }
}

export function loadRazorpayScript(): Promise<void> {
  if (window.Razorpay) return Promise.resolve()
  return new Promise((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.onload = () => resolve()
    script.onerror = () => reject(new Error('Could not load Razorpay checkout.'))
    document.body.appendChild(script)
  })
}

export async function openRazorpayCheckout(order: {
  key: string; order_id: string; amount: number; currency: string
  name: string; description: string
  prefill: { name: string; email: string; contact: string }
}, onSuccess: (resp: { razorpay_order_id: string; razorpay_payment_id: string; razorpay_signature: string }) => void,
   onDismiss: () => void) {
  await loadRazorpayScript()
  const rzp = new window.Razorpay({
    key: order.key,
    order_id: order.order_id,
    amount: order.amount,
    currency: order.currency,
    name: order.name,
    description: order.description,
    prefill: order.prefill,
    theme: { color: '#0f0f0f' },
    handler: (resp: any) => onSuccess({
      razorpay_order_id: resp.razorpay_order_id,
      razorpay_payment_id: resp.razorpay_payment_id,
      razorpay_signature: resp.razorpay_signature,
    }),
    modal: { ondismiss: onDismiss },
  })
  rzp.open()
}
