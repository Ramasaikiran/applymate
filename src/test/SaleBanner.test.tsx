import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent } from '@testing-library/react'
import SaleBanner, { SALE_CODE, SALE_END } from '../components/SaleBanner'

describe('SaleBanner', () => {
  it('says the sale is live and shows the coupon code', () => {
    render(<SaleBanner />)
    expect(screen.getByText(/sale is live/i)).toBeTruthy()
    expect(screen.getByRole('button', { name: /copy coupon code/i }).textContent).toBe('APPLYMATE10')
  })
  it('copies the code and confirms', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.assign(navigator, { clipboard: { writeText } })
    render(<SaleBanner />)
    fireEvent.click(screen.getByRole('button', { name: /copy coupon code/i }))
    expect(writeText).toHaveBeenCalledWith(SALE_CODE)
    expect(await screen.findByText('Copied')).toBeTruthy()
  })
  it('ends when the coupon ends (26 Dec 2026, 12:00 PM IST)', () => {
    expect(SALE_END.toISOString()).toBe('2026-12-26T06:30:00.000Z')
  })
})
