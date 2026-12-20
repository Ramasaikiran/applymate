import { describe, it, expect } from 'vitest'
import { isSessionTime } from '../lib/sessionHours'

// IST = UTC+5:30. 2026-12-21 is a Monday, 2026-12-20 a Sunday.
const ist = (iso: string) => new Date(`${iso}+05:30`)

describe('isSessionTime (Mon-Sat, 10:00-19:00 IST start)', () => {
  it('allows 10:00 and 19:00 IST on a Monday', () => {
    expect(isSessionTime(ist('2026-12-21T10:00:00'))).toBe(true)
    expect(isSessionTime(ist('2026-12-21T19:00:00'))).toBe(true)
  })
  it('rejects before 10:00 and after 19:00 IST', () => {
    expect(isSessionTime(ist('2026-12-21T09:30:00'))).toBe(false)
    expect(isSessionTime(ist('2026-12-21T19:30:00'))).toBe(false)
  })
  it('allows Saturday, rejects Sunday', () => {
    expect(isSessionTime(ist('2026-12-26T12:00:00'))).toBe(true)
    expect(isSessionTime(ist('2026-12-20T12:00:00'))).toBe(false)
  })
  it('uses IST, not the viewer time zone', () => {
    // 04:30 UTC is 10:00 IST Monday
    expect(isSessionTime(new Date('2026-12-21T04:30:00Z'))).toBe(true)
    // 22:00 UTC Sunday is 03:30 IST Monday: too early
    expect(isSessionTime(new Date('2026-12-20T22:00:00Z'))).toBe(false)
  })
})
