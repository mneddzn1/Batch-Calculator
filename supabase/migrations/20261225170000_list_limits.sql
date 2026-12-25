-- A recipe has at most 60 items, and so does what a batch changes in the stock. The app already checks this.
-- Now the two functions check it too, before they do any work. The rest of them is the same as before.

create or replace function public.save_recipe(p_id uuid, p_recipe jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  -- Someone who talks to the database directly could send a list so long that it keeps the database busy for everyone.
  if (case when jsonb_typeof(p_items) = 'array' then jsonb_array_length(p_items) > 60 else true end) then
    raise exception 'Too many items' using errcode = 'BT005';
  end if;
  if p_id is null then
    insert into public.recipes (name, bottles, bottle_ml, overage_pct, currency, selling_price,
                                energy_cost, delivery_cost, labor_cost)
    values (
      p_recipe ->> 'name',
      (p_recipe ->> 'bottles')::integer,
      (p_recipe ->> 'bottle_ml')::numeric,
      (p_recipe ->> 'overage_pct')::numeric,
      p_recipe ->> 'currency',
      (p_recipe ->> 'selling_price')::numeric,
      coalesce((p_recipe ->> 'energy_cost')::numeric, 0),
      coalesce((p_recipe ->> 'delivery_cost')::numeric, 0),
      coalesce((p_recipe ->> 'labor_cost')::numeric, 0)
    )
    returning id into v_id;
  else
    update public.recipes r set
      name          = p_recipe ->> 'name',
      bottles       = (p_recipe ->> 'bottles')::integer,
      bottle_ml     = (p_recipe ->> 'bottle_ml')::numeric,
      overage_pct   = (p_recipe ->> 'overage_pct')::numeric,
      currency      = p_recipe ->> 'currency',
      selling_price = (p_recipe ->> 'selling_price')::numeric,
      energy_cost   = coalesce((p_recipe ->> 'energy_cost')::numeric, r.energy_cost),
      delivery_cost = coalesce((p_recipe ->> 'delivery_cost')::numeric, r.delivery_cost),
      labor_cost    = coalesce((p_recipe ->> 'labor_cost')::numeric, r.labor_cost),
      updated_at    = now()
    where r.id = p_id
    returning r.id into v_id;

    if v_id is null then
      raise exception 'Recipe not found' using errcode = 'P0002';
    end if;
    delete from public.recipe_items where recipe_id = v_id;
  end if;

  insert into public.recipe_items (recipe_id, position, name, amount, unit, pack_size, pack_unit, pack_price, estimated)
  select v_id, (t.ord - 1)::integer, t.item ->> 'name', (t.item ->> 'amount')::numeric, t.item ->> 'unit',
         (t.item ->> 'pack_size')::numeric, t.item ->> 'pack_unit', (t.item ->> 'pack_price')::numeric,
         coalesce((t.item ->> 'estimated')::boolean, false)
  from jsonb_array_elements(p_items) with ordinality as t(item, ord);

  return v_id;
end;
$$;

create or replace function public.log_batch(p_batch jsonb, p_stock jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
  v_change jsonb;
  v_old numeric;
  v_new numeric;
  v_applied jsonb := '[]';
begin
  -- Someone who talks to the database directly could send a list so long that it keeps the database busy for everyone.
  if (case when jsonb_typeof(p_stock) = 'array' then jsonb_array_length(p_stock) > 60 else true end) then
    raise exception 'Too many stock changes' using errcode = 'BT005';
  end if;
  for v_change in select value from jsonb_array_elements(p_stock) loop
    select amount into v_old from public.stock_items
      where user_id = (select auth.uid()) and name_key = lower(btrim(v_change ->> 'name'))
        and unit = v_change ->> 'unit'
      for update;
    v_old := coalesce(v_old, 0);
    v_new := greatest(0, v_old + (v_change ->> 'delta')::numeric);
    insert into public.stock_items (name, amount, unit)
      values (v_change ->> 'name', v_new, v_change ->> 'unit')
      on conflict (user_id, name_key, unit) do update set amount = excluded.amount, updated_at = now();
    v_applied := v_applied || jsonb_build_object(
      'name', v_change ->> 'name', 'unit', v_change ->> 'unit', 'delta', v_new - v_old);
  end loop;

  insert into public.batches (recipe_id, recipe_name, bottles, bottle_ml, currency, spend, cost_per_bottle,
                              selling_price, batch_profit, margin_pct, unpriced_count, other_costs, stock_changes)
  values (
    (p_batch ->> 'recipe_id')::uuid, p_batch ->> 'recipe_name', (p_batch ->> 'bottles')::integer,
    (p_batch ->> 'bottle_ml')::numeric, p_batch ->> 'currency', (p_batch ->> 'spend')::numeric,
    (p_batch ->> 'cost_per_bottle')::numeric, (p_batch ->> 'selling_price')::numeric,
    (p_batch ->> 'batch_profit')::numeric, (p_batch ->> 'margin_pct')::numeric,
    (p_batch ->> 'unpriced_count')::integer, (p_batch ->> 'other_costs')::numeric, v_applied
  )
  returning id into v_id;
  return v_id;
end;
$$;
