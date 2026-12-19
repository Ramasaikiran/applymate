import { useEffect, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { useAuth } from '../../contexts/AuthContext'
import { supabase } from '../../lib/supabase'

const LINKS = [
 { to: '/admin', label: 'Overview' },
 { to: '/admin/users', label: 'Users' },
 { to: '/admin/jobs', label: 'Jobs' },
  { to: '/admin/recruiters', label: 'Recruiters' },
  { to: '/admin/job-approvals', label: 'Job approvals' },
 { to: '/admin/hackathons', label: 'Hackathons' },
 { to: '/admin/subscriptions',label: 'Subscriptions' },
 { to: '/admin/mock-interviews', label: 'Mock interviews' },
 { to: '/admin/resume-reviews', label: 'Resume reviews' },
 { to: '/admin/analytics', label: 'Analytics' },
 { to: '/admin/activity', label: 'Activity log' },
 { to: '/admin/status', label: 'Status page' },
]

export default function AdminNav({ title }: { title?: string }) {
 const { signOut } = useAuth()
 const { pathname } = useLocation()

 // Mock interviews booked and still waiting for their Meet link to be sent.
 // Shown as a badge on every admin page, so a new booking is visible without email.
 const [mockWaiting, setMockWaiting] = useState(0)
 useEffect(() => {
   let alive = true
   const load = async () => {
     const { count } = await supabase.from('mock_interview_bookings')
       .select('id', { count: 'exact', head: true }).eq('status', 'booked').eq('meet_link_sent', false)
     if (alive) setMockWaiting(count ?? 0)
   }
   load()
   const id = setInterval(load, 60000)
   return () => { alive = false; clearInterval(id) }
 }, [])

 // Resume reviews paid for but not yet reviewed.
 const [reviewsWaiting, setReviewsWaiting] = useState(0)
 useEffect(() => {
   let alive = true
   const load = async () => {
     const { count } = await supabase.from('resume_review_orders')
       .select('id', { count: 'exact', head: true }).eq('status', 'paid')
     if (alive) setReviewsWaiting(count ?? 0)
   }
   load()
   const id = setInterval(load, 60000)
   return () => { alive = false; clearInterval(id) }
 }, [])

 return (
 <div style={{ minHeight: 60, display: 'flex', alignItems: 'center', flexWrap: 'wrap', padding: '8px 24px',
 background: '#0f0f0f', gap: 8 }}>
 <Link to="/admin" style={{ fontSize: 14, fontWeight: 600, color: '#fff', textDecoration: 'none',
 marginRight: 16, flexShrink: 0 }}>
 {title || 'Admin'}
 </Link>
 {LINKS.map(l => (
 <Link key={l.to} to={l.to} style={{
 fontSize: 13, fontWeight: 500, textDecoration: 'none', flexShrink: 0,
 padding: '7px 13px', borderRadius: 8,
 background: pathname === l.to ? '#fff' : 'transparent',
 color: pathname === l.to ? '#0f0f0f' : 'rgba(255,255,255,0.65)',
 }}>
        {l.label}
        {l.to === '/admin/mock-interviews' && mockWaiting > 0 && (
          <span style={{ marginLeft: 6, background: '#ef4444', color: '#fff', borderRadius: 999,
            padding: '1px 7px', fontSize: 11, fontWeight: 700 }}>{mockWaiting}</span>
        )}
        {l.to === '/admin/resume-reviews' && reviewsWaiting > 0 && (
          <span style={{ marginLeft: 6, background: '#ef4444', color: '#fff', borderRadius: 999,
            padding: '1px 7px', fontSize: 11, fontWeight: 700 }}>{reviewsWaiting}</span>
        )}
      </Link>
 ))}
 <div style={{ marginLeft: 'auto', display: 'flex', gap: 12, alignItems: 'center', flexShrink: 0 }}>
 <Link to="/dashboard" style={{ fontSize: 13, color: 'rgba(255,255,255,0.5)', textDecoration: 'none' }}>Exit admin</Link>
 <button onClick={signOut} style={{ background: 'none', border: 'none', cursor: 'pointer',
 fontSize: 13, color: 'rgba(255,255,255,0.4)', fontFamily: "'Inter',sans-serif" }}>Sign out</button>
 </div>
 </div>
 )
}
