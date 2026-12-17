-- ================================================================
-- Audit fixes: mock interview grants, state guards, double-booking,
-- stale Meet link, webhook event dedupe. Idempotent.
-- ================================================================

-- 1. Supabase grants EXECUTE directly to anon/authenticated, so
--    "revoke ... from public" alone does not close these.
revoke execute on function public._validate_mock_interview_start(timestamptz) from public, anon, authenticated;
revoke execute on function public._notify_admins_mock_interview(text, text)   from public, anon, authenticated;

revoke execute on function public.book_mock_interview_time(uuid, timestamptz, text)        from public, anon;
revoke execute on function public.reschedule_mock_interview_time(uuid, timestamptz, text)  from public, anon;
revoke execute on function public.admin_save_meet_link(uuid, text)                         from public, anon;
revoke execute on function public.book_mock_interview_slot(uuid, uuid)                     from public, anon;
revoke execute on function public.reschedule_mock_interview(uuid, uuid)                    from public, anon;
revoke execute on function public.admin_add_mock_interview_slot(timestamptz, integer)      from public, anon;
revoke execute on function public.admin_cancel_mock_interview_slot(uuid)                   from public, anon;
revoke execute on function public.admin_mark_meet_link_sent(uuid)                          from public, anon;
revoke execute on function public.admin_set_mock_interview_status(uuid, text)              from public, anon;

-- 2. Admin status changes only apply to a booked interview.
--    Previously any row (pending/paid) could be completed/cancelled,
--    which re-opened the pay screen for an already-paid user.
create or replace function public.admin_set_mock_interview_status(p_booking_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if p_status not in ('completed', 'no_show', 'cancelled') then
    raise exception 'Invalid status.';
  end if;
  update public.mock_interview_bookings
    set status = p_status, updated_at = now()
    where id = p_booking_id and status = 'booked';
  if not found then
    raise exception 'Only a booked interview can be updated.';
  end if;
end;
$$;

-- 3. Marking the link as sent requires a saved Meet link on a booked row.
create or replace function public.admin_mark_meet_link_sent(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  update public.mock_interview_bookings
    set meet_link_sent = true, updated_at = now()
    where id = p_booking_id and status = 'booked' and meet_link is not null;
  if not found then
    raise exception 'Save a Meet link first (booking must be in booked status).';
  end if;
end;
$$;

-- 4. Overlap guard: one interviewer, so no two booked interviews within an hour.
create or replace function public._mock_interview_overlaps(p_start timestamptz, p_exclude uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mock_interview_bookings
    where status = 'booked'
      and id <> p_exclude
      and coalesce(slot_start, (select start_time from public.mock_interview_slots s where s.id = slot_id)) is not null
      and coalesce(slot_start, (select start_time from public.mock_interview_slots s where s.id = slot_id))
            > p_start - interval '1 hour'
      and coalesce(slot_start, (select start_time from public.mock_interview_slots s where s.id = slot_id))
            < p_start + interval '1 hour'
  );
$$;
revoke execute on function public._mock_interview_overlaps(timestamptz, uuid) from public, anon, authenticated;

create or replace function public.book_mock_interview_time(
  p_booking_id uuid, p_start timestamptz, p_timezone text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  _b record;
  _name text;
begin
  select * into _b from public.mock_interview_bookings where id = p_booking_id for update;
  if _b is null or _b.user_id <> auth.uid() then
    raise exception 'Booking not found.';
  end if;
  if _b.status <> 'paid' then
    raise exception 'This booking cannot be scheduled right now.';
  end if;
  perform public._validate_mock_interview_start(p_start);
  perform pg_advisory_xact_lock(hashtext('mock_interview_booking'));
  if public._mock_interview_overlaps(p_start, p_booking_id) then
    raise exception 'That time is already taken. Pick another time.';
  end if;

  update public.mock_interview_bookings
    set slot_start = p_start, slot_id = null, status = 'booked',
        user_timezone = left(p_timezone, 64), booked_at = now(), updated_at = now()
    where id = p_booking_id;

  select coalesce(full_name, 'A user') into _name from public.profiles where id = _b.user_id;
  perform public._notify_admins_mock_interview(
    'New mock interview booked',
    _name || ' booked a mock interview for ' ||
      to_char(p_start at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM') ||
      ' IST. Send the Meet link on WhatsApp by ' ||
      to_char((p_start - interval '24 hours') at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM') || ' IST.'
  );
end;
$$;

-- Reschedule: same overlap guard, and clear the old Meet link (it was
-- made for the old time) so admin must save a fresh one.
create or replace function public.reschedule_mock_interview_time(
  p_booking_id uuid, p_new_start timestamptz, p_timezone text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  _b record;
  _current timestamptz;
  _name text;
begin
  select * into _b from public.mock_interview_bookings where id = p_booking_id for update;
  if _b is null or _b.user_id <> auth.uid() then
    raise exception 'Booking not found.';
  end if;
  if _b.status <> 'booked' then
    raise exception 'This booking cannot be rescheduled.';
  end if;

  _current := coalesce(
    _b.slot_start,
    (select start_time from public.mock_interview_slots where id = _b.slot_id)
  );
  if _current is null or _current - now() < interval '24 hours' then
    raise exception 'Slots can only be changed more than 24 hours before the booked time.';
  end if;
  perform public._validate_mock_interview_start(p_new_start);
  perform pg_advisory_xact_lock(hashtext('mock_interview_booking'));
  if public._mock_interview_overlaps(p_new_start, p_booking_id) then
    raise exception 'That time is already taken. Pick another time.';
  end if;

  if _b.slot_id is not null then
    update public.mock_interview_slots set status = 'open' where id = _b.slot_id;
  end if;

  update public.mock_interview_bookings
    set slot_start = p_new_start, slot_id = null, meet_link_sent = false, meet_link = null,
        user_timezone = coalesce(left(p_timezone, 64), user_timezone),
        reschedule_count = reschedule_count + 1, updated_at = now()
    where id = p_booking_id;

  select coalesce(full_name, 'A user') into _name from public.profiles where id = _b.user_id;
  perform public._notify_admins_mock_interview(
    'Mock interview rescheduled',
    _name || ' moved their mock interview to ' ||
      to_char(p_new_start at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM') ||
      ' IST. Send a new Meet link by ' ||
      to_char((p_new_start - interval '24 hours') at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM') || ' IST.'
  );
end;
$$;

revoke execute on function public.book_mock_interview_time(uuid, timestamptz, text)       from public, anon;
revoke execute on function public.reschedule_mock_interview_time(uuid, timestamptz, text) from public, anon;
grant  execute on function public.book_mock_interview_time(uuid, timestamptz, text)       to authenticated;
grant  execute on function public.reschedule_mock_interview_time(uuid, timestamptz, text) to authenticated;

-- 5. Webhook event dedupe by Razorpay's event id.
alter table public.razorpay_webhook_events add column if not exists event_id text;
create unique index if not exists razorpay_webhook_events_event_id_uidx
  on public.razorpay_webhook_events (event_id) where event_id is not null;
