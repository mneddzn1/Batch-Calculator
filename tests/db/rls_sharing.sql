-- Security test for stock, usernames, sharing and notifications. Undoes everything at the end.
begin;
insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-4000-8000-00000000000a', '{"username":"Test_User_A"}'),
  ('00000000-0000-4000-8000-00000000000b', '{"username":"test_user_b"}'),
  ('00000000-0000-4000-8000-00000000000c', '{"username":"test_user_a"}'); -- taken: account still works
create function pg_temp.act_as(u text) returns void language sql as $$
  select set_config('request.jwt.claim.sub', u, true),
         set_config('request.jwt.claims', json_build_object('sub', u, 'role', 'authenticated')::text, true) $$;
grant execute on function pg_temp.act_as(text) to authenticated;
do $$ begin
  assert (select username from public.profiles where user_id::text like '%0a') = 'test_user_a', 'username saved in lower case';
  assert not exists (select 1 from public.profiles where user_id::text like '%0c'), 'taken username skipped';
end $$;

set local role authenticated;
select pg_temp.act_as('00000000-0000-4000-8000-00000000000a');
do $$
declare r uuid; b uuid; b2 uuid;
begin
  r := public.save_recipe(null, '{"name":"Shared","bottles":10,"bottle_ml":330,"overage_pct":5,"currency":"EGP","selling_price":30,"labor_cost":50}',
    '[{"name":"Sugar","amount":30,"unit":"g","pack_size":1,"pack_unit":"kg","pack_price":35,"estimated":true},
      {"name":"Lid","amount":1,"unit":"pcs","pack_unit":"pcs"}]');
  perform set_config('test.recipe', r::text, true);
  -- Stock goes up with leftovers, down when used, never below zero, and back when a batch is removed.
  b := public.log_batch('{"recipe_name":"x","bottles":10,"bottle_ml":330,"currency":"EGP","spend":35,"cost_per_bottle":1,"unpriced_count":0,"other_costs":0}',
    '[{"name":"Sugar","unit":"g","delta":685}]');
  assert (select amount from public.stock_items where name_key = 'sugar') = 685, 'leftover saved';
  b2 := public.log_batch('{"recipe_name":"y","bottles":10,"bottle_ml":330,"currency":"EGP","spend":0,"cost_per_bottle":1,"unpriced_count":0,"other_costs":0}',
    '[{"name":" SUGAR ","unit":"g","delta":-900}]');
  assert (select amount from public.stock_items where name_key = 'sugar') = 0, 'stock never negative';
  assert public.delete_batch(b2), 'delete works';
  assert (select amount from public.stock_items where name_key = 'sugar') = 685, 'stock put back';
  begin update public.batches set bottles_sold = 11 where id = b; raise exception 'sold more than made';
  exception when check_violation then null; end;
  -- Sharing
  perform public.share_recipe(r, ' TEST_user_B ');
  begin perform public.share_recipe(r, 'nobody_here'); raise exception 'shared with nobody';
  exception when sqlstate 'BT002' then null; end;
  begin perform public.share_recipe(r, 'test_user_a'); raise exception 'shared with self';
  exception when sqlstate 'BT003' then null; end;
  assert (select count(*) from public.recipe_shares) = 0, 'sender cannot read the inbox';
  assert (select count(*) from public.profiles) = 1, 'cannot list other usernames';
  begin insert into public.notifications (user_id, type) values ('00000000-0000-4000-8000-00000000000b', 'price'); raise exception 'notified someone else';
  exception when insufficient_privilege then null; end;
  begin insert into public.notifications (type) values ('share'); raise exception 'fake share';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.ai_imports; raise exception 'can read AI counter';
  exception when insufficient_privilege then null; end;
  -- One account cannot fill the database, and cannot empty a table.
  begin
    insert into public.recipe_items (recipe_id, position, name, unit, pack_unit) select r, 100 + n, 'x', 'g', 'g' from generate_series(1, 100) n;
    raise exception 'too many items';
  exception when sqlstate 'BT005' then null; end;
  begin
    insert into public.recipes (name, bottles, bottle_ml) select 'x', 1, 1 from generate_series(1, 600);
    raise exception 'too many recipes';
  exception when sqlstate 'BT005' then null; end;
  begin insert into public.notifications (type, data) values ('sold', jsonb_build_object('x', (select string_agg(md5(n::text), '') from generate_series(1, 1000) n))); raise exception 'huge notification';
  exception when check_violation then null; end;
  begin truncate public.recipes cascade; raise exception 'emptied a table';
  exception when insufficient_privilege then null; end;
  begin perform public.use_ai_import(); raise exception 'AI can still be used';
  exception when insufficient_privilege then null; end;
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000b');
do $$
declare s uuid; r uuid;
begin
  assert (select count(*) from public.notifications where type = 'share') = 1, 'B was notified';
  assert (select count(*) from public.recipes) = 0, 'B cannot see the original';
  assert (select count(*) from public.stock_items) = 0, 'B cannot see A stock';
  select id into s from public.recipe_shares;
  r := public.save_shared_recipe(s);
  assert public.save_shared_recipe(s) = r, 'saving twice makes one copy';
  assert (select count(*) from public.recipes where id = r and name = 'Shared' and labor_cost = 50) = 1, 'B owns a copy';
  assert (select count(*) from public.recipe_items where recipe_id = r and (estimated or name = 'Lid')) = 2, 'with its items';
  begin perform public.share_recipe(current_setting('test.recipe')::uuid, 'test_user_a'); raise exception 'shared a recipe that is not mine';
  exception when no_data_found then null; end;
  begin update public.notifications set data = '{}'; raise exception 'edited a notification';
  exception when insufficient_privilege then null; end;
  update public.notifications set read_at = now();
  perform set_config('test.share', s::text, true);
end $$;

select pg_temp.act_as('00000000-0000-4000-8000-00000000000c');
do $$ begin
  assert (select count(*) from public.recipe_shares) = 0, 'C cannot see the share';
  begin perform public.save_shared_recipe(current_setting('test.share')::uuid); raise exception 'C took the share';
  exception when no_data_found then null; end;
  begin insert into public.profiles (username) values ('test_user_a'); raise exception 'duplicate username';
  exception when unique_violation then null; end;
  begin insert into public.profiles (username) values ('Bad Name!'); raise exception 'bad username';
  exception when check_violation then null; end;
end $$;

reset role;
set local role anon;
do $$ begin
  assert public.username_taken('TEST_USER_B') and not public.username_taken('free_name_xyz'), 'availability check';
  begin perform public.share_recipe(gen_random_uuid(), 'x'); raise exception 'anon can share';
  exception when insufficient_privilege then null; end;
  begin perform 1 from public.profiles; raise exception 'anon can list usernames';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'all sharing checks passed' as result;
