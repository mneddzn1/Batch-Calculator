-- Adds: other costs, real sales, stock, usernames, recipe sharing, notifications.
-- Only adds to what is there, so the version of the app already online keeps working.

-- ---------- Other costs, estimated prices, real sales ----------
alter table public.recipes
  add column energy_cost   numeric not null default 0 check (energy_cost >= 0),
  add column delivery_cost numeric not null default 0 check (delivery_cost >= 0),
  add column labor_cost    numeric not null default 0 check (labor_cost >= 0);

alter table public.recipe_items add column estimated boolean not null default false;

alter table public.batches
  add column other_costs   numeric not null default 0 check (other_costs >= 0),
  add column bottles_sold  integer not null default 0,
  add column stock_changes jsonb   not null default '[]',
  add constraint batches_sold_check check (bottles_sold between 0 and bottles);

-- ---------- Stock: what is left over from earlier batches ----------
create table public.stock_items (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name       text not null check (char_length(btrim(name)) between 1 and 80),
  name_key   text not null generated always as (lower(btrim(name))) stored,
  amount     numeric not null check (amount >= 0),
  unit       text not null check (unit in ('g', 'ml', 'pcs')),
  updated_at timestamptz not null default now(),
  unique (user_id, name_key, unit)
);

-- ---------- Usernames ----------
create table public.profiles (
  user_id    uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  username   text not null unique check (username ~ '^[a-z0-9_]{3,20}$'),
  created_at timestamptz not null default now()
);

-- ---------- Sharing: a copy of the recipe, as it was when it was sent ----------
create table public.recipe_shares (
  id              uuid primary key default gen_random_uuid(),
  sender_id       uuid references auth.users (id) on delete set null,
  sender_username text not null,
  recipient_id    uuid not null references auth.users (id) on delete cascade,
  recipe_name     text not null,
  payload         jsonb not null,
  saved_recipe_id uuid references public.recipes (id) on delete set null,
  created_at      timestamptz not null default now()
);
create index recipe_shares_recipient_idx on public.recipe_shares (recipient_id);
create index recipe_shares_sender_idx on public.recipe_shares (sender_id, created_at);
create index recipe_shares_saved_idx on public.recipe_shares (saved_recipe_id);

-- ---------- Notifications ----------
create table public.notifications (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  type       text not null check (type in ('share', 'price', 'sold')),
  data       jsonb not null default '{}',
  share_id   uuid references public.recipe_shares (id) on delete cascade,
  read_at    timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_created_idx on public.notifications (user_id, created_at desc);
create index notifications_share_idx on public.notifications (share_id);

-- How many AI imports each user made today. Only the function below can touch it.
create table public.ai_imports (
  user_id uuid not null references auth.users (id) on delete cascade,
  day     date not null default current_date,
  uses    integer not null default 0,
  primary key (user_id, day)
);

-- ---------- Security: everyone sees only their own rows ----------
alter table public.stock_items   enable row level security;
alter table public.profiles      enable row level security;
alter table public.recipe_shares enable row level security;
alter table public.notifications enable row level security;
alter table public.ai_imports    enable row level security;

create policy "own stock" on public.stock_items for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "own profile" on public.profiles for all to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "shares sent to me" on public.recipe_shares for select to authenticated
  using ((select auth.uid()) = recipient_id);
create policy "read own notifications" on public.notifications for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "mark own notifications" on public.notifications for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy "remove own notifications" on public.notifications for delete to authenticated
  using ((select auth.uid()) = user_id);
-- Share notifications can only be made by share_recipe(), never by hand.
create policy "add own notifications" on public.notifications for insert to authenticated
  with check ((select auth.uid()) = user_id and type <> 'share' and share_id is null);

revoke all on public.stock_items, public.profiles, public.recipe_shares, public.notifications, public.ai_imports
  from anon, authenticated;
grant select, insert, update, delete on public.stock_items to authenticated;
grant select, insert, update on public.profiles to authenticated;
grant select on public.recipe_shares to authenticated;
grant select, insert, delete on public.notifications to authenticated;
grant update (read_at) on public.notifications to authenticated;

-- ---------- Functions ----------
-- Same as before, plus the new columns. Older app versions do not send them.
create or replace function public.save_recipe(p_id uuid, p_recipe jsonb, p_items jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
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

-- Records a batch and updates the stock together. p_stock holds what each item
-- changes by: bought minus used. The real change is kept, so it can be undone.
create function public.log_batch(p_batch jsonb, p_stock jsonb)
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

-- Removes a batch and puts its stock changes back.
create function public.delete_batch(p_id uuid)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_changes jsonb;
  v_change jsonb;
begin
  delete from public.batches where id = p_id returning stock_changes into v_changes;
  if v_changes is null then
    return false;
  end if;
  for v_change in select value from jsonb_array_elements(v_changes) loop
    update public.stock_items
      set amount = greatest(0, amount - (v_change ->> 'delta')::numeric), updated_at = now()
      where user_id = (select auth.uid()) and name_key = lower(btrim(v_change ->> 'name'))
        and unit = v_change ->> 'unit';
  end loop;
  return true;
end;
$$;

-- For the sign-up form. Says only yes or no.
create function public.username_taken(p_username text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.profiles where username = lower(btrim(p_username)));
$$;

-- Gives a new account the username typed at sign-up. If it was taken a moment
-- earlier, sign-up still works and the app asks for another one.
create function public.create_profile_for_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_username text := lower(btrim(coalesce(new.raw_user_meta_data ->> 'username', '')));
begin
  if v_username ~ '^[a-z0-9_]{3,20}$' then
    insert into public.profiles (user_id, username) values (new.id, v_username) on conflict do nothing;
  end if;
  return new;
end;
$$;
create trigger create_profile_after_signup after insert on auth.users
  for each row execute function public.create_profile_for_new_user();

-- Sends a copy of one of my recipes to another user, by username.
create function public.share_recipe(p_recipe uuid, p_username text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_my_name text;
  v_to uuid;
  v_recipe public.recipes;
  v_items jsonb;
  v_share uuid;
begin
  if v_me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  select * into v_recipe from public.recipes where id = p_recipe and user_id = v_me;
  if v_recipe.id is null then
    raise exception 'Recipe not found' using errcode = 'P0002';
  end if;
  select username into v_my_name from public.profiles where user_id = v_me;
  if v_my_name is null then
    raise exception 'Choose a username first' using errcode = 'BT001';
  end if;
  select user_id into v_to from public.profiles where username = lower(btrim(p_username));
  if v_to is null then
    raise exception 'No user with this username' using errcode = 'BT002';
  end if;
  if v_to = v_me then
    raise exception 'This is your own username' using errcode = 'BT003';
  end if;
  if (select count(*) from public.recipe_shares
      where sender_id = v_me and created_at > now() - interval '1 day') >= 30 then
    raise exception 'Too many shares today' using errcode = 'BT004';
  end if;

  select coalesce(jsonb_agg(to_jsonb(i) - 'id' - 'recipe_id' - 'position' order by i.position), '[]')
    into v_items from public.recipe_items i where i.recipe_id = p_recipe;

  insert into public.recipe_shares (sender_id, sender_username, recipient_id, recipe_name, payload)
    values (v_me, v_my_name, v_to, v_recipe.name, jsonb_build_object(
      'recipe', to_jsonb(v_recipe) - 'id' - 'user_id' - 'created_at' - 'updated_at', 'items', v_items))
    returning id into v_share;
  insert into public.notifications (user_id, type, share_id, data)
    values (v_to, 'share', v_share, jsonb_build_object('from', v_my_name, 'recipe', v_recipe.name));
end;
$$;

-- Puts a recipe that was shared with me into my own recipes.
create function public.save_shared_recipe(p_share uuid)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_share public.recipe_shares;
  v_id uuid;
begin
  select * into v_share from public.recipe_shares
    where id = p_share and recipient_id = (select auth.uid()) for update;
  if v_share.id is null then
    raise exception 'Recipe not found' using errcode = 'P0002';
  end if;
  if v_share.saved_recipe_id is not null then
    return v_share.saved_recipe_id;
  end if;
  v_id := public.save_recipe(null, v_share.payload -> 'recipe', v_share.payload -> 'items');
  update public.recipe_shares set saved_recipe_id = v_id where id = p_share;
  return v_id;
end;
$$;

-- Counts one AI import. Returns false once today's limit is used up.
create function public.use_ai_import()
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uses integer;
begin
  if (select auth.uid()) is null then
    return false;
  end if;
  insert into public.ai_imports as a (user_id, uses) values ((select auth.uid()), 1)
    on conflict (user_id, day) do update set uses = a.uses + 1
    returning uses into v_uses;
  return v_uses <= 20;
end;
$$;

revoke execute on function
  public.log_batch(jsonb, jsonb), public.delete_batch(uuid), public.username_taken(text),
  public.create_profile_for_new_user(), public.share_recipe(uuid, text),
  public.save_shared_recipe(uuid), public.use_ai_import()
  from public, anon, authenticated;
grant execute on function
  public.log_batch(jsonb, jsonb), public.delete_batch(uuid), public.share_recipe(uuid, text),
  public.save_shared_recipe(uuid), public.use_ai_import()
  to authenticated;
grant execute on function public.username_taken(text) to anon, authenticated;

-- ---------- Limits, so one account cannot fill the database ----------
-- Every signed-in user may talk to the database directly, not only through the
-- app, so these limits live here and not in the app.
create function public.limit_rows()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count bigint;
  v_max bigint := tg_argv[0]::bigint;
begin
  if tg_table_name = 'recipe_items' then
    select count(*) into v_count from public.recipe_items where recipe_id = new.recipe_id;
  elsif tg_table_name = 'recipes' then
    select count(*) into v_count from public.recipes where user_id = new.user_id;
  elsif tg_table_name = 'ingredient_prices' then
    select count(*) into v_count from public.ingredient_prices where user_id = new.user_id and name_key <> lower(btrim(new.name));
  elsif tg_table_name = 'stock_items' then
    select count(*) into v_count from public.stock_items where user_id = new.user_id and name_key <> lower(btrim(new.name));
  elsif tg_table_name = 'batches' then
    select count(*) into v_count from public.batches where user_id = new.user_id;
  elsif tg_table_name = 'notifications' then
    -- A full inbox drops its oldest entries, so nobody can block it by filling it.
    delete from public.notifications where id in (
      select id from public.notifications where user_id = new.user_id order by created_at desc offset v_max - 1);
    return new;
  end if;
  if v_count >= v_max then
    raise exception 'Limit reached' using errcode = 'BT005';
  end if;
  return new;
end;
$$;
revoke execute on function public.limit_rows() from public, anon, authenticated;

create trigger limit_recipes       before insert on public.recipes           for each row execute function public.limit_rows(500);
create trigger limit_recipe_items  before insert on public.recipe_items      for each row execute function public.limit_rows(60);
create trigger limit_prices        before insert on public.ingredient_prices for each row execute function public.limit_rows(1000);
create trigger limit_stock         before insert on public.stock_items       for each row execute function public.limit_rows(1000);
create trigger limit_batches       before insert on public.batches           for each row execute function public.limit_rows(3000);
create trigger limit_notifications before insert on public.notifications     for each row execute function public.limit_rows(300);

alter table public.notifications add constraint notifications_data_size check (pg_column_size(data) < 8000);
alter table public.batches       add constraint batches_stock_size      check (pg_column_size(stock_changes) < 16000);

-- Row level security does not cover TRUNCATE, so nobody but the owner may have it.
revoke truncate, references, trigger on all tables in schema public from anon, authenticated;
