import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Emails the admin team the moment a user books or changes a mock
// interview time. Only the booking's own user can trigger it, only for a
// booking that really is 'booked', and only within 15 minutes of the change.
// Recipient: ADMIN_NOTIFY_EMAIL secret, falling back to support@applymate.in.

const ALLOWED_ORIGINS = new Set(['https://applymate.in'])
function corsFor(req: Request) {
  const origin = req.headers.get('origin') ?? ''
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.has(origin) ? origin : 'https://applymate.in',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  }
}
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

function fmt(d: Date, tz: string) {
  try { return d.toLocaleString('en-IN', { timeZone: tz, dateStyle: 'full', timeStyle: 'short' }) }
  catch { return d.toLocaleString('en-IN', { timeZone: 'UTC', dateStyle: 'full', timeStyle: 'short' }) + ' (UTC)' }
}

serve(async (req) => {
  const cors = corsFor(req)
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const json = (body: unknown, status = 200) =>
    new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

  try {
    const { booking_id } = await req.json()
    if (!booking_id || typeof booking_id !== 'string') return json({ error: 'Missing booking.' }, 400)

    const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
    const token = req.headers.get('Authorization')?.replace('Bearer ', '')
    const { data: { user }, error: authErr } = await supabase.auth.getUser(token!)
    if (authErr || !user) return json({ error: 'Unauthorized' }, 401)

    const { data: b } = await supabase.from('mock_interview_bookings').select('*').eq('id', booking_id).maybeSingle()
    if (!b || b.user_id !== user.id || b.status !== 'booked' || !b.slot_start) return json({ error: 'Booking not found.' }, 400)
    if (Date.now() - new Date(b.updated_at).getTime() > 15 * 60 * 1000) return json({ sent: false, reason: 'stale' })

    const resendKey = Deno.env.get('RESEND_API_KEY')
    if (!resendKey) return json({ sent: false, reason: 'email not configured' })

    const { data: profile } = await supabase.from('profiles').select('full_name').eq('id', user.id).maybeSingle()
    const name = profile?.full_name || 'A user'
    const start = new Date(b.slot_start)
    const sendBy = new Date(start.getTime() - 24 * 3600 * 1000)
    const userTz = (b.user_timezone as string | null) || 'UTC'
    const digits = String(b.contact_phone ?? '').replace(/\D/g, '')
    const rescheduled = (b.reschedule_count ?? 0) > 0

    const html = `<p><strong>${esc(name)}</strong> ${rescheduled ? 'rescheduled' : 'booked'} a mock interview.</p>
      <p><strong>Interview time (IST):</strong> ${esc(fmt(start, 'Asia/Kolkata'))}<br>
      <strong>User's time (${esc(userTz)}):</strong> ${esc(fmt(start, userTz))}<br>
      <strong>Send the Google Meet link on WhatsApp by:</strong> ${esc(fmt(sendBy, 'Asia/Kolkata'))} IST</p>
      <p><strong>Email:</strong> ${esc(String(b.contact_email ?? ''))}<br>
      <strong>WhatsApp:</strong> ${esc(String(b.contact_phone ?? ''))}${digits ? ` (<a href="https://wa.me/${digits}">open chat</a>)` : ''}</p>
      <p><a href="https://applymate.in/admin/mock-interviews">Open Mock interviews in admin →</a></p>`

    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from: 'ApplyMate <support@applymate.in>',
        to: Deno.env.get('ADMIN_NOTIFY_EMAIL') || 'support@applymate.in',
        subject: `${rescheduled ? 'Mock interview rescheduled' : 'New mock interview booked'}: ${name}`,
        html,
      }),
    })
    return json({ sent: res.ok })
  } catch (err) {
    return json({ error: (err as Error).message }, 500)
  }
})
