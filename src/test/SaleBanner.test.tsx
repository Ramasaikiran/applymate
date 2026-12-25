import { describe, it, expect, vi, afterEach } from 'vitest'
import { render, screen, act } from '@testing-library/react'
import SaleBanner from '../components/SaleBanner'

afterEach(() => vi.useRealTimers())

describe('SaleBanner', () => {
  it('shows the message and an hours/minutes/seconds countdown that ticks', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-25T10:30:00+05:30')) // 7h 30m before 6 PM IST
    render(<SaleBanner target={new Date('2026-12-25T18:00:00+05:30')} />)
    expect(screen.getByText(/biggest sale drops at 6 PM IST today/i)).toBeTruthy()
    const timer = screen.getByRole('timer')
    expect(timer.textContent).toContain('07')
    expect(timer.textContent).toContain('30')
    expect(timer.textContent).toContain('00')
    act(() => { vi.advanceTimersByTime(1000) })
    expect(screen.getByRole('timer').textContent).toContain('59') // 07:29:59
  })
  it('never goes negative', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-25T19:00:00+05:30'))
    render(<SaleBanner target={new Date('2026-12-25T18:00:00+05:30')} />)
    expect(screen.getByRole('timer').textContent).toBe('00Hours00Mins00Secs')
  })
})
