-- Security test for lists that are far too long. Undoes everything at the end.
begin;
insert into auth.users (id) values ('00000000-0000-4000-8000-00000000000a');
select set_config('request.jwt.claim.sub', '00000000-0000-4000-8000-00000000000a', true),
       set_config('request.jwt.claims', '{"sub":"00000000-0000-4000-8000-00000000000a","role":"authenticated"}', true);
create function pg_temp.items(n int) returns jsonb language sql as $$
  select jsonb_agg(jsonb_build_object('name', 'Item ' || i, 'amount', 1, 'unit', 'g', 'pack_unit', 'g', 'delta', 1)) from generate_series(1, n) i $$;
grant execute on function pg_temp.items(int) to authenticated;

set local role authenticated;
do $$
declare
  recipe jsonb := '{"name":"Long","bottles":10,"bottle_ml":330,"overage_pct":5,"currency":"EGP"}';
  batch jsonb := '{"recipe_name":"x","bottles":10,"bottle_ml":330,"currency":"EGP","spend":1,"cost_per_bottle":1,"unpriced_count":0,"other_costs":0}';
  bad jsonb;
begin
  perform public.save_recipe(null, recipe, pg_temp.items(60));
  assert (select count(*) from public.recipe_items) = 60, '60 items fit in a recipe';
  perform public.log_batch(batch, pg_temp.items(60));
  assert (select count(*) from public.stock_items) = 60, 'a batch can change 60 stock items';
  perform public.log_batch(batch, '[]');

  foreach bad in array array[pg_temp.items(61), pg_temp.items(20000), '{}', '"x"', 'null', null]::jsonb[] loop
    begin perform public.save_recipe(null, recipe, bad); raise exception 'recipe with a wrong list saved';
    exception when sqlstate 'BT005' then null; end;
    begin perform public.log_batch(batch, bad); raise exception 'batch with a wrong list saved';
    exception when sqlstate 'BT005' then null; end;
  end loop;
  assert (select count(*) from public.recipes) = 1 and (select count(*) from public.batches) = 2, 'nothing was saved by the refused calls';
end $$;
reset role;
rollback;
select 'all limit checks passed' as result;
