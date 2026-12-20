-- Live sessions (Mock Interview, Resume Review) run Monday to Saturday,
-- 10:00-20:00 IST (last start 19:00). Mock Interview bookings must also
-- avoid scheduled Resume Review sessions (resume orders stay status 'paid'
-- once scheduled; see 20261220010000_resume_review_scheduling.sql).
-- Already applied to production via the Supabase connector; idempotent.
create or replace function public._validate_mock_interview_start(p_start timestamptz)
returns void language plpgsql stable set search_path = public as $$
declare
  _ist timestamp;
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
  _ist := p_start at time zone 'Asia/Kolkata';
  if extract(isodow from _ist) = 7 then
    raise exception 'Sessions run Monday to Saturday. Pick another day.';
  end if;
  if _ist::time < time '10:00' or _ist::time > time '19:00' then
    raise exception 'Sessions start between 10:00 AM and 7:00 PM IST. Pick a time in that window.';
  end if;
end;
$$;

create or replace function public._session_overlaps(
  p_start timestamptz, p_exclude_mock uuid, p_exclude_resume uuid
) returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.mock_interview_bookings m
    where m.status = 'booked'
      and (p_exclude_mock is null or m.id <> p_exclude_mock)
      and coalesce(m.slot_start, (select start_time from public.mock_interview_slots s where s.id = m.slot_id)) is not null
      and coalesce(m.slot_start, (select start_time from public.mock_interview_slots s where s.id = m.slot_id)) > p_start - interval '1 hour'
      and coalesce(m.slot_start, (select start_time from public.mock_interview_slots s where s.id = m.slot_id)) < p_start + interval '1 hour'
  ) or exists (
    select 1 from public.resume_review_orders r
    where r.status = 'paid' and r.slot_start is not null
      and (p_exclude_resume is null or r.id <> p_exclude_resume)
      and r.slot_start > p_start - interval '1 hour'
      and r.slot_start < p_start + interval '1 hour'
  );
$$;
revoke execute on function public._session_overlaps(timestamptz, uuid, uuid) from public, anon, authenticated;

create or replace function public._mock_interview_overlaps(p_start timestamptz, p_exclude uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public._session_overlaps(p_start, p_exclude, null);
$$;
revoke execute on function public._mock_interview_overlaps(timestamptz, uuid) from public, anon, authenticated;
