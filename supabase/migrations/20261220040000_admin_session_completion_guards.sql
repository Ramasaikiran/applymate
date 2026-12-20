-- Prevent admins from marking a Resume Review or Mock Interview completed
-- before its scheduled session date/time has arrived.
create or replace function public.admin_complete_resume_review(
  p_order_id uuid, p_feedback_notes text, p_feedback_file_url text default null
) returns void language plpgsql security definer set search_path = public as $$
declare
  _o public.resume_review_orders%rowtype;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if p_feedback_notes is null or length(trim(p_feedback_notes)) = 0 then
    raise exception 'Enter feedback notes before marking this reviewed.';
  end if;
  select * into _o from public.resume_review_orders where id = p_order_id for update;
  if not found or _o.status <> 'paid' then
    raise exception 'Only a paid order can be marked reviewed.';
  end if;
  if _o.slot_start is null or _o.slot_start > now() then
    raise exception 'Session cannot be marked reviewed before its scheduled date and time.';
  end if;
  update public.resume_review_orders
    set status = 'reviewed', feedback_notes = trim(p_feedback_notes),
        feedback_file_url = p_feedback_file_url, reviewed_at = now(), updated_at = now()
    where id = p_order_id;
end;
$$;
revoke all on function public.admin_complete_resume_review(uuid, text, text) from public, anon;
grant execute on function public.admin_complete_resume_review(uuid, text, text) to authenticated;

create or replace function public.admin_set_mock_interview_status(p_booking_id uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
declare
  _b public.mock_interview_bookings%rowtype;
  _when timestamptz;
begin
  if not public.is_admin() then
    raise exception 'Not authorized.';
  end if;
  if p_status not in ('completed', 'no_show', 'cancelled') then
    raise exception 'Invalid status.';
  end if;
  select * into _b from public.mock_interview_bookings where id = p_booking_id for update;
  if not found or _b.status <> 'booked' then
    raise exception 'Only a booked interview can be updated.';
  end if;
  if p_status in ('completed', 'no_show') then
    _when := coalesce(
      _b.slot_start,
      (select start_time from public.mock_interview_slots where id = _b.slot_id)
    );
    if _when is null or _when > now() then
      raise exception 'Interview cannot be marked % before its scheduled date and time.', p_status;
    end if;
  end if;
  update public.mock_interview_bookings
    set status = p_status, updated_at = now()
    where id = p_booking_id;
end;
$$;
revoke all on function public.admin_set_mock_interview_status(uuid, text) from public, anon;
grant execute on function public.admin_set_mock_interview_status(uuid, text) to authenticated;
