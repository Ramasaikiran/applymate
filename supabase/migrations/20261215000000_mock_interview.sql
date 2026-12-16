-- ================================================================
-- Mock Interview feature: one-time paid (₹99 India / $10 intl, plus
-- a non-refundable processing fee of 3% India / 5% international —
-- not GST, ApplyMate is not GST-registered). Payment happens first;
-- the user then books an open slot. Reschedule is allowed but only
-- more than 24 hours before the booked slot's start time, enforced
-- here server-side, never trusted from the client.
--
-- Deliberately a separate table, not `subscriptions`: this isn't a
-- plan with duration_days/pricing_country semantics, and keeping it
-- separate means the existing request-refund flow (which keys off
-- subscriptions.razorpay_order_id) can't accidentally touch these
-- orders. Mock interviews are non-refundable by policy.
-- ================================================================

create table if not exists public.mock_interview_slots (
  id               uuid primary key default gen_random_uuid(),
  start_time       timestamptz not null,
  duration_minutes integer not null default 30,
  status           text not null default 'open'
                     check (status in ('open', 'booked', 'cancelled')),
  created_by       uuid references public.profiles(id),
  created_at       timestamptz not null default now()
);

create index if not exists mock_interview_slots_open_idx
  on public.mock_interview_slots (start_time)
  where status = 'open';

create table if not exists public.mock_interview_bookings (
  id                  uuid primary key default gen_random_uuid(),
  user_id             uuid not null references auth.users(id) on delete cascade,
  slot_id             uuid references public.mock_interview_slots(id),
  currency            text not null,
  base_amount_minor   integer not null,
  fee_pct             numeric not null,
  fee_amount_minor    integer not null,
  total_amount_minor  integer not null,
  razorpay_order_id   text unique,
  razorpay_payment_id text,
  status              text not null default 'pending'
                         check (status in ('pending', 'paid', 'booked', 'completed', 'cancelled', 'no_show')),
  meet_link_sent      boolean not null default false,
  reschedule_count    integer not null default 0,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

create index if not exists mock_interview_bookings_user_idx
  on public.mock_interview_bookings (user_id);

alter table public.mock_interview_slots enable row level security;
alter table public.mock_interview_bookings enable row level security;

-- Anyone signed in can see open, future slots to pick from. No other
-- select/insert/update policy on slots — all writes go through the
-- SECURITY DEFINER functions below.
drop policy if exists "view open future slots" on public.mock_interview_slots;
create policy "view open future slots"
  on public.mock_interview_slots for select
  using (status = 'open' and start_time > now());

drop policy if exists "admins view all slots" on public.mock_interview_slots;
create policy "admins view all slots"
  on public.mock_interview_slots for select
  using (public.is_admin());

drop policy if exists "users view own bookings" on public.mock_interview_bookings;
create policy "users view own bookings"
  on public.mock_interview_bookings for select
  using (auth.uid() = user_id);

drop policy if exists "admins view all bookings" on public.mock_interview_bookings;
create policy "admins view all bookings"
  on public.mock_interview_bookings for select
  using (public.is_admin());

-- Booking a slot: only the booking's own user, only once payment has
-- gone through, and only an open slot. Row-locked so two tabs can't
-- both win the same slot.
create or replace function public.book_mock_interview_slot(p_booking_id uuid, p_slot_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  _booking record;
  _slot    record;
begin
  select * into _booking from public.mock_interview_bookings
    where id = p_booking_id for update;

  if _booking is null or _booking.user_id <> auth.uid() then
    raise exception 'Booking not found.';
  end if;
  if _booking.status <> 'paid' then
    raise exception 'This booking cannot be scheduled right now.';
  end if;

  select * into _slot from public.mock_interview_slots
    where id = p_slot_id for update;

  if _slot is null or _slot.status <> 'open' or _slot.start_time <= now() then
    raise exception 'That slot is no longer available. Pick another.';
  end if;

  update public.mock_interview_slots set status = 'booked' where id = p_slot_id;
  update public.mock_interview_bookings
    set slot_id = p_slot_id, status = 'booked', updated_at = now()
    where id = p_booking_id;
end;
$$;

-- Reschedule: only the booking's own user, only a currently-booked
-- booking, only if the CURRENT slot is still more than 24 hours out,
-- and only onto another open slot. 24-hour rule is enforced here —
-- never trust a client-side check for this.
create or replace function public.reschedule_mock_interview(p_booking_id uuid, p_new_slot_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  _booking   record;
  _old_slot  record;
  _new_slot  record;
begin
  select * into _booking from public.mock_interview_bookings
    where id = p_booking_id for update;

  if _booking is null or _booking.user_id <> auth.uid() then
    raise exception 'Booking not found.';
  end if;
  if _booking.status <> 'booked' or _booking.slot_id is null then
    raise exception 'This booking cannot be rescheduled.';
  end if;

  select * into _old_slot from public.mock_interview_slots
    where id = _booking.slot_id for update;

  if _old_slot.start_time - now() < interval '24 hours' then
    raise exception 'Slots can only be changed more than 24 hours before the booked time.';
  end if;

  select * into _new_slot from public.mock_interview_slots
    where id = p_new_slot_id for update;

  if _new_slot is null or _new_slot.status <> 'open' or _new_slot.start_time <= now() then
    raise exception 'That slot is no longer available. Pick another.';
  end if;

  update public.mock_interview_slots set status = 'open' where id = _old_slot.id;
  update public.mock_interview_slots set status = 'booked' where id = _new_slot.id;
  update public.mock_interview_bookings
    set slot_id = p_new_slot_id, reschedule_count = reschedule_count + 1, updated_at = now()
    where id = p_booking_id;
end;
$$;

-- Admin: add an available slot.
create or replace function public.admin_add_mock_interview_slot(p_start_time timestamptz, p_duration_minutes integer default 30)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  _id uuid;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  insert into public.mock_interview_slots (start_time, duration_minutes, created_by)
    values (p_start_time, p_duration_minutes, auth.uid())
    returning id into _id;
  return _id;
end;
$$;

-- Admin: cancel a slot that hasn't been booked yet.
create or replace function public.admin_cancel_mock_interview_slot(p_slot_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  update public.mock_interview_slots
    set status = 'cancelled'
    where id = p_slot_id and status = 'open';
end;
$$;

-- Admin: mark that the Meet link has been sent (manual WhatsApp send
-- by the team; this just tracks that it happened).
create or replace function public.admin_mark_meet_link_sent(p_booking_id uuid)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  update public.mock_interview_bookings
    set meet_link_sent = true, updated_at = now()
    where id = p_booking_id;
end;
$$;

-- Admin: set a booking's final outcome after the interview.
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
    where id = p_booking_id;
end;
$$;

grant execute on function public.book_mock_interview_slot(uuid, uuid) to authenticated;
grant execute on function public.reschedule_mock_interview(uuid, uuid) to authenticated;
grant execute on function public.admin_add_mock_interview_slot(timestamptz, integer) to authenticated;
grant execute on function public.admin_cancel_mock_interview_slot(uuid) to authenticated;
grant execute on function public.admin_mark_meet_link_sent(uuid) to authenticated;
grant execute on function public.admin_set_mock_interview_status(uuid, text) to authenticated;
