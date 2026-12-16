-- Mock Interview is a one-hour session, not 30 minutes. Fix the
-- column default and the admin RPC's default parameter so a slot
-- added without an explicit duration still comes out right.
alter table public.mock_interview_slots
  alter column duration_minutes set default 60;

create or replace function public.admin_add_mock_interview_slot(p_start_time timestamptz, p_duration_minutes integer default 60)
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
