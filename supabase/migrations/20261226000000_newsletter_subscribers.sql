-- Newsletter subscribers captured from the landing page footer.
create table if not exists public.newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique check (email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$' and length(email) <= 254),
  source     text not null default 'landing_footer',
  created_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;

drop policy if exists "anyone can subscribe to newsletter" on public.newsletter_subscribers;
create policy "anyone can subscribe to newsletter"
  on public.newsletter_subscribers for insert
  to anon, authenticated
  with check (true);

drop policy if exists "admins view newsletter subscribers" on public.newsletter_subscribers;
create policy "admins view newsletter subscribers"
  on public.newsletter_subscribers for select
  to authenticated
  using (public.is_admin());

revoke update, delete on public.newsletter_subscribers from anon, authenticated;
grant insert on public.newsletter_subscribers to anon, authenticated;
grant select on public.newsletter_subscribers to authenticated;
