-- Mock Interview bookings didn't collect contact info directly — they
-- relied on profiles.email/mobile_number, which can be empty for a
-- user who hasn't completed onboarding yet (onboarding isn't required
-- before /mock-interview). Collect it explicitly at checkout instead,
-- so the team always has a way to reach the person regardless of
-- profile completeness. Nullable at the column level (existing rows,
-- if any, shouldn't break the migration); required at the edge
-- function, which is where it actually matters.
alter table public.mock_interview_bookings
  add column if not exists contact_email text,
  add column if not exists contact_phone text;
