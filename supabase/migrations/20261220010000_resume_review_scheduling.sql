-- Keep payment status 'paid' until reviewed; scheduling is additive so existing
-- paid orders and payment verification/webhook handlers remain compatible.
alter table public.resume_review_orders
  add column if not exists slot_start timestamptz,
  add column if not exists user_timezone text,
  add column if not exists contact_phone text,
  add column if not exists booked_at timestamptz,
  add column if not exists meet_link text,
  add column if not exists meet_link_sent_at timestamptz;

create index if not exists resume_review_schedule_idx
  on public.resume_review_orders(slot_start) where status = 'paid';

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
  if p_phone is null or p_phone !~ '^\+[1-9][0-9]{7,14}$' then
    raise exception 'Enter a valid WhatsApp number including country code.';
  end if;
  if p_timezone is null or not exists(select 1 from pg_timezone_names where name = p_timezone) then
    raise exception 'Choose a valid time zone.';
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

create or replace function public.admin_save_resume_review_meet_link(
  p_order_id uuid, p_link text, p_expected_start timestamptz
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'Not authorized.'; end if;
  if p_link is null or trim(p_link) !~ '^https://meet\.google\.com/[a-z]{3}-[a-z]{4}-[a-z]{3}$' then
    raise exception 'Enter a Google Meet link such as https://meet.google.com/abc-defg-hij.';
  end if;
  update public.resume_review_orders set
    meet_link_sent_at = case when meet_link = trim(p_link) then meet_link_sent_at else null end,
    meet_link = trim(p_link), updated_at = now()
    where id = p_order_id and status = 'paid' and slot_start = p_expected_start;
  if not found then raise exception 'Booking changed or is not scheduled. Refresh and try again.'; end if;
end;
$$;

-- Explicit acknowledgement only: opening WhatsApp does not prove delivery.
create or replace function public.admin_mark_resume_review_link_sent(
  p_order_id uuid, p_expected_start timestamptz, p_expected_link text,
  p_expected_phone text
) returns void language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null or public.is_admin() is not true then raise exception 'Not authorized.'; end if;
  update public.resume_review_orders set meet_link_sent_at = now(), updated_at = now()
    where id = p_order_id and status = 'paid' and slot_start = p_expected_start
      and meet_link = p_expected_link and contact_phone = p_expected_phone
      and meet_link is not null and contact_phone is not null;
  if not found then raise exception 'Booking or Meet link changed. Refresh before marking it sent.'; end if;
end;
$$;

revoke all on function public.book_resume_review_time(uuid, timestamptz, text, text, timestamptz) from public, anon;
revoke all on function public.admin_save_resume_review_meet_link(uuid, text, timestamptz) from public, anon;
revoke all on function public.admin_mark_resume_review_link_sent(uuid, timestamptz, text, text) from public, anon;
grant execute on function public.book_resume_review_time(uuid, timestamptz, text, text, timestamptz) to authenticated;
grant execute on function public.admin_save_resume_review_meet_link(uuid, text, timestamptz) to authenticated;
grant execute on function public.admin_mark_resume_review_link_sent(uuid, timestamptz, text, text) to authenticated;
