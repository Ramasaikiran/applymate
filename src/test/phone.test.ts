import { describe, it, expect } from 'vitest'
import { validateMobile } from '../lib/phone'

describe('validateMobile', () => {
  it('rejects the 11-digit Indian number', () => {
    expect(validateMobile('12815603403', 'India')).not.toBeNull()
    expect(validateMobile('12815603403', 'IN')).not.toBeNull()
  })
  it('accepts valid Indian formats', () => {
    for (const n of ['9876543210', '+91 98765 43210', '919876543210', '09876543210', '98765-43210'])
      expect(validateMobile(n, 'India')).toBeNull()
  })
  it('rejects Indian numbers not starting 6-9 or wrong length', () => {
    for (const n of ['5876543210', '987654321', '98765432101', 'abcdefghij'])
      expect(validateMobile(n, 'India')).not.toBeNull()
  })
  it('accepts international numbers of 7-15 digits', () => {
    expect(validateMobile('+1 281 560 3403', 'United States')).toBeNull()
    expect(validateMobile('123', 'United States')).not.toBeNull()
  })
  it('requires a value', () => { expect(validateMobile('  ', 'India')).not.toBeNull() })
})
