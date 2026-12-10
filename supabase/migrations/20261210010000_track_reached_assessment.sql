-- Once an application reaches the assessment stage, it should keep
-- counting as an assessment even if it's later marked rejected — the
-- final outcome shouldn't erase that it got there. reached_assessment
-- is set true the moment status first becomes 'assessment' or
-- 'shortlisted', and a status change afterwards never resets it back
-- to false.

alter table public.job_applications
  add column if not exists reached_assessment boolean not null default false;

-- Backfill: anything currently sitting at assessment/shortlisted has,
-- by definition, reached assessment.
update public.job_applications
  set reached_assessment = true
  where status in ('assessment','shortlisted') and not reached_assessment;

create or replace function public.mark_reached_assessment()
returns trigger language plpgsql as $$
begin
  if new.status in ('assessment','shortlisted') then
    new.reached_assessment := true;
  elsif tg_op = 'UPDATE' then
    -- Never clear it once set, whatever the new status is.
    new.reached_assessment := old.reached_assessment;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_mark_reached_assessment on public.job_applications;
create trigger trg_mark_reached_assessment
  before insert or update of status on public.job_applications
  for each row execute function public.mark_reached_assessment();

-- Assessments stat now counts anything that ever reached assessment,
-- not just applications currently sitting at that status.
create or replace function public.get_user_app_stats(p_user_id uuid)
returns json language plpgsql security definer set search_path = public as $$
declare
  result json;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'Forbidden' using errcode = '42501';
  end if;

  select json_build_object(
    'total_applications', (select count(*) from public.job_applications where user_id = p_user_id),
    'assessments',         (select count(*) from public.job_applications where user_id = p_user_id and reached_assessment),
    'interviews',          (select count(*) from public.job_applications where user_id = p_user_id and status in ('interview','hr_round')),
    'rejections',          (select count(*) from public.job_applications where user_id = p_user_id and status = 'rejected'),
    'offers',              (select count(*) from public.job_applications where user_id = p_user_id and status in ('offer','joined','hired'))
  ) into result;
  return result;
end;
$$;
