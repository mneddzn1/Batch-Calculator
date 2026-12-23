-- Security test for the newsletter list and shared messages. Undoes everything at the end.
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', '{"username":"zz_test_user_a"}'),
  ('00000000-0000-4000-8000-00000000000b', '{"username":"zz_test_user_b"}');
create temp table before_test on commit drop as select count(*) n from public.newsletter_subscribers;
grant select on before_test to anon, authenticated;

set local role anon;
do $$ begin
  perform public.subscribe_newsletter(' ZZ_test@Example.com ', 'ar');
  perform public.subscribe_newsletter('zz_test@example.com', 'en'); -- same person again: no error, no second row
  begin perform public.subscribe_newsletter('x''); drop table public.recipes; --', 'en'); raise exception 'took a bad email';
  exception when sqlstate 'BT006' then null; end;
  begin perform public.subscribe_newsletter(null, null); raise exception 'took nothing';
  exception when sqlstate 'BT006' then null; end;
  begin perform 1 from public.newsletter_subscribers; raise exception 'visitor can read the list';
  exception when insufficient_privilege then null; end;
  begin insert into public.newsletter_subscribers (email) values ('zz_two@example.com'); raise exception 'visitor can skip the limits';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
do $$ begin
  assert (select count(*) from public.newsletter_subscribers) = (select n + 1 from before_test), 'saved once';
  assert (select lang from public.newsletter_subscribers where email = 'zz_test@example.com') = 'ar', 'small letters, first language kept';
end $$;

set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000a', true);
do $$
declare r uuid;
begin
  begin perform 1 from public.newsletter_subscribers; raise exception 'user can read the list';
  exception when insufficient_privilege then null; end;
  begin delete from public.newsletter_subscribers; raise exception 'user can empty the list';
  exception when insufficient_privilege then null; end;
  r := public.save_recipe(null, '{"name":"Shared","bottles":10,"bottle_ml":330,"overage_pct":5,"currency":"EGP"}', '[]');
  perform public.share_recipe(r, 'zz_test_user_b');            -- the way older app versions call it
  perform public.share_recipe(r, 'zz_test_user_b', ' Try it! ');
  begin perform public.share_recipe(r, 'zz_test_user_b', repeat('x', 281)); raise exception 'message too long';
  exception when string_data_right_truncation then null; end;
end $$;

select set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true), set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000b', true);
do $$ begin
  assert (select count(*) from public.notifications where type = 'share') = 2, 'both arrived';
  assert (select count(*) from public.notifications where data ->> 'note' = 'Try it!' and data ->> 'from' = 'zz_test_user_a') = 1, 'with the message';
end $$;

-- The hourly limit
reset role;
insert into public.newsletter_subscribers (email) select 'zz_fill' || n || '@example.com' from generate_series(1, 300) n;
set local role anon;
do $$ begin
  begin perform public.subscribe_newsletter('zz_late@example.com', 'en'); raise exception 'no limit';
  exception when sqlstate 'BT007' then null; end;
end $$;
reset role;
rollback;
select 'all newsletter checks passed' as result;
