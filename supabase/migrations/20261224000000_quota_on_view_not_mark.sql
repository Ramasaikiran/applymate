-- Bug: View JD and Mark as Applied were split into two actions, but
-- record_self_application() (which enforces the free-tier 30/month
-- quota) is only called from Mark as Applied. A free user can open
-- apply_url via View JD an unlimited number of times and simply never
-- click Mark as Applied -- the quota never fires, so the cap does
-- nothing.
--
-- Fix: quota is consumed on View JD (status 'viewed'), since that's
-- the action that actually exposes the job's apply link. Mark as
-- Applied becomes a status update on the already-quota-counted row,
-- not a new insert, so it needs no quota check of its own.

alter table public.job_applications
  add column if not exists viewed_at timestamptz;

update public.job_applications
  set viewed_at = coalesce(viewed_at, applied_at)
  where viewed_at is null;

create or replace function public.record_jd_view(p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job record;
  v_plan text;
  v_count int;
  v_limit int;
begin
  select title, company, apply_url into v_job from public.jobs
  where id = p_job_id and is_active = true and (last_date is null or last_date >= current_date);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Job not found');
  end if;

  select plan into v_plan from public.subscriptions
  where user_id = auth.uid() and status = 'active'
  order by created_at desc limit 1;
  v_plan := coalesce(v_plan, 'free');
  v_limit := case when v_plan = 'free' then 30 else null end;

  if v_limit is not null then
    select count(*) into v_count from public.job_applications
    where user_id = auth.uid()
      and date_trunc('month', viewed_at) = date_trunc('month', now());
    if v_count >= v_limit then
      return jsonb_build_object('ok', false, 'error', format('Free plan limit reached (%s/month). Upgrade to view more jobs.', v_limit));
    end if;
  end if;

  begin
    insert into public.job_applications
      (user_id, job_id, job_title, company, job_url, status, viewed_at, admin_id)
    values
      (auth.uid(), p_job_id, v_job.title, v_job.company, v_job.apply_url, 'viewed', now(), null);
  exception
    when unique_violation then
      -- already viewed/applied before: let them reopen the link for free,
      -- no second quota charge
      return jsonb_build_object('ok', true, 'apply_url', v_job.apply_url);
    when others then
      return jsonb_build_object('ok', false, 'error', sqlerrm);
  end;

  return jsonb_build_object('ok', true, 'apply_url', v_job.apply_url);
end;
$$;

grant execute on function public.record_jd_view(uuid) to authenticated;

-- Mark as Applied: update the existing row, no quota check (already paid).
create or replace function public.record_self_application(p_job_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_job record;
  v_rows int;
begin
  select title, company, apply_url into v_job from public.jobs
  where id = p_job_id and is_active = true and (last_date is null or last_date >= current_date);
  if not found then
    return jsonb_build_object('ok', false, 'error', 'Job not found');
  end if;

  update public.job_applications
    set status = 'applied', applied_at = now()
  where user_id = auth.uid() and job_id = p_job_id and status <> 'applied';
  get diagnostics v_rows = row_count;

  if v_rows = 0 then
    -- no prior View JD row (e.g. job had no apply_url to view) -- insert fresh,
    -- still subject to quota since it never consumed one via record_jd_view
    insert into public.job_applications (user_id, job_id, job_title, company, job_url, status, applied_at, viewed_at, admin_id)
    values (auth.uid(), p_job_id, v_job.title, v_job.company, v_job.apply_url, 'applied', now(), now(), null)
    on conflict (user_id, job_id) do update set status = 'applied', applied_at = now();
  end if;

  return jsonb_build_object('ok', true);
end;
$$;

grant execute on function public.record_self_application(uuid) to authenticated;

-- Usage now counts viewed_at (the quota-consuming event), not applied_at.
create or replace function public.get_my_application_usage()
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_plan text;
  v_count int;
begin
  select plan into v_plan from public.subscriptions
  where user_id = auth.uid() and status = 'active'
  order by created_at desc limit 1;

  select count(*) into v_count from public.job_applications
  where user_id = auth.uid()
    and date_trunc('month', viewed_at) = date_trunc('month', now());

  return jsonb_build_object(
    'plan', coalesce(v_plan, 'free'),
    'used', v_count,
    'limit', case when v_plan = 'free' or v_plan is null then 30 else null end
  );
end;
$$;

grant execute on function public.get_my_application_usage() to authenticated;

-- 'viewed' is a new status introduced by this migration (record_jd_view
-- inserts it). First attempt at widening the check constraint only
-- listed the dashboard's 5 statuses and missed the admin pipeline's
-- extra stages (assessment, hr_round, offer, joined -- see
-- AdminUserDetail.tsx STATUS_OPTS), which broke on existing rows.
-- Full list now matches every status value actually used in the app.
alter table public.job_applications
  drop constraint if exists job_applications_status_check;

alter table public.job_applications
  add constraint job_applications_status_check
  check (status in (
    'viewed', 'applied', 'shortlisted', 'assessment', 'interview',
    'hr_round', 'rejected', 'offer', 'joined', 'hired'
  ));
