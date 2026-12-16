-- ================================================================
-- Mock Interview: free-choice booking. Admin no longer creates slots.
-- After paying, the user picks ANY date and time that suits them
-- (at least 24 hours ahead, so the Meet link can go out on WhatsApp
-- 24 hours before; at most 60 days ahead). The chosen instant is stored
-- on the booking itself. Legacy slot-based bookings keep working
-- (slot_id still set for them). Everything here is additive and
-- idempotent.
-- ================================================================

alter table public.mock_interview_bookings
  add column if not exists slot_start    timestamptz,
  add column if not exists meet_link     text,
  add column if not exists user_timezone text,
  add column if not exists booked_at     timestamptz;

create index if not exists mock_interview_bookings_slot_start_idx
  on public.mock_interview_bookings (slot_start) where status = 'booked';

-- Validate a requested interview start. Server-side, never trust the client.
create or replace function public._validate_mock_interview_start(p_start timestamptz)
returns void language plpgsql stable set search_path = public as $$
begin
  if p_start is null then
    raise exception 'Pick a date and time.';
  end if;
  if extract(epoch from p_start)::bigint % 900 <> 0 then
    raise exception 'Pick a time on a 15-minute mark.';
  end if;
  if p_start < now() + interval '24 hours' then
    raise exception 'Pick a time at least 24 hours from now, so we can send your Meet link in time.';
  end if;
  if p_start > now() + interval '60 days' then
    raise exception 'Pick a date within the next 60 days.';
  end if;
end;
$$;

-- In-app alert for every admin. Never allowed to break a booking.
create or replace function public._notify_admins_mock_interview(p_title text, p_message text)
returns void language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.notifications (user_id, title, message, type)
      select id, p_title, p_message, 'mock_interview'
      from public.profiles where is_admin = true;
  exception when others then
    null;
  end;
end;
$$;

-- Book any time, once payment has gone through.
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

-- Change the time. Only while the CURRENT time is still more than 24h away.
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

  -- A legacy slot goes back on the open list.
  if _b.slot_id is not null then
    update public.mock_interview_slots set status = 'open' where id = _b.slot_id;
  end if;

  update public.mock_interview_bookings
    set slot_start = p_new_start, slot_id = null, meet_link_sent = false,
        user_timezone = coalesce(left(p_timezone, 64), user_timezone),
        reschedule_count = reschedule_count + 1, updated_at = now()
    where id = p_booking_id;

  select coalesce(full_name, 'A user') into _name from public.profiles where id = _b.user_id;
  perform public._notify_admins_mock_interview(
    'Mock interview rescheduled',
    _name || ' moved their mock interview to ' ||
      to_char(p_new_start at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM') ||
      ' IST. Send the Meet link by ' ||
      to_char((p_new_start - interval '24 hours') at time zone 'Asia/Kolkata', 'Dy DD Mon, HH12:MI AM') || ' IST.'
  );
end;
$$;

-- Admin: save the Google Meet link for a booking.
create or replace function public.admin_save_meet_link(p_booking_id uuid, p_link text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if p_link is null or p_link !~* '^https://meet\.google\.com/[a-z0-9-]+' then
    raise exception 'Enter a valid Google Meet link (https://meet.google.com/...).';
  end if;
  update public.mock_interview_bookings
    set meet_link = trim(p_link), updated_at = now()
    where id = p_booking_id;
end;
$$;

revoke all on function public._validate_mock_interview_start(timestamptz) from public;
revoke all on function public._notify_admins_mock_interview(text, text) from public;
revoke all on function public.book_mock_interview_time(uuid, timestamptz, text) from public;
revoke all on function public.reschedule_mock_interview_time(uuid, timestamptz, text) from public;
revoke all on function public.admin_save_meet_link(uuid, text) from public;
grant execute on function public.book_mock_interview_time(uuid, timestamptz, text) to authenticated;
grant execute on function public.reschedule_mock_interview_time(uuid, timestamptz, text) to authenticated;
grant execute on function public.admin_save_meet_link(uuid, text) to authenticated;
