-- Bug: get_eligible_jobs() never checked years of experience against a
-- job's required_experience_min/max, and never excluded internship
-- job_type for experienced professionals. Result: a user with, say, 14
-- years of experience could be shown internship roles meant for freshers.
--
-- Fix: pull years_experience from professional_details (professionals)
-- and treat a user with no professional_details row (students/freshers)
-- as 0 years. Then:
--   1. Enforce required_experience_min/max as a real range check.
--   2. Hard-exclude job_type = 'internship' once a user has more than
--      1 year of experience, even if an admin forgot to cap that job's
--      required_experience_max (defense in depth).

create or replace function public.get_eligible_jobs()
returns setof public.jobs language plpgsql security definer set search_path = public as $$
declare
  v_plan text;
  v_active boolean;
  v_passout_year int;
  v_years_experience numeric;
begin
  select s.plan,
         (s.status = 'active' and (s.plan = 'free' or s.ends_at > now()))
    into v_plan, v_active
  from public.subscriptions s
  where s.user_id = auth.uid()
  order by s.ends_at desc nulls last
  limit 1;

  if v_plan is null then
    v_plan := 'free';
    v_active := true;
  end if;

  if not coalesce(v_active, false) then
    return;
  end if;

  select sd.passout_year into v_passout_year
  from public.student_details sd
  where sd.id = auth.uid();

  select pd.years_experience into v_years_experience
  from public.professional_details pd
  where pd.id = auth.uid();

  v_years_experience := coalesce(v_years_experience, 0);

  return query
    select * from public.jobs j
    where j.status = 'published'
      and v_plan = any(j.plan_visibility)
      and (j.last_date is null or j.last_date >= current_date)
      and (
        j.graduation_years is null
        or array_length(j.graduation_years, 1) is null
        or v_passout_year = any(j.graduation_years)
      )
      and v_years_experience >= coalesce(j.required_experience_min, 0)
      and (j.required_experience_max is null or v_years_experience <= j.required_experience_max)
      and (j.job_type <> 'internship' or v_years_experience <= 1)
    order by j.posted_at desc;
end;
$$;

select 'Experience-level job matching fixed ✓' as status;
