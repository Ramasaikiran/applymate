-- ================================================================
-- Resume Review feature: one-time paid (₹99 India / $10 intl, plus
-- a non-refundable processing fee of 3% India / 5% international —
-- same pricing model as Mock Interview, not GST, ApplyMate is not
-- GST-registered). Payment happens first; the resume reviewed is
-- whatever is on the user's profile (student_details/professional_details
-- resume_url) at checkout time. Admin leaves written feedback and,
-- optionally, an annotated file.
--
-- Deliberately a separate table, not `subscriptions` or
-- `mock_interview_bookings`: own lifecycle, own non-refundable policy.
-- ================================================================

create table if not exists public.resume_review_orders (
  id                   uuid primary key default gen_random_uuid(),
  user_id              uuid not null references auth.users(id) on delete cascade,
  resume_url           text,
  currency             text not null,
  base_amount_minor    integer not null,
  fee_pct              numeric not null,
  fee_amount_minor     integer not null,
  total_amount_minor   integer not null,
  razorpay_order_id    text unique,
  razorpay_payment_id  text,
  contact_email        text,
  status               text not null default 'pending'
                          check (status in ('pending', 'paid', 'reviewed', 'cancelled')),
  feedback_notes       text,
  feedback_file_url    text,
  reviewed_at          timestamptz,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now()
);

create index if not exists resume_review_orders_user_idx
  on public.resume_review_orders (user_id);
create index if not exists resume_review_orders_status_idx
  on public.resume_review_orders (status) where status = 'paid';

alter table public.resume_review_orders enable row level security;

drop policy if exists "users view own resume reviews" on public.resume_review_orders;
create policy "users view own resume reviews"
  on public.resume_review_orders for select
  using (auth.uid() = user_id);

drop policy if exists "admins view all resume reviews" on public.resume_review_orders;
create policy "admins view all resume reviews"
  on public.resume_review_orders for select
  using (public.is_admin());

-- In-app alert for every admin. Never allowed to break an order.
create or replace function public._notify_admins_resume_review(p_title text, p_message text)
returns void language plpgsql security definer set search_path = public as $$
begin
  begin
    insert into public.notifications (user_id, title, message, type)
      select id, p_title, p_message, 'resume_review'
      from public.profiles where is_admin = true;
  exception when others then
    null;
  end;
end;
$$;

-- Admin: attach written feedback (and optionally a feedback file) and
-- mark the order reviewed.
create or replace function public.admin_complete_resume_review(
  p_order_id uuid, p_feedback_notes text, p_feedback_file_url text default null
) returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if p_feedback_notes is null or length(trim(p_feedback_notes)) = 0 then
    raise exception 'Enter feedback notes before marking this reviewed.';
  end if;
  update public.resume_review_orders
    set status = 'reviewed', feedback_notes = trim(p_feedback_notes),
        feedback_file_url = p_feedback_file_url, reviewed_at = now(), updated_at = now()
    where id = p_order_id and status = 'paid';
end;
$$;

revoke all on function public._notify_admins_resume_review(text, text) from public;
revoke all on function public.admin_complete_resume_review(uuid, text, text) from public;
grant execute on function public.admin_complete_resume_review(uuid, text, text) to authenticated;

-- Admins upload the annotated/feedback file into the SAME 'resumes'
-- bucket, under the reviewed user's own folder (so the existing "Users
-- read own resume" policy lets that user read it back, no separate
-- bucket or policy needed for them). The existing insert policy only
-- lets a user upload under their own folder; this adds the admin path.
drop policy if exists "Admins upload any resume" on storage.objects;
create policy "Admins upload any resume"
  on storage.objects for insert
  with check (bucket_id = 'resumes' and public.is_admin());
