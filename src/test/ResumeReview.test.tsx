import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ResumeReview from '../pages/ResumeReview'
import AdminReviewSchedule from '../components/AdminReviewSchedule'
import { reviewWhatsAppUrl } from '../lib/sessionBooking'

const mocks = vi.hoisted(() => ({ rpc: vi.fn(), query: vi.fn(), pay: vi.fn() }))
vi.mock('../lib/supabase', () => ({ supabase: {
  from: () => ({ select: () => ({ eq: () => ({ order: mocks.query }) }) }), rpc: mocks.rpc,
} }))
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'user-1' }, profile: { pricing_country: 'IN', mobile_number: '9876543210' } }) }))
vi.mock('../lib/razorpay', () => ({ openRazorpayCheckout: mocks.pay }))
// Exercise the real calendar separately; this fixes the chosen instant for RPC assertions.
vi.mock('../components/SlotCalendar', () => ({ default: ({ onConfirm, busy }: { onConfirm: (d: Date) => void; busy: boolean }) =>
  <button disabled={busy} onClick={() => onConfirm(new Date('2027-01-10T10:00:00Z'))}>Confirm selected time</button>,
}))
const paid = { id: 'review-1', status: 'paid', slot_start: null, contact_phone: null, user_timezone: null, meet_link: null, meet_link_sent_at: null }
const booked = { ...paid, slot_start: '2027-01-10T10:00:00Z', contact_phone: '+919876543210', user_timezone: 'Asia/Kolkata', meet_link: 'https://meet.google.com/abc-defg-hij' }
beforeEach(() => { vi.clearAllMocks(); mocks.query.mockResolvedValue({ data: [paid], error: null }); mocks.rpc.mockResolvedValue({ error: null }) })
afterEach(cleanup)
function page() { render(<MemoryRouter><ResumeReview /></MemoryRouter>) }

describe('Resume review booking', () => {
  it('lets an already-paid user book without another checkout and persists their WhatsApp number', async () => {
    page()
    fireEvent.change(await screen.findByLabelText('WhatsApp number'), { target: { value: '9876543210' } })
    mocks.query.mockResolvedValue({ data: [booked], error: null })
    fireEvent.click(screen.getByText('Confirm selected time'))
    await screen.findByText('Session booked')
    expect(mocks.rpc).toHaveBeenCalledWith('book_resume_review_time', expect.objectContaining({ p_order_id: 'review-1', p_start: '2027-01-10T10:00:00.000Z', p_phone: '+919876543210', p_expected_start: null }))
    expect(mocks.pay).not.toHaveBeenCalled()
    expect(screen.getByRole('link', { name: 'Join Google Meet' })).toHaveAttribute('href', booked.meet_link)
  })
  it('blocks invalid phone numbers before submitting', async () => {
    page()
    fireEvent.change(await screen.findByLabelText('WhatsApp number'), { target: { value: '12' } })
    fireEvent.click(screen.getByText('Confirm selected time'))
    expect(await screen.findByText(/valid 10-digit/)).toBeInTheDocument()
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('shows a booking failure and keeps the selection form available', async () => {
    mocks.rpc.mockResolvedValue({ error: { message: 'Only a paid review can be scheduled.' } })
    page()
    fireEvent.click(await screen.findByText('Confirm selected time'))
    expect(await screen.findByText('Only a paid review can be scheduled.')).toBeInTheDocument()
    expect(screen.getByText('Confirm selected time')).toBeEnabled()
  })
  it('does not offer another payment when loading the paid order fails', async () => {
    mocks.query.mockResolvedValue({ data: null, error: { message: 'offline' } })
    page()
    await screen.findByRole('alert')
    expect(screen.queryByRole('button', { name: /^Pay / })).not.toBeInTheDocument()
    expect(screen.getByText('Retry')).toBeInTheDocument()
  })
  it('restores the saved booking after reload', async () => {
    mocks.query.mockResolvedValue({ data: [booked], error: null })
    page()
    await screen.findByText('Session booked')
    expect(screen.getByText(/WhatsApp: \+919876543210/)).toBeInTheDocument()
    expect(screen.queryByText('Confirm selected time')).not.toBeInTheDocument()
  })
  it('allows booking another resume review after a reviewed one while showing past feedback', async () => {
    mocks.query.mockResolvedValue({ data: [{ ...booked, status: 'reviewed', feedback_notes: 'Great structure!' }], error: null })
    page()
    expect(await screen.findByText('Session complete')).toBeInTheDocument()
    expect(screen.getByText('Great structure!')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /^Pay / })).toBeInTheDocument()
  })
})

describe('Admin session controls', () => {
  it('opens the correct WhatsApp recipient with time zone and link, without marking sent', () => {
    render(<AdminReviewSchedule order={booked} onSaved={vi.fn()} />)
    const link = screen.getByRole('link', { name: 'Open WhatsApp message' })
    expect(link).toHaveAttribute('href', reviewWhatsAppUrl(booked))
    expect(decodeURIComponent(link.getAttribute('href')!)).toContain('Asia/Kolkata')
    fireEvent.click(link)
    expect(mocks.rpc).not.toHaveBeenCalled()
  })
  it('marks delivery only on explicit confirmation with the displayed booking details', async () => {
    const saved = vi.fn()
    render(<AdminReviewSchedule order={booked} onSaved={saved} />)
    fireEvent.click(screen.getByText('Mark as sent on WhatsApp'))
    await waitFor(() => expect(saved).toHaveBeenCalled())
    expect(mocks.rpc).toHaveBeenCalledWith('admin_mark_resume_review_link_sent', {
      p_order_id: booked.id, p_expected_start: booked.slot_start,
      p_expected_link: booked.meet_link, p_expected_phone: booked.contact_phone,
    })
  })
  it('requires saving edits before opening WhatsApp or marking sent', () => {
    render(<AdminReviewSchedule order={booked} onSaved={vi.fn()} />)
    fireEvent.change(screen.getByLabelText('Google Meet link'), { target: { value: 'https://meet.google.com/new-link-abc' } })
    expect(screen.queryByRole('link', { name: 'Open WhatsApp message' })).not.toBeInTheDocument()
    expect(screen.getByText('Mark as sent on WhatsApp')).toBeDisabled()
  })
})
