-- Adds: people can delete their own account.
-- Only adds to what is there, so the version of the app already online keeps working.

-- Takes no arguments, so nobody can name someone else's account. Everything that
-- belongs to the account goes with it, because every table points at auth.users with
-- "on delete cascade". The one exception is recipes sent to other people: they keep
-- their copy, and it no longer points at the deleted account (sender_id becomes null).
create function public.delete_my_account()
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if (select auth.uid()) is null then
    raise exception 'Not signed in' using errcode = '42501';
  end if;
  delete from auth.users where id = (select auth.uid());
end;
$$;
revoke execute on function public.delete_my_account() from public, anon, authenticated;
grant execute on function public.delete_my_account() to authenticated;
