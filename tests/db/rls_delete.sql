-- Security test for deleting your own account. Undoes everything at the end.
begin;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', 'zz_a@example.com', now(), '{"username":"zz_test_user_a"}'),
  ('00000000-0000-4000-8000-00000000000b', 'zz_b@example.com', now(), '{"username":"zz_test_user_b"}'),
  ('00000000-0000-4000-8000-00000000000c', 'zz_c@example.com', now(), '{"username":"zz_test_user_c"}');
create function pg_temp.act_as(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true),
         set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $$;
grant execute on function pg_temp.act_as(text) to authenticated;

-- A new table that points at auth.users must be added to this test on purpose.
do $$ begin
  assert (select string_agg(t.relname || '.' || a.attname || ':' || c.confdeltype::text, ' ' order by t.relname, a.attname)
    from pg_constraint c join pg_class t on t.oid = c.conrelid join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    where c.contype = 'f' and c.confrelid = 'auth.users'::regclass and c.connamespace = 'public'::regnamespace)
    = 'ai_imports.user_id:c batches.user_id:c ingredient_prices.user_id:c newsletter_subscribers.user_id:c '
      'notifications.user_id:c profiles.user_id:c recipe_shares.recipient_id:c recipe_shares.sender_id:n '
      'recipes.user_id:c stock_items.user_id:c user_blocks.blocked_id:c user_blocks.user_id:c', 'links to auth.users changed';
end $$;

-- A, B and C each fill every table they can.
create function pg_temp.fill() returns void language plpgsql as $$
declare r uuid;
begin
  r := public.save_recipe(null, '{"name":"Mine","bottles":10,"bottle_ml":330,"overage_pct":5,"currency":"EGP"}',
    '[{"name":"Sugar","amount":30,"unit":"g","pack_size":1,"pack_unit":"kg","pack_price":35}]');
  perform set_config('test.recipe', r::text, true);
  perform public.log_batch(jsonb_build_object('recipe_id', r, 'recipe_name', 'Mine', 'bottles', 10, 'bottle_ml', 330,
    'currency', 'EGP', 'spend', 35, 'cost_per_bottle', 1, 'unpriced_count', 0, 'other_costs', 0),
    '[{"name":"Sugar","unit":"g","delta":685}]');
  insert into public.ingredient_prices (name, pack_size, pack_unit, pack_price) values ('Sugar', 1, 'kg', 35);
  insert into public.notifications (type) values ('price');
  perform public.set_newsletter(true, 'en');
end $$;
grant execute on function pg_temp.fill() to authenticated;

set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
select pg_temp.fill();
select public.share_recipe(current_setting('test.recipe')::uuid, 'zz_test_user_b', 'from A');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
select pg_temp.fill();
select public.share_recipe(current_setting('test.recipe')::uuid, 'zz_test_user_b');
select public.share_recipe(current_setting('test.recipe')::uuid, 'zz_test_user_a');
select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
select pg_temp.fill();
select public.share_recipe(current_setting('test.recipe')::uuid, 'zz_test_user_a', 'from B');

-- Both save what they got, then A blocks B and C, and B blocks A and C.
do $$ declare s uuid; begin
  for s in select id from public.recipe_shares loop
    perform public.save_shared_recipe(s); perform public.block_sender(s);
  end loop;
  perform pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
  for s in select id from public.recipe_shares loop
    perform public.save_shared_recipe(s); perform public.block_sender(s);
  end loop;
end $$;
reset role;
insert into public.ai_imports (user_id, uses)
  select id, 1 from auth.users where id::text like '00000000-0000-4000-8000-00000000000_';

-- Everything each person has, one line per table.
create function pg_temp.rows_of(u uuid) returns table (t text, n bigint, h text) language sql as $$
  select 'recipes', count(*), md5(string_agg(x::text, '' order by x.id)) from public.recipes x where user_id = u
  union all select 'recipe_items', count(*), md5(string_agg(x::text, '' order by x.id)) from public.recipe_items x
    where recipe_id in (select id from public.recipes where user_id = u)
  union all select 'ingredient_prices', count(*), md5(string_agg(x::text, '' order by x.id)) from public.ingredient_prices x where user_id = u
  union all select 'batches', count(*), md5(string_agg(x::text, '' order by x.id)) from public.batches x where user_id = u
  union all select 'stock_items', count(*), md5(string_agg(x::text, '' order by x.id)) from public.stock_items x where user_id = u
  union all select 'profiles', count(*), md5(string_agg(x::text, '')) from public.profiles x where user_id = u
  union all select 'recipe_shares', count(*), md5(string_agg((to_jsonb(x) - 'sender_id')::text, '' order by x.id)) from public.recipe_shares x where recipient_id = u
  union all select 'notifications', count(*), md5(string_agg(x::text, '' order by x.id)) from public.notifications x where user_id = u
  union all select 'ai_imports', count(*), md5(string_agg(x::text, '')) from public.ai_imports x where user_id = u
  union all select 'newsletter_subscribers', count(*), md5(string_agg(x::text, '')) from public.newsletter_subscribers x where user_id = u
  union all select 'user_blocks', count(*), md5(string_agg(x::text, '' order by x.id)) from public.user_blocks x
    where user_id = u and blocked_id <> '00000000-0000-4000-8000-00000000000a' $$;
create temp table a_before as select * from pg_temp.rows_of('00000000-0000-4000-8000-00000000000a');
create temp table b_before as select * from pg_temp.rows_of('00000000-0000-4000-8000-00000000000b');
create temp table c_before as select * from pg_temp.rows_of('00000000-0000-4000-8000-00000000000c');
create temp table a_ids as
  select id from public.recipes where user_id = '00000000-0000-4000-8000-00000000000a';
do $$ begin
  assert (select count(*) from b_before) = 11 and not exists (select 1 from b_before where n = 0), 'B has rows in every table';
  assert not exists (select 1 from a_before where n = 0), 'A has rows in every table';
  assert (select count(*) from public.user_blocks where blocked_id = '00000000-0000-4000-8000-00000000000a') = 1, 'B blocks A';
end $$;

-- Visitors cannot call it, and a signed-in call without a user is refused.
set local role anon;
do $$ begin
  begin perform public.delete_my_account(); raise exception 'visitor can delete';
  exception when insufficient_privilege then null; end;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub', '', true), set_config('request.jwt.claims', '', true);
do $$ declare m text; begin
  begin perform public.delete_my_account(); raise exception 'deleted without a user';
  exception when insufficient_privilege then get stacked diagnostics m = message_text; end;
  assert m = 'Not signed in', m;
end $$;

-- Nobody can go around the function.
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
do $$ begin
  begin delete from auth.users where id = '00000000-0000-4000-8000-00000000000b'; raise exception 'A can delete B by hand';
  exception when insufficient_privilege then null; end;
end $$;

select public.delete_my_account();
select public.delete_my_account(); -- a second click does nothing
do $$ begin
  assert (select count(*) from public.recipes) = 0, 'the old session sees nothing';
  begin insert into public.ingredient_prices (name, pack_size, pack_unit, pack_price) values ('Ghost', 1, 'kg', 1); raise exception 'the old session can still write';
  exception when foreign_key_violation then null; end;
end $$;

reset role;
do $$ begin
  assert (select array_agg(right(id::text, 1) order by id) from auth.users where id::text like '00000000-0000-4000-8000-00000000000_') = '{b,c}', 'only A is gone';
  assert not exists (select 1 from pg_temp.rows_of('00000000-0000-4000-8000-00000000000a') where n > 0), 'nothing of A is left';
  assert not exists (select 1 from public.recipe_items where recipe_id in (select id from a_ids)), 'A''s recipe lines are gone';
  assert not exists (select 1 from public.newsletter_subscribers where email = 'zz_a@example.com'), 'A is off the newsletter';
  assert not exists (select 1 from public.user_blocks where '00000000-0000-4000-8000-00000000000a' in (user_id, blocked_id)), 'blocks by and of A are gone';
  assert not exists (table b_before except select * from pg_temp.rows_of('00000000-0000-4000-8000-00000000000b')), 'B is untouched';
  assert not exists (table c_before except select * from pg_temp.rows_of('00000000-0000-4000-8000-00000000000c')), 'C is untouched';
  -- What A sent to B stays with B, with the name but no link to the account.
  assert (select count(*) from public.recipe_shares where recipient_id = '00000000-0000-4000-8000-00000000000b'
    and sender_username = 'zz_test_user_a' and sender_id is null and saved_recipe_id is not null
    and payload -> 'recipe' ->> 'name' = 'Mine') = 1, 'B keeps the shared recipe';
  assert (select count(*) from public.notifications where user_id = '00000000-0000-4000-8000-00000000000b'
    and data ->> 'from' = 'zz_test_user_a' and data ->> 'note' = 'from A') = 1, 'B keeps the message';
end $$;

-- The email and the username are free again.
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000d', 'zz_a@example.com', now(), '{"username":"zz_test_user_a"}');
do $$ begin
  assert (select username from public.profiles where user_id = '00000000-0000-4000-8000-00000000000d') = 'zz_test_user_a', 'can sign up again';
end $$;
rollback;
select 'all delete account checks passed' as result;
