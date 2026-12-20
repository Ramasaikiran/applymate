-- Enforce session hours (Mon-Sat, 10:00-20:00 IST / last start 19:00 IST)
-- and cross-session overlap checks on Resume Review bookings, and share a single
-- advisory lock across Mock Interview and Resume Review scheduling.
create or replace function public.book_resume_review_time(
  p_order_id uuid, p_start timestamptz, p_phone text, p_timezone text,
  p_expected_start timestamptz default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  _o public.resume_review_orders%rowtype;
begin
  if auth.uid() is null then raise exception 'Sign in to book your session.'; end if;
  select * into _o from public.resume_review_orders where id = p_order_id for update;
  if not found or _o.user_id is distinct from auth.uid() then
    raise exception 'Order not found.';
  end if;
  if _o.status <> 'paid' then raise exception 'Only a paid review can be scheduled.'; end if;
  if _o.slot_start is distinct from p_expected_start then
    raise exception 'This booking changed. Refresh the page and try again.';
  end if;
  if _o.slot_start is not null and _o.slot_start <= now() + interval '24 hours' then
    raise exception 'Session details can only be changed more than 24 hours before the booked time.';
  end if;
  if p_start is null or not isfinite(p_start) or p_start < now() + interval '24 hours'
      or p_start > now() + interval '60 days' then
    raise exception 'Choose a time at least 24 hours ahead and within the next 60 days.';
  end if;
  perform public._validate_mock_interview_start(p_start);
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Enter a valid WhatsApp number including country code.';
  end if;
  if p_timezone is null or not exists(select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'Choose a valid time zone.';
  end if;

  perform pg_advisory_xact_lock(hashtext('session_booking'));
  if public._session_overlaps(p_start, null, p_order_id) then
    raise exception 'That time is already taken. Pick another time.';
  end if;

  update public.resume_review_orders set
    slot_start = p_start, contact_phone = p_phone, user_timezone = p_timezone,
    booked_at = now(), meet_link = null, meet_link_sent_at = null, updated_at = now()
    where id = p_order_id;
  perform public._notify_admins_resume_review(
    case when _o.slot_start is null then 'Resume review booked' else 'Resume review rescheduled' end,
    'Session: ' || to_char(p_start at time zone 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') ||
    ' IST. Send the Google Meet link on WhatsApp by ' ||
    to_char((p_start - interval '24 hours') at time zone 'Asia/Kolkata', 'DD Mon YYYY HH24:MI') || ' IST.'
  );
end;
$$;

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
  perform pg_advisory_xact_lock(hashtext('session_booking'));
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
  perform pg_advisory_xact_lock(hashtext('session_booking'));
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

revoke all on function public.book_resume_review_time(uuid, timestamptz, text, text, timestamptz) from public, anon;
revoke all on function public.book_mock_interview_time(uuid, timestamptz, text) from public, anon;
revoke all on function public.reschedule_mock_interview_time(uuid, timestamptz, text) from public, anon;
grant execute on function public.book_resume_review_time(uuid, timestamptz, text, text, timestamptz) to authenticated;
grant execute on function public.book_mock_interview_time(uuid, timestamptz, text) to authenticated;
grant execute on function public.reschedule_mock_interview_time(uuid, timestamptz, text) to authenticated;
