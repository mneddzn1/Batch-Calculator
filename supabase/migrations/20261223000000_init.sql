-- BATCH database schema.
-- Every table is protected by row level security: a user can only ever
-- read or change their own rows, even if the app code has a bug.

create table public.recipes (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name          text not null check (char_length(btrim(name)) between 1 and 80),
  bottles       integer not null check (bottles between 1 and 1000000),
  bottle_ml     numeric not null check (bottle_ml > 0),
  overage_pct   numeric not null default 0 check (overage_pct between 0 and 100),
  currency      text not null default 'EGP' check (char_length(currency) <= 6),
  selling_price numeric check (selling_price >= 0),
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index recipes_user_updated_idx on public.recipes (user_id, updated_at desc);

create table public.recipe_items (
  id         uuid primary key default gen_random_uuid(),
  recipe_id  uuid not null references public.recipes (id) on delete cascade,
  position   integer not null check (position >= 0),
  name       text not null check (char_length(name) <= 80),
  amount     numeric check (amount >= 0),
  unit       text not null check (unit in ('mg', 'g', 'kg', 'ml', 'L', 'pcs')),
  pack_size  numeric check (pack_size > 0),
  pack_unit  text not null check (pack_unit in ('mg', 'g', 'kg', 'ml', 'L', 'pcs')),
  pack_price numeric check (pack_price >= 0),
  unique (recipe_id, position)
);

-- The user's own price book: what the shop charges for each item.
create table public.ingredient_prices (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  name_key   text not null generated always as (lower(btrim(name))) stored,
  pack_size  numeric not null check (pack_size > 0),
  pack_unit  text not null check (pack_unit in ('mg', 'g', 'kg', 'ml', 'L', 'pcs')),
  pack_price numeric not null check (pack_price >= 0),
  currency   text not null default 'EGP' check (char_length(currency) <= 6),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key)
);

-- A batch is a record of what was made. It stores the numbers as they were
-- that day, so later price changes do not rewrite history.
create table public.batches (
  id              uuid primary key default gen_random_uuid(),
  user_id         uuid not null default auth.uid() references auth.users (id) on delete cascade,
  recipe_id       uuid references public.recipes (id) on delete set null,
  recipe_name     text not null check (char_length(btrim(recipe_name)) between 1 and 80),
  bottles         integer not null check (bottles >= 1),
  bottle_ml       numeric not null check (bottle_ml > 0),
  currency        text not null check (char_length(currency) <= 6),
  spend           numeric not null check (spend >= 0),
  cost_per_bottle numeric not null check (cost_per_bottle >= 0),
  selling_price   numeric check (selling_price >= 0),
  batch_profit    numeric,
  margin_pct      numeric,
  unpriced_count  integer not null default 0,
  made_at         timestamptz not null default now()
);
create index batches_user_made_idx on public.batches (user_id, made_at desc);
create index batches_recipe_idx on public.batches (recipe_id);

alter table public.recipes           enable row level security;
alter table public.recipe_items      enable row level security;
alter table public.ingredient_prices enable row level security;
alter table public.batches           enable row level security;

create policy "own recipes" on public.recipes for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "items of own recipes" on public.recipe_items for all to authenticated
  using (exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid())))
  with check (exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid())));

create policy "own prices" on public.ingredient_prices for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

-- A batch may only point at one of the user's own recipes.
create policy "own batches" on public.batches for all to authenticated
  using ((select auth.uid()) = user_id)
  with check (
    (select auth.uid()) = user_id
    and (recipe_id is null
         or exists (select 1 from public.recipes r where r.id = recipe_id and r.user_id = (select auth.uid())))
  );

revoke all on public.recipes, public.recipe_items, public.ingredient_prices, public.batches from anon;
grant select, insert, update, delete
  on public.recipes, public.recipe_items, public.ingredient_prices, public.batches to authenticated;

-- Saves a recipe and all its items in one transaction, so a recipe can never
-- be left half saved. Runs as the caller, so row level security still applies.
create function public.save_recipe(p_id uuid, p_recipe jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_id is null then
    insert into public.recipes (name, bottles, bottle_ml, overage_pct, currency, selling_price)
    values (
      p_recipe ->> 'name',
      (p_recipe ->> 'bottles')::integer,
      (p_recipe ->> 'bottle_ml')::numeric,
      (p_recipe ->> 'overage_pct')::numeric,
      p_recipe ->> 'currency',
      (p_recipe ->> 'selling_price')::numeric
    )
    returning id into v_id;
  else
    update public.recipes set
      name          = p_recipe ->> 'name',
      bottles       = (p_recipe ->> 'bottles')::integer,
      bottle_ml     = (p_recipe ->> 'bottle_ml')::numeric,
      overage_pct   = (p_recipe ->> 'overage_pct')::numeric,
      currency      = p_recipe ->> 'currency',
      selling_price = (p_recipe ->> 'selling_price')::numeric,
      updated_at    = now()
    where id = p_id
    returning id into v_id;

    if v_id is null then
      raise exception 'Recipe not found' using errcode = 'P0002';
    end if;
    delete from public.recipe_items where recipe_id = v_id;
  end if;

  insert into public.recipe_items (recipe_id, position, name, amount, unit, pack_size, pack_unit, pack_price)
  select v_id, (t.ord - 1)::integer, t.item ->> 'name', (t.item ->> 'amount')::numeric, t.item ->> 'unit',
         (t.item ->> 'pack_size')::numeric, t.item ->> 'pack_unit', (t.item ->> 'pack_price')::numeric
  from jsonb_array_elements(p_items) with ordinality as t(item, ord);

  return v_id;
end;
$$;

revoke execute on function public.save_recipe(uuid, jsonb, jsonb) from public, anon;
grant execute on function public.save_recipe(uuid, jsonb, jsonb) to authenticated;
