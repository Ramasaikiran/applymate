-- Real hole: get_eligible_jobs() returns `setof public.jobs`, i.e. the
-- FULL row, apply_url included, the moment the dashboard loads the job
-- list -- before View JD is ever clicked. record_jd_view()'s quota
-- check is pointless if the link is already sitting in the browser's
-- memory / network response. Anyone with devtools can read
-- job.apply_url straight off the initial fetch and open it directly,
-- never calling record_jd_view, never consuming quota. Unlimited free
-- applications.
--
-- Fix: never send the real apply_url in the job list. Replace it with
-- a non-null placeholder ('#') so the frontend still knows a link
-- exists (to show the View JD button) without knowing where it goes.
-- The real URL is only ever returned by record_jd_view(), after the
-- quota check passes.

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
    select (jsonb_populate_record(
      null::public.jobs,
      to_jsonb(j) || jsonb_build_object(
        'apply_url', case when j.apply_url is not null then '#' else null end
      )
    )).*
    from public.jobs j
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
