-- Security test for the newsletter, messages and blocking. Undoes everything at the end.
begin;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'ZZ_a@example.com', now(), '{"username":"zz_test_user_a"}'),
  ('00000000-0000-4000-8000-00000000000b', 'zz_b@example.com', now(), '{"username":"zz_test_user_b"}'),
  ('00000000-0000-4000-8000-00000000000c', 'zz_c@example.com', null,  '{"username":"zz_test_user_c"}');
create function pg_temp.act_as(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true),
         set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $$;
grant execute on function pg_temp.act_as(text) to authenticated;

set local role anon;
do $$ begin
  begin perform public.set_newsletter(true, 'en'); raise exception 'visitor can subscribe';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.newsletter_subscribers; raise exception 'visitor can read the list';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.user_blocks; raise exception 'visitor can read blocks';
  exception when insufficient_privilege then null; end;
end $$;

set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
do $$ begin
  begin perform public.set_newsletter(true, 'en'); raise exception 'took an email that is not confirmed';
  exception when sqlstate 'BT006' then null; end;
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
do $$ begin
  perform public.set_newsletter(true, 'en');
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
do $$
declare r uuid;
begin
  assert (select count(user_id) from public.newsletter_subscribers) = 0, 'cannot see that B is subscribed';
  perform public.set_newsletter(true, 'ar');
  perform public.set_newsletter(true, 'ar'); -- twice is fine
  assert (select count(user_id) from public.newsletter_subscribers) = 1, 'sees only their own';
  begin perform email from public.newsletter_subscribers; raise exception 'user can read emails';
  exception when insufficient_privilege then null; end;
  begin insert into public.newsletter_subscribers (user_id, email) values ('00000000-0000-4000-8000-00000000000c', 'zz_x@example.com'); raise exception 'user can add someone else';
  exception when insufficient_privilege then null; end;
  begin delete from public.newsletter_subscribers; raise exception 'user can empty the list';
  exception when insufficient_privilege then null; end;
  r := public.save_recipe(null, '{"name":"Shared","bottles":10,"bottle_ml":330,"overage_pct":5,"currency":"EGP"}', '[]');
  perform set_config('test.recipe', r::text, true);
  perform public.share_recipe(r, 'zz_test_user_b');            -- the way older app versions call it
  perform public.share_recipe(r, 'zz_test_user_b', ' Try it! ');
  begin perform public.share_recipe(r, 'zz_test_user_b', repeat('x', 281)); raise exception 'message too long';
  exception when string_data_right_truncation then null; end;
  begin perform public.block_sender((select id from public.recipe_shares limit 1)); raise exception 'blocked nobody';
  exception when no_data_found then null; end;
end $$;

reset role;
do $$ begin
  assert (select email || lang from public.newsletter_subscribers where user_id = '00000000-0000-4000-8000-00000000000a') = 'zz_a@example.comar', 'email comes from the account';
  perform set_config('test.share', (select id::text from public.recipe_shares where recipient_id = '00000000-0000-4000-8000-00000000000b' limit 1), true);
end $$;

-- C may not use a share that was sent to B
set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
do $$ begin
  begin perform public.block_sender(current_setting('test.share')::uuid); raise exception 'C used B''s message';
  exception when no_data_found then null; end;
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
do $$ begin
  assert (select count(*) from public.notifications where type = 'share') = 2, 'both arrived';
  assert (select count(*) from public.notifications where data ->> 'note' = 'Try it!' and data ->> 'from' = 'zz_test_user_a') = 1, 'with the message';
  perform public.block_sender(current_setting('test.share')::uuid);
  perform public.block_sender(current_setting('test.share')::uuid);
  assert (select count(*) from public.user_blocks where username = 'zz_test_user_a') = 1, 'blocked once';
  begin insert into public.user_blocks (user_id, blocked_id, username) values (auth.uid(), '00000000-0000-4000-8000-00000000000c', 'x'); raise exception 'block by hand';
  exception when insufficient_privilege then null; end;
end $$;

-- A changes the username and tries again. Nothing arrives, and A cannot tell.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
do $$ begin
  assert (select count(*) from public.user_blocks) = 0, 'A cannot see being blocked';
  delete from public.user_blocks;
  update public.profiles set username = 'zz_test_user_a2' where user_id = auth.uid();
  perform public.share_recipe(current_setting('test.recipe')::uuid, 'zz_test_user_b', 'again');
  perform public.set_newsletter(false);
  assert (select count(user_id) from public.newsletter_subscribers) = 0, 'unsubscribed';
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
do $$ begin
  assert (select count(*) from public.notifications where type = 'share') = 2, 'blocked message did not arrive';
  assert (select count(user_id) from public.newsletter_subscribers) = 1, 'B is still subscribed';
  delete from public.user_blocks;
end $$;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select public.share_recipe(current_setting('test.recipe')::uuid, 'zz_test_user_b', 'hello again');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
do $$ begin
  assert (select count(*) from public.notifications where type = 'share') = 3, 'unblocking works';
end $$;

-- Deleting an account also takes it off the list
reset role;
delete from auth.users where id = '00000000-0000-4000-8000-00000000000b';
do $$ begin
  assert not exists (select 1 from public.newsletter_subscribers where email = 'zz_b@example.com'), 'gone with the account';
end $$;
rollback;
select 'all newsletter checks passed' as result;
