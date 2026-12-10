-- Before reached_assessment existed, assessment-then-rejected history
-- was overwritten and can't be recovered from job_applications rows.
-- Rather than fabricate fake rows to "catch up" a user's count, this
-- adds an explicit, labeled manual adjustment an admin can set when
-- they know (from memory, outside records, etc.) that a user had N
-- assessments before tracking started. It's added on top of the real
-- row-based count, never replaces it.
alter table public.profiles
  add column if not exists assessment_pretracking_adjustment integer not null default 0;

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
    'assessments',         (select count(*) from public.job_applications where user_id = p_user_id and reached_assessment)
                            + (select coalesce(assessment_pretracking_adjustment, 0) from public.profiles where id = p_user_id),
    'interviews',          (select count(*) from public.job_applications where user_id = p_user_id and status in ('interview','hr_round')),
    'rejections',          (select count(*) from public.job_applications where user_id = p_user_id and status = 'rejected'),
    'offers',              (select count(*) from public.job_applications where user_id = p_user_id and status in ('offer','joined','hired'))
  ) into result;
  return result;
end;
$$;
