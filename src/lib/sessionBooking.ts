export const DAY_MS = 24 * 60 * 60 * 1000
export const validMeetLink = (link: string) => /^https:\/\/meet\.google\.com\/[a-z]{3}-[a-z]{4}-[a-z]{3}$/.test(link)

export function sessionTime(iso: string, timezone: string) {
  return new Date(iso).toLocaleString('en-IN', {
    timeZone: timezone, dateStyle: 'full', timeStyle: 'short',
  }) + ` (${timezone})`
}

export interface ReviewSchedule {
  slot_start: string | null
  user_timezone: string | null
  contact_phone: string | null
  meet_link: string | null
  meet_link_sent_at: string | null
}

export function reviewWhatsAppUrl(order: ReviewSchedule) {
  if (!order.slot_start || !order.contact_phone || !order.meet_link || !validMeetLink(order.meet_link)) return null
  const text = `Hi, your ApplyMate resume review is on ${sessionTime(order.slot_start, order.user_timezone || 'UTC')}. Join on Google Meet: ${order.meet_link}`
  return `https://wa.me/${order.contact_phone.replace(/\D/g, '')}?text=${encodeURIComponent(text)}`
}
