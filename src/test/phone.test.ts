import { describe, it, expect } from 'vitest'
import { validateMobile, normalizeMobile } from '../lib/phone'

describe('India', () => {
  it('rejects the 11-digit number', () => {
    expect(validateMobile('12815603403', 'India')).not.toBeNull()
    expect(validateMobile('12815603403', 'IN')).not.toBeNull()
  })
  it('accepts 10 digits without country code', () => {
    expect(validateMobile('9876543210', 'India')).toBeNull()
    expect(validateMobile('98765 43210', 'IN')).toBeNull()
    expect(normalizeMobile('98765 43210', 'India')).toBe('+919876543210')
  })
  it('accepts pasted +91 / 91 / 0 forms', () => {
    for (const n of ['+91 98765 43210', '919876543210', '09876543210'])
      expect(validateMobile(n, 'India')).toBeNull()
  })
  it('rejects bad starts, lengths, letters, foreign codes', () => {
    for (const n of ['5876543210', '987654321', '98765432101', 'abcdefghij', '+44 7400 123456'])
      expect(validateMobile(n, 'India')).not.toBeNull()
  })
})

describe('other countries', () => {
  it('US 10 digits', () => {
    expect(validateMobile('281 560 3403', 'United States')).toBeNull()
    expect(normalizeMobile('281 560 3403', 'United States')).toBe('+12815603403')
    expect(validateMobile('281560340', 'United States')).not.toBeNull()
  })
  it('UK drops trunk 0', () => {
    expect(validateMobile('07400 123456', 'United Kingdom')).toBeNull()
    expect(normalizeMobile('07400 123456', 'GB')).toBe('+447400123456')
    expect(normalizeMobile('+44 7400 123456', 'GB')).toBe('+447400123456')
  })
  it('Singapore 8 digits, Germany 10-11', () => {
    expect(validateMobile('9123 4567', 'Singapore')).toBeNull()
    expect(validateMobile('1512 3456789', 'Germany')).toBeNull()
  })
  it('rejects mismatched country code', () => {
    expect(validateMobile('+91 98765 43210', 'United States')).not.toBeNull()
  })
  it('Other/unknown needs international number', () => {
    expect(validateMobile('+971 50 123 4567', 'Other')).toBeNull()
    expect(validateMobile('123', 'Other')).not.toBeNull()
  })
  it('requires a value', () => { expect(validateMobile('  ', 'India')).not.toBeNull() })
})
