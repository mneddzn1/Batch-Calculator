-- Adds: the newsletter list, and a short message that goes with a shared recipe.
-- Only adds to what is there, so the version of the app already online keeps working.

-- ---------- Newsletter ----------
-- Nobody can read this list through the website or the API, not even signed-in
-- users. Only the project owner sees it, in the Supabase dashboard.
create table public.newsletter_subscribers (
  id         uuid primary key default gen_random_uuid(),
  email      text not null unique
             check (char_length(email) <= 254 and email ~ '^[a-z0-9][a-z0-9._%+-]*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$'),
  lang       text not null default 'en' check (lang in ('en', 'ar')),
  created_at timestamptz not null default now()
);
create index newsletter_created_idx on public.newsletter_subscribers (created_at);
alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from public, anon, authenticated;

-- The only way in. Gives the same answer whether or not the email was already
-- there, so nobody can use it to find out who subscribed.
create function public.subscribe_newsletter(p_email text, p_lang text default 'en')
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_email text := lower(btrim(coalesce(p_email, '')));
begin
  if char_length(v_email) > 254
     or v_email !~ '^[a-z0-9][a-z0-9._%+-]*@([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,24}$' then
    raise exception 'Not a valid email' using errcode = 'BT006';
  end if;
  -- Stops a robot from filling the database, even one that skips our website.
  if (select count(*) from public.newsletter_subscribers where created_at > now() - interval '1 hour') >= 300
     or (select count(*) from public.newsletter_subscribers) >= 100000 then
    raise exception 'Too many sign-ups right now' using errcode = 'BT007';
  end if;
  insert into public.newsletter_subscribers (email, lang)
    values (v_email, case when p_lang = 'ar' then 'ar' else 'en' end)
    on conflict (email) do nothing;
end;
$$;
revoke execute on function public.subscribe_newsletter(text, text) from public, anon, authenticated;
grant execute on function public.subscribe_newsletter(text, text) to anon, authenticated;

-- ---------- A message with a shared recipe ----------
-- Same as before, plus p_note. Older app versions do not send it.
drop function public.share_recipe(uuid, text);
create function public.share_recipe(p_recipe uuid, p_username text, p_note text default '')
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
revoke execute on function public.share_recipe(uuid, text, text) from public, anon, authenticated;
grant execute on function public.share_recipe(uuid, text, text) to authenticated;
