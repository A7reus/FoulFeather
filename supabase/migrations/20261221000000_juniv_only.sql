-- Only Jahangirnagar University accounts (@juniv.edu) may sign in and register.
-- Admins are exempt and may use any Google account.

create function public.juniv_email(e text) returns boolean
language sql immutable set search_path = '' as $$
  select coalesce(lower(e) ~ '^[^@[:space:]]+@([a-z0-9-]+\.)*juniv\.edu$', false)
$$;

-- Auth hook: refuses new accounts from outside the university, except admins.
-- Turn it on in the Supabase dashboard under Authentication > Hooks > Before User Created.
create function public.before_user_created(event jsonb) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  e text := lower(event -> 'user' ->> 'email');
begin
  if public.juniv_email(e) or exists (select 1 from public.admins where email = e) then
    return '{}'::jsonb;
  end if;
  return jsonb_build_object('error', jsonb_build_object(
    'http_code', 403, 'message', 'Please sign in with your @juniv.edu account.'));
end $$;
revoke execute on function public.before_user_created(jsonb) from public, anon, authenticated;
grant execute on function public.before_user_created(jsonb) to supabase_auth_admin;
grant usage on schema public to supabase_auth_admin;

-- Registering now needs a signed-in @juniv.edu Google account that belongs to one
-- of the two players. Both players need @juniv.edu addresses. Admins may enter
-- any team on someone's behalf.
alter function public.register_team(jsonb) rename to register_team_unchecked;
revoke execute on function public.register_team_unchecked(jsonb) from public, anon, authenticated;

create function public.register_team(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  me text := public.verified_email();
  emails text[] := array(select lower(btrim(x ->> 'email')) from jsonb_array_elements(coalesce(p -> 'players', '[]')) x);
begin
  if me is null then raise exception 'Please sign in with your @juniv.edu Google account first.'; end if;
  if not public.is_admin() then
    if not public.juniv_email(me) then raise exception 'Please sign in with your @juniv.edu account.'; end if;
    if not me = any(emails) then raise exception 'You must be one of the two players.'; end if;
  end if;
  if exists (select 1 from unnest(emails) e where not public.juniv_email(e)) then
    raise exception 'Both players need a @juniv.edu email address.';
  end if;
  return public.register_team_unchecked(p);
end $$;
revoke execute on function public.register_team(jsonb) from public;
grant execute on function public.register_team(jsonb) to anon, authenticated; -- anon gets the sign-in message
