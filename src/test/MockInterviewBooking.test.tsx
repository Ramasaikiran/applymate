import { beforeEach, afterEach, it, expect, vi } from 'vitest'
import { cleanup, render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import MockInterview from '../pages/MockInterview'
const m = vi.hoisted(() => ({ query: vi.fn(), rpc: vi.fn() }))
vi.mock('../lib/supabase', () => ({ supabase: { from: () => ({ select: () => ({ eq: () => ({ order: m.query }) }) }), rpc: m.rpc } }))
vi.mock('../contexts/AuthContext', () => ({ useAuth: () => ({ user: { id: 'u' }, profile: null }) }))
vi.mock('../lib/analytics', () => ({ track: vi.fn() }))
vi.mock('../components/SlotCalendar', () => ({ default: ({ onConfirm }: { onConfirm: (d: Date) => void }) => <button onClick={() => onConfirm(new Date('2027-01-10T10:00:00Z'))}>Confirm date</button> }))
beforeEach(() => { vi.clearAllMocks(); m.rpc.mockResolvedValue({ error: null }) })
afterEach(cleanup)
const renderPage = () => render(<MemoryRouter><MockInterview /></MemoryRouter>)
it('allows an already paid user to book without paying again', async () => {
 m.query.mockResolvedValue({ data: [{ id: 'b', status: 'paid' }], error: null })
 renderPage()
 await screen.findByText('Payment received — choose your date and time')
 fireEvent.click(screen.getByText('Confirm date'))
 await waitFor(() => expect(m.rpc).toHaveBeenCalledWith('book_mock_interview_time', expect.objectContaining({ p_booking_id: 'b', p_start: '2027-01-10T10:00:00.000Z' })))
 expect(screen.queryByRole('button', { name: /^Pay / })).not.toBeInTheDocument()
})
it('shows the saved Meet link and WhatsApp number after booking', async () => {
 m.query.mockResolvedValue({ data: [{ id: 'b', status: 'booked', slot_start: '2027-01-10T10:00:00Z', contact_phone: '+919876543210', meet_link: 'https://meet.google.com/abc-defg-hij' }], error: null })
 renderPage()
 expect(await screen.findByRole('link', { name: 'Join Google Meet' })).toHaveAttribute('href', 'https://meet.google.com/abc-defg-hij')
 expect(screen.getByText('WhatsApp: +919876543210')).toBeInTheDocument()
})
it('does not offer payment when loading fails', async () => {
 m.query.mockResolvedValue({ data: null, error: { message: 'offline' } })
 renderPage()
 await screen.findByRole('alert')
 expect(screen.queryByRole('button', { name: /^Pay / })).not.toBeInTheDocument()
})
it('allows booking another mock interview after a completed one', async () => {
 m.query.mockResolvedValue({ data: [{ id: 'b-old', status: 'completed', slot_start: '2026-12-25T10:00:00Z' }], error: null })
 renderPage()
 expect(await screen.findByText('Interview completed. Thanks for taking it!')).toBeInTheDocument()
 expect(screen.getByRole('button', { name: /^Pay / })).toBeInTheDocument()
})
