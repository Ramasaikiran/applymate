import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import AdminResumeReviews from '../pages/admin/AdminResumeReviews'
import AdminMockInterviews from '../pages/admin/AdminMockInterviews'

const mocks = vi.hoisted(() => ({
  tableData: {} as Record<string, unknown[]>,
}))

vi.mock('../pages/admin/AdminNav', () => ({ default: () => <nav /> }))
vi.mock('../lib/uploadResume', () => ({ uploadResumeWithProgress: vi.fn() }))
vi.mock('../lib/supabase', () => ({
  supabase: {
    from: (table: string) => ({
      select: () => ({
        order: () => Promise.resolve({ data: mocks.tableData[table] ?? [], error: null }),
        in: () => Promise.resolve({ data: [{ id: 'u1', full_name: 'Test User' }], error: null }),
      }),
    }),
    rpc: vi.fn().mockResolvedValue({ error: null }),
    storage: { from: () => ({ createSignedUrl: vi.fn() }) },
  },
}))

beforeEach(() => {
  vi.clearAllMocks()
  mocks.tableData = {}
})
afterEach(cleanup)

describe('Admin session completion time guards', () => {
  it('hides resume review notes/completion before the scheduled slot and shows them after', async () => {
    const future = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString()
    const past = new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    mocks.tableData.resume_review_orders = [
      {
        id: 'rr-future', user_id: 'u1', resume_url: null, currency: 'INR', total_amount_minor: 10197,
        status: 'paid', contact_email: 'future@example.com', feedback_notes: null, feedback_file_url: null,
        created_at: '2026-12-20T00:00:00Z', reviewed_at: null,
        slot_start: future, user_timezone: 'Asia/Kolkata', contact_phone: '+919876543210',
        meet_link: null, meet_link_sent_at: null,
      },
      {
        id: 'rr-past', user_id: 'u1', resume_url: null, currency: 'INR', total_amount_minor: 10197,
        status: 'paid', contact_email: 'past@example.com', feedback_notes: null, feedback_file_url: null,
        created_at: '2026-12-18T00:00:00Z', reviewed_at: null,
        slot_start: past, user_timezone: 'Asia/Kolkata', contact_phone: '+919876543210',
        meet_link: null, meet_link_sent_at: null,
      },
    ]

    render(<MemoryRouter><AdminResumeReviews /></MemoryRouter>)
    await screen.findByText('past@example.com')
    expect(screen.getByText(/Session notes and completion unlock once the scheduled session time has arrived/)).toBeInTheDocument()
    // Only the past session has the "Mark reviewed (notes only)" button
    expect(screen.getAllByRole('button', { name: 'Mark reviewed (notes only)' })).toHaveLength(1)
  })

  it('hides mock interview Completed/No-show buttons before the scheduled slot and shows them after', async () => {
    const future = new Date(Date.now() + 3 * 24 * 3600 * 1000).toISOString()
    const past = new Date(Date.now() - 2 * 3600 * 1000).toISOString()
    mocks.tableData.mock_interview_bookings = [
      {
        id: 'mi-future', user_id: 'u1', slot_id: null, slot_start: future,
        currency: 'INR', total_amount_minor: 10197, status: 'booked',
        meet_link_sent: false, meet_link: null, user_timezone: 'Asia/Kolkata',
        reschedule_count: 0, created_at: '2026-12-20T00:00:00Z', booked_at: '2026-12-20T00:05:00Z',
        contact_email: 'future@gmail.com', contact_phone: '+919876543210',
      },
      {
        id: 'mi-past', user_id: 'u1', slot_id: null, slot_start: past,
        currency: 'INR', total_amount_minor: 10197, status: 'booked',
        meet_link_sent: true, meet_link: 'https://meet.google.com/abc-defg-hij', user_timezone: 'Asia/Kolkata',
        reschedule_count: 0, created_at: '2026-12-18T00:00:00Z', booked_at: '2026-12-18T00:05:00Z',
        contact_email: 'past@gmail.com', contact_phone: '+919876543210',
      },
    ]

    render(<MemoryRouter><AdminMockInterviews /></MemoryRouter>)
    await screen.findByText('past@gmail.com')
    expect(screen.getByText('Available after session time')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Completed' })).toHaveLength(1)
    expect(screen.getAllByRole('button', { name: 'No-show' })).toHaveLength(1)
  })
})
