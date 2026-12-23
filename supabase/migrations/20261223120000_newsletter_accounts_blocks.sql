-- The newsletter is now for accounts with a confirmed email, people can block senders,
-- and nobody can start an AI import any more.

-- ---------- Newsletter: only your own, confirmed email ----------
-- The list is still empty. If it were not, the next line would stop everything here
-- and change nothing, so no subscriber can get lost.
alter table public.newsletter_subscribers
  add column user_id uuid not null unique references auth.users (id) on delete cascade;

-- The old way in took any email from anyone.
drop function public.subscribe_newsletter(text, text);

-- You can see that you are subscribed, and nothing about anyone else.
create policy "see own subscription" on public.newsletter_subscribers for select to authenticated
  using ((select auth.uid()) = user_id);
grant select (user_id) on public.newsletter_subscribers to authenticated;

-- Subscribes or unsubscribes the person who asks. The email comes from the account.
create function public.set_newsletter(p_on boolean, p_lang text default 'en')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_email text;
begin
  if v_me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if p_on is not true then
    delete from public.newsletter_subscribers where user_id = v_me;
    return;
  end if;
  select lower(btrim(email)) into v_email from auth.users where id = v_me and email_confirmed_at is not null;
  if v_email is null then
    raise exception 'Confirm your email first' using errcode = 'BT006';
  end if;
  insert into public.newsletter_subscribers (user_id, email, lang)
    values (v_me, v_email, case when p_lang = 'ar' then 'ar' else 'en' end)
    on conflict (user_id) do update set email = excluded.email, lang = excluded.lang;
end;
$$;
revoke execute on function public.set_newsletter(boolean, text) from public, anon, authenticated;
grant execute on function public.set_newsletter(boolean, text) to authenticated;

-- ---------- Blocking ----------
create table public.user_blocks (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null references auth.users (id) on delete cascade,
  blocked_id uuid not null references auth.users (id) on delete cascade,
  username   text not null,
  created_at timestamptz not null default now(),
  unique (user_id, blocked_id)
);
create index user_blocks_blocked_idx on public.user_blocks (blocked_id);
alter table public.user_blocks enable row level security;
create policy "see own blocks" on public.user_blocks for select to authenticated
  using ((select auth.uid()) = user_id);
create policy "undo own blocks" on public.user_blocks for delete to authenticated
  using ((select auth.uid()) = user_id);
revoke all on public.user_blocks from public, anon, authenticated;
grant select, delete on public.user_blocks to authenticated;

-- Blocks whoever sent me this recipe. Goes by the account, not the name, so changing
-- the username does not get around it.
create function public.block_sender(p_share uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_me uuid := (select auth.uid());
  v_sender uuid;
  v_name text;
begin
  select sender_id, sender_username into v_sender, v_name from public.recipe_shares
    where id = p_share and recipient_id = v_me;
  if v_sender is null then
    raise exception 'Sender not found' using errcode = 'P0002';
  end if;
  if (select count(*) from public.user_blocks where user_id = v_me) >= 500 then
    raise exception 'Limit reached' using errcode = 'BT005';
  end if;
  insert into public.user_blocks (user_id, blocked_id, username) values (v_me, v_sender, v_name)
    on conflict (user_id, blocked_id) do nothing;
end;
$$;
revoke execute on function public.block_sender(uuid) from public, anon, authenticated;
grant execute on function public.block_sender(uuid) to authenticated;

-- Same as before, plus the block check. A blocked sender gets no hint about it.
create or replace function public.share_recipe(p_recipe uuid, p_username text, p_note text default '')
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
  v_note text := btrim(coalesce(p_note, ''));
begin
  if v_me is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  if char_length(v_note) > 280 then
    raise exception 'Message too long' using errcode = '22001';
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
  if exists (select 1 from public.user_blocks where user_id = v_to and blocked_id = v_me) then
    return;
  end if;

  select coalesce(jsonb_agg(to_jsonb(i) - 'id' - 'recipe_id' - 'position' order by i.position), '[]')
    into v_items from public.recipe_items i where i.recipe_id = p_recipe;

  insert into public.recipe_shares (sender_id, sender_username, recipient_id, recipe_name, payload)
    values (v_me, v_my_name, v_to, v_recipe.name, jsonb_build_object(
      'recipe', to_jsonb(v_recipe) - 'id' - 'user_id' - 'created_at' - 'updated_at', 'items', v_items))
    returning id into v_share;
  insert into public.notifications (user_id, type, share_id, data)
    values (v_to, 'share', v_share, jsonb_strip_nulls(jsonb_build_object(
      'from', v_my_name, 'recipe', v_recipe.name, 'note', nullif(v_note, ''))));
end;
$$;

-- ---------- AI is gone from the app ----------
revoke execute on function public.use_ai_import() from public, anon, authenticated;
