-- Security test: proves one user can never see or change another user's data.
-- Everything runs inside a transaction and is rolled back at the end.
begin;
insert into auth.users (id) values
  ('00000000-0000-4000-8000-00000000000a'), ('00000000-0000-4000-8000-00000000000b');

set local role authenticated;
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000a', true),
       set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
select set_config('test.recipe', public.save_recipe(null,
  '{"name":"A recipe","bottles":10,"bottle_ml":330,"overage_pct":5,"currency":"EGP","selling_price":null}',
  '[{"name":"Sugar","amount":30,"unit":"g","pack_size":1,"pack_unit":"kg","pack_price":35},
    {"name":"Lid","amount":1,"unit":"pcs","pack_size":null,"pack_unit":"pcs","pack_price":null}]')::text, true);
insert into public.ingredient_prices (name, pack_size, pack_unit, pack_price) values ('Sugar', 1, 'kg', 35);
insert into public.batches (recipe_id, recipe_name, bottles, bottle_ml, currency, spend, cost_per_bottle)
  values (current_setting('test.recipe')::uuid, 'A recipe', 10, 330, 'EGP', 35, 1.1);

do $$
declare r uuid := current_setting('test.recipe')::uuid;
begin
  assert (select count(*) from public.recipe_items where recipe_id = r) = 2, 'owner sees own items';
  -- Updating replaces the items instead of adding to them.
  perform public.save_recipe(r,
    '{"name":"A v2","bottles":20,"bottle_ml":330,"overage_pct":5,"currency":"EGP","selling_price":30}',
    '[{"name":"Sugar","amount":28,"unit":"g","pack_size":1,"pack_unit":"kg","pack_price":35}]');
  assert (select count(*) from public.recipe_items where recipe_id = r) = 1, 'update replaces items';
  assert (select name from public.recipes where id = r) = 'A v2', 'update changes the recipe';
  -- A failed save must leave the old recipe untouched.
  begin
    perform public.save_recipe(r,
      '{"name":"broken","bottles":20,"bottle_ml":330,"overage_pct":5,"currency":"EGP"}',
      '[{"name":"X","amount":-1,"unit":"g","pack_unit":"g"}]');
    raise exception 'bad item was accepted';
  exception when check_violation then null; end;
  assert (select name from public.recipes where id = r) = 'A v2', 'failed save rolls back';
end $$;

select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000b', true),
       set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000b","role":"authenticated"}', true);
do $$
declare r uuid := current_setting('test.recipe')::uuid; n integer;
begin
  assert (select count(*) from public.recipes) = 0, 'B must not see A recipes';
  assert (select count(*) from public.recipe_items) = 0, 'B must not see A items';
  assert (select count(*) from public.ingredient_prices) = 0, 'B must not see A prices';
  assert (select count(*) from public.batches) = 0, 'B must not see A batches';
  update public.recipes set name = 'hacked'; get diagnostics n = row_count; assert n = 0, 'B must not edit A recipes';
  delete from public.recipes; get diagnostics n = row_count; assert n = 0, 'B must not delete A recipes';
  begin
    perform public.save_recipe(r, '{"name":"x","bottles":1,"bottle_ml":1,"overage_pct":0,"currency":""}', '[]');
    raise exception 'B overwrote A recipe';
  exception when no_data_found then null; end;
  begin
    insert into public.recipe_items (recipe_id, position, name, unit, pack_unit) values (r, 9, 'x', 'g', 'g');
    raise exception 'B added an item to A recipe';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.recipes (user_id, name, bottles, bottle_ml)
      values ('00000000-0000-4000-8000-00000000000a', 'x', 1, 1);
    raise exception 'B created a recipe as A';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.batches (recipe_id, recipe_name, bottles, bottle_ml, currency, spend, cost_per_bottle)
      values (r, 'x', 1, 1, '', 0, 0);
    raise exception 'B linked a batch to A recipe';
  exception when insufficient_privilege then null; end;
end $$;

reset role;
set local role anon;
do $$ begin
  begin perform 1 from public.recipes; raise exception 'anon can read recipes';
  exception when insufficient_privilege then null; end;
  begin perform public.save_recipe(null, '{}', '[]'); raise exception 'anon can call save_recipe';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'all security checks passed' as result;
