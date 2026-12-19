-- ================================================================
-- Audit fixes (idempotent).
-- 1. Supabase grants EXECUTE on public functions to anon/authenticated
--    directly, so "revoke ... from public" alone leaves them callable.
-- 2. admin_complete_resume_review must fail loudly when nothing updates.
-- 3. rate_limits had no RLS and check_rate_limit was callable by clients.
-- ================================================================

-- 1. Internal notifier: only the service role (edge functions) may call it.
revoke execute on function public._notify_admins_resume_review(text, text) from public, anon, authenticated;
revoke execute on function public.admin_complete_resume_review(uuid, text, text) from public, anon;
grant  execute on function public.admin_complete_resume_review(uuid, text, text) to authenticated;

-- 2. Raise when the order is not in 'paid' status.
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
  if not found then
    raise exception 'Only a paid order can be marked reviewed.';
  end if;
end;
$$;
revoke all on function public.admin_complete_resume_review(uuid, text, text) from public, anon;
grant execute on function public.admin_complete_resume_review(uuid, text, text) to authenticated;

-- 3. Rate limiting is server-side only (edge functions use the service role,
--    which bypasses RLS and keeps EXECUTE).
alter table public.rate_limits enable row level security;
revoke all on public.rate_limits from anon, authenticated;
revoke execute on function public.check_rate_limit(text, text, integer, integer) from public, anon, authenticated;
