// Mobile number validation. India: exactly 10 digits starting 6-9, with an
// optional +91 / 91 / 0 prefix. Other countries: 7-15 digits, optional leading +.
const isIndia = (c?: string | null) => /^(india|in)$/i.test((c ?? '').trim())

export function validateMobile(raw: string, country?: string | null): string | null {
  const v = raw.trim()
  if (!v) return 'Enter your mobile number'
  if (!/^\+?[\d\s\-()]+$/.test(v)) return 'Use digits only'
  const digits = v.replace(/[\s\-()]/g, '')

  if (isIndia(country)) {
    let n = digits
    if (n.startsWith('+91')) n = n.slice(3)
    else if (n.startsWith('0091')) n = n.slice(4)
    else if (n.length === 12 && n.startsWith('91')) n = n.slice(2)
    else if (n.length === 11 && n.startsWith('0')) n = n.slice(1)
    return /^[6-9]\d{9}$/.test(n) ? null : 'Enter a valid 10-digit Indian mobile number'
  }

  const count = digits.replace(/^\+/, '').length
  return count >= 7 && count <= 15 ? null : 'Enter a valid mobile number'
}
