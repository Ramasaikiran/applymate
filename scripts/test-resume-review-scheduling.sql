-- Run in a disposable database after the resume review migrations, never production.
-- The harness must supply auth.uid() from app.user_id and is_admin() from app.admin.
begin;
insert into auth.users(id) values ('00000000-0000-0000-0000-000000000001');
insert into public.resume_review_orders(id,user_id,currency,base_amount_minor,fee_pct,fee_amount_minor,total_amount_minor,status)
values ('00000000-0000-0000-0000-000000000002','00000000-0000-0000-0000-000000000001','INR',9900,3,297,10197,'pending');

create function pg_temp.expect_error(q text, message text) returns void language plpgsql as $$
begin
  begin execute q;
  exception when others then
    if position(message in sqlerrm) = 0 then raise exception 'Unexpected error: % (expected %)', sqlerrm, message; end if;
    return;
  end;
  raise exception 'Expected failure: %', message;
end;
$$;

select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '3 days','+919876543210','Asia/Kolkata')$q$, 'Sign in');
set local app.user_id = '00000000-0000-0000-0000-000000000003';
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '3 days','+919876543210','Asia/Kolkata')$q$, 'Order not found');
set local app.user_id = '00000000-0000-0000-0000-000000000001';
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '3 days','+919876543210','Asia/Kolkata')$q$, 'Only a paid');
update public.resume_review_orders set status='paid';
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '23 hours','+919876543210','Asia/Kolkata')$q$, '24 hours ahead');
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '61 days','+919876543210','Asia/Kolkata')$q$, '24 hours ahead');
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002','infinity','+919876543210','Asia/Kolkata')$q$, '24 hours ahead');
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '3 days','12','Asia/Kolkata')$q$, 'WhatsApp number');
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '3 days','+919876543210','bad/timezone')$q$, 'time zone');
select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '3 days','+919876543210','Asia/Kolkata');
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '4 days','+919876543210','Asia/Kolkata')$q$, 'booking changed');
select pg_temp.expect_error($q$select public.admin_save_resume_review_meet_link('00000000-0000-0000-0000-000000000002','https://meet.google.com/abc-defg-hij',now()+interval '3 days')$q$, 'Not authorized');
set local app.admin = 'true';
select pg_temp.expect_error($q$select public.admin_mark_resume_review_link_sent('00000000-0000-0000-0000-000000000002',now()+interval '3 days',null,'+919876543210')$q$, 'changed');
select public.admin_save_resume_review_meet_link('00000000-0000-0000-0000-000000000002','https://meet.google.com/abc-defg-hij',now()+interval '3 days');
select public.admin_mark_resume_review_link_sent('00000000-0000-0000-0000-000000000002',now()+interval '3 days','https://meet.google.com/abc-defg-hij','+919876543210');
select public.admin_save_resume_review_meet_link('00000000-0000-0000-0000-000000000002','https://meet.google.com/xyz-abcd-efg',now()+interval '3 days');
do $$ begin
  if exists(select 1 from public.resume_review_orders where meet_link_sent_at is not null) then raise exception 'Changed link retained sent status'; end if;
end $$;
select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '4 days','+919876543210','Asia/Kolkata',now()+interval '3 days');
do $$ begin
  if exists(select 1 from public.resume_review_orders where meet_link is not null or meet_link_sent_at is not null) then raise exception 'Reschedule retained old link'; end if;
  if has_function_privilege('anon','public.book_resume_review_time(uuid,timestamptz,text,text,timestamptz)','execute') then raise exception 'Anonymous execution allowed'; end if;
end $$;
select pg_temp.expect_error($q$select public.admin_save_resume_review_meet_link('00000000-0000-0000-0000-000000000002','https://meet.google.com/abc-defg-hij',now()+interval '3 days')$q$, 'changed');
update public.resume_review_orders set slot_start=now()+interval '24 hours';
select pg_temp.expect_error($q$select public.book_resume_review_time('00000000-0000-0000-0000-000000000002',now()+interval '4 days','+919876543210','Asia/Kolkata',now()+interval '24 hours')$q$, 'more than 24 hours');
rollback;
