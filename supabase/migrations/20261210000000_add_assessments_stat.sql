-- Adds an "assessments" count (status = assessment or shortlisted) to
-- the per-user admin stats card, alongside the existing total/interviews/
-- rejections/offers counts. Keeps the same admin-only guard as before.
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
    'assessments',         (select count(*) from public.job_applications where user_id = p_user_id and status in ('assessment','shortlisted')),
    'interviews',          (select count(*) from public.job_applications where user_id = p_user_id and status in ('interview','hr_round')),
    'rejections',          (select count(*) from public.job_applications where user_id = p_user_id and status = 'rejected'),
    'offers',              (select count(*) from public.job_applications where user_id = p_user_id and status in ('offer','joined','hired'))
  ) into result;
  return result;
end;
$$;
