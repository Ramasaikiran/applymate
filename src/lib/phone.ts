// Country-aware mobile validation. People type their national number (India: 10
// digits, no country code). A pasted +CC / 00CC prefix is accepted if it matches
// the selected country. Numbers are saved in international format (+CC...).
interface Rule { dial: string; min: number; max: number; lead?: RegExp; trunk0?: boolean; hint: string; example: string }

const RULES: Record<string, Rule> = {
  IN: { dial: '91',  min: 10, max: 10, lead: /^[6-9]/, hint: '10 digits, no country code', example: '98765 43210' },
  US: { dial: '1',   min: 10, max: 10, hint: '10 digits', example: '281 560 3403' },
  CA: { dial: '1',   min: 10, max: 10, hint: '10 digits', example: '416 555 0123' },
  GB: { dial: '44',  min: 10, max: 10, trunk0: true, hint: '10 digits (drop the leading 0)', example: '7400 123456' },
  AU: { dial: '61',  min: 9,  max: 9,  trunk0: true, hint: '9 digits (drop the leading 0)', example: '412 345 678' },
  NZ: { dial: '64',  min: 8,  max: 10, trunk0: true, hint: '8 to 10 digits (drop the leading 0)', example: '21 234 5678' },
  SG: { dial: '65',  min: 8,  max: 8,  hint: '8 digits', example: '9123 4567' },
  DE: { dial: '49',  min: 10, max: 11, trunk0: true, hint: '10 to 11 digits (drop the leading 0)', example: '1512 3456789' },
  FR: { dial: '33',  min: 9,  max: 9,  trunk0: true, hint: '9 digits (drop the leading 0)', example: '6 12 34 56 78' },
  IE: { dial: '353', min: 8,  max: 9,  trunk0: true, hint: '8 to 9 digits (drop the leading 0)', example: '85 123 4567' },
  NL: { dial: '31',  min: 9,  max: 9,  trunk0: true, hint: '9 digits (drop the leading 0)', example: '6 12345678' },
  ES: { dial: '34',  min: 9,  max: 9,  hint: '9 digits', example: '612 34 56 78' },
  IT: { dial: '39',  min: 9,  max: 10, hint: '9 to 10 digits', example: '312 345 6789' },
  AE: { dial: '971', min: 9,  max: 9,  trunk0: true, hint: '9 digits (drop the leading 0)', example: '50 123 4567' },
}
const NAME_TO_CODE: Record<string, string> = {
  india: 'IN', 'united states': 'US', 'united kingdom': 'GB', canada: 'CA', australia: 'AU',
  'new zealand': 'NZ', singapore: 'SG', germany: 'DE', france: 'FR', ireland: 'IE',
  netherlands: 'NL', spain: 'ES', italy: 'IT', uae: 'AE',
}
function ruleFor(country?: string | null): { code: string; rule: Rule } | null {
  const c = (country ?? '').trim()
  const code = RULES[c.toUpperCase()] ? c.toUpperCase() : NAME_TO_CODE[c.toLowerCase()]
  return code ? { code, rule: RULES[code] } : null
}

// Returns the national digits (no country code, no trunk 0), or null if the
// number has a +CC that belongs to a different country.
function nationalDigits(digits: string, plus: boolean, rule: Rule): string | null {
  let n = digits
  if (plus) { if (!n.startsWith(rule.dial)) return null; n = n.slice(rule.dial.length) }
  if (rule.trunk0 && n.startsWith('0')) n = n.slice(1)
  return n
}
function parse(raw: string) {
  const v = raw.trim()
  if (!/^\+?[\d\s\-()]+$/.test(v)) return null
  let d = v.replace(/[\s\-()]/g, '')
  const plus = d.startsWith('+') || d.startsWith('00')
  d = d.replace(/^(\+|00)/, '')
  return { digits: d, plus }
}

export function validateMobile(raw: string, country?: string | null): string | null {
  if (!raw.trim()) return 'Enter your mobile number'
  const p = parse(raw)
  if (!p) return 'Use digits only'
  const r = ruleFor(country)
  if (!r) { // "Other" / unknown country: international number with country code
    return p.digits.length >= 8 && p.digits.length <= 15 ? null : 'Enter your number with country code, e.g. +971 50 123 4567'
  }
  // India convenience: 91XXXXXXXXXX or 0XXXXXXXXXX without a plus
  let digits = p.digits, plus = p.plus
  if (r.code === 'IN' && !plus) {
    if (digits.length === 12 && digits.startsWith('91')) { digits = digits.slice(2) }
    else if (digits.length === 11 && digits.startsWith('0')) { digits = digits.slice(1) }
  }
  const n = nationalDigits(digits, plus, r.rule)
  if (n === null) return `This number doesn't match ${country}. Use a +${r.rule.dial} number.`
  if (n.length < r.rule.min || n.length > r.rule.max || (r.rule.lead && !r.rule.lead.test(n))) {
    return r.code === 'IN'
      ? 'Enter a valid 10-digit Indian mobile number (no country code)'
      : `Enter a valid mobile number for ${country}: ${r.rule.hint}`
  }
  return null
}

/** International format for saving, e.g. +919876543210. Falls back to the trimmed input. */
export function normalizeMobile(raw: string, country?: string | null): string {
  const v = raw.trim()
  const p = parse(v), r = ruleFor(country)
  if (!p || validateMobile(v, country)) return v
  if (!r) return `+${p.digits}`
  let digits = p.digits
  if (r.code === 'IN' && !p.plus) {
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.slice(2)
    else if (digits.length === 11 && digits.startsWith('0')) digits = digits.slice(1)
  }
  const n = nationalDigits(digits, p.plus, r.rule) ?? digits
  return `+${r.rule.dial}${n}`
}

export function mobileHint(country?: string | null): string {
  const r = ruleFor(country)
  return r ? `+${r.rule.dial}: ${r.rule.hint}` : 'Include your country code, e.g. +971 50 123 4567'
}
export function mobilePlaceholder(country?: string | null): string {
  const r = ruleFor(country)
  return r ? r.rule.example : '+971 50 123 4567'
}
