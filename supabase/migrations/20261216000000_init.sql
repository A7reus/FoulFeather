-- FoulFeather database. Paste this whole file into the Supabase SQL editor once.
-- Personal data (teams, players) is readable by admins only. Everything public
-- goes through public_teams, matches, posts and settings.

-- ---------------------------------------------------------------- tables

create table public.admins (
  email text primary key check (email = lower(email))
);

create table public.settings (
  id int primary key default 1 check (id = 1),
  dates text not null default 'To be announced',
  venue text not null default 'To be announced',
  deadline timestamptz,
  registration_open boolean not null default false,
  certificates_open boolean not null default false,
  fee int not null default 200 check (fee >= 0),
  bkash text not null default '',
  nagad text not null default '',
  contact text not null default ''
);
insert into public.settings (id) values (1);

create table public.teams (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  ref text not null unique,
  division text not null check (division in ('men', 'women')),
  name text not null check (length(name) between 2 and 30),
  pay_method text not null check (pay_method in ('bkash', 'nagad')),
  trx_id text not null check (trx_id ~ '^[A-Z0-9]{6,20}$'),
  pay_from text not null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected')),
  note text not null default ''
);
create unique index teams_trx_key on public.teams (trx_id) where status <> 'rejected';
create unique index teams_name_key on public.teams (division, lower(name)) where status <> 'rejected';

create table public.players (
  team_id uuid not null references public.teams on delete cascade,
  slot int not null check (slot in (1, 2)),
  name text not null check (length(name) between 2 and 60),
  batch text not null check (length(batch) between 1 and 20),
  student_id text not null check (student_id ~ '^[A-Z0-9/-]{3,25}$'),
  phone text not null check (phone ~ '^01[3-9][0-9]{8}$'),
  email text not null check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and length(email) <= 120),
  active boolean not null default true, -- false once the team is rejected
  primary key (team_id, slot)
);
create unique index players_student_key on public.players (student_id) where active;
create unique index players_email_key on public.players (email) where active;

create table public.matches (
  id uuid primary key default gen_random_uuid(),
  division text not null check (division in ('men', 'women')),
  stage text not null check (stage in ('group', 'knockout')),
  group_label text,
  round int not null,
  slot int not null,
  team_a uuid references public.teams,
  team_b uuid references public.teams,
  a_src text, -- where the team comes from, e.g. 'A1' = winner of group A
  b_src text,
  next_match_id uuid references public.matches on delete set null,
  next_side text check (next_side in ('a', 'b')),
  scores jsonb not null default '[]',
  status text not null default 'scheduled' check (status in ('scheduled', 'live', 'done')),
  winner uuid references public.teams,
  scheduled_at timestamptz,
  court text not null default '',
  check ((status = 'done') = (winner is not null)),
  check (winner is null or winner = team_a or winner = team_b)
);
create index matches_division on public.matches (division, stage, round, slot);

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  title text not null check (length(title) between 2 and 120),
  excerpt text not null default '',
  body text not null default '',
  category text not null default 'announcement' check (category in ('announcement', 'schedule', 'results')),
  pinned boolean not null default false,
  published boolean not null default false,
  published_at timestamptz not null default now()
);

-- ---------------------------------------------------------------- identity

-- Only an address that Google has verified counts. An email/password account
-- using someone else's address gets nothing.
create function public.verified_email() returns text
language sql stable set search_path = '' as $$
  select case when auth.jwt() -> 'app_metadata' -> 'providers' ? 'google'
              then lower(auth.jwt() ->> 'email') end
$$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.admins where email = public.verified_email())
$$;

-- ---------------------------------------------------------------- public view

-- Runs as its owner on purpose: shows names of approved teams, nothing else.
create view public.public_teams with (security_invoker = false) as
  select t.id, t.division, t.name, p1.name as player1, p2.name as player2
  from public.teams t
  join public.players p1 on p1.team_id = t.id and p1.slot = 1
  join public.players p2 on p2.team_id = t.id and p2.slot = 2
  where t.status = 'approved';

-- ---------------------------------------------------------------- registration

create function public.sync_player_active() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.players set active = (new.status <> 'rejected') where team_id = new.id;
  return new;
end $$;
create trigger team_status after update of status on public.teams
  for each row when (old.status is distinct from new.status)
  execute function public.sync_player_active();

create function public.clean_phone(p text) returns text
language sql immutable set search_path = '' as $$
  select regexp_replace(regexp_replace(coalesce(p, ''), '[\s()+-]', '', 'g'), '^88', '')
$$;

create function public.register_team(p jsonb) returns text
language plpgsql security definer set search_path = '' as $$
declare
  s public.settings;
  new_id uuid := gen_random_uuid();
  new_ref text;
  pl jsonb;
  i int;
  bad text;
begin
  select * into s from public.settings where id = 1;
  if not s.registration_open then raise exception 'Registration is closed.'; end if;
  if s.deadline is not null and now() > s.deadline then
    raise exception 'The registration deadline has passed.';
  end if;

  new_ref := 'FF-' || upper(left(p ->> 'division', 1)) || '-' || upper(substr(replace(new_id::text, '-', ''), 1, 6));
  insert into public.teams (id, ref, division, name, pay_method, trx_id, pay_from)
  values (new_id, new_ref, p ->> 'division', regexp_replace(btrim(p ->> 'name'), '\s+', ' ', 'g'), p ->> 'pay_method',
          upper(btrim(p ->> 'trx_id')), public.clean_phone(p ->> 'pay_from'));

  for i in 1..2 loop
    pl := p -> 'players' -> (i - 1);
    insert into public.players (team_id, slot, name, batch, student_id, phone, email)
    values (new_id, i, regexp_replace(btrim(pl ->> 'name'), '\s+', ' ', 'g'), btrim(pl ->> 'batch'), upper(btrim(pl ->> 'student_id')),
            public.clean_phone(pl ->> 'phone'), lower(btrim(pl ->> 'email')));
  end loop;
  return new_ref;
exception
  when unique_violation then
    get stacked diagnostics bad = constraint_name;
    raise exception '%', case bad
      when 'teams_trx_key' then 'This transaction ID has already been used.'
      when 'teams_name_key' then 'Another team already has this name.'
      when 'players_student_key' then format('Player %s''s student ID is already registered.', i)
      when 'players_email_key' then format('Player %s''s email is already registered.', i)
      else 'This entry already exists.' end;
  when check_violation or not_null_violation then
    raise exception 'Some details are missing or not valid. Please check the form.';
end $$;

-- ---------------------------------------------------------------- participant portal

create function public.my_entry()
returns table (ref text, slot int, player text, partner text, team text, division text, status text, note text, award text)
language sql stable security definer set search_path = '' as $$
  select t.ref, me.slot, me.name, mate.name, t.name, t.division, t.status, t.note,
         case when f.winner = t.id then 'Champion' when f.winner is not null then 'Runner-up' else 'Participant' end
  from public.players me
  join public.teams t on t.id = me.team_id
  join public.players mate on mate.team_id = t.id and mate.slot <> me.slot
  left join public.matches f on f.division = t.division and f.stage = 'knockout' and f.next_match_id is null
       and t.id in (f.team_a, f.team_b)
  where me.email = public.verified_email()
  order by me.active desc, t.created_at desc
  limit 1
$$;

-- ---------------------------------------------------------------- admin actions

create function public.require_admin() returns void
language plpgsql stable set search_path = '' as $$
begin
  if not public.is_admin() then raise exception 'Admins only.' using errcode = '42501'; end if;
end $$;

-- Replaces every fixture of one tournament in a single step.
create function public.replace_fixtures(p_division text, p_rows jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  delete from public.matches where division = p_division;
  insert into public.matches (id, division, stage, group_label, round, slot, team_a, team_b, a_src, b_src, next_match_id, next_side)
  select r.id, p_division, r.stage, r.group_label, r.round, r.slot, r.team_a, r.team_b, r.a_src, r.b_src, r.next_match_id, r.next_side
  from jsonb_populate_recordset(null::public.matches, p_rows) r;
end $$;

-- Puts group qualifiers into the knockout. Refused once the knockout has begun.
create function public.fill_knockout(p_division text, p_rows jsonb) returns void
language plpgsql security definer set search_path = '' as $$
begin
  perform public.require_admin();
  if exists (select 1 from public.matches where division = p_division and stage = 'knockout' and status <> 'scheduled') then
    raise exception 'The knockout has already started.';
  end if;
  update public.matches m
  set team_a = case when m.a_src is null then m.team_a else r.team_a end,
      team_b = case when m.b_src is null then m.team_b else r.team_b end
  from jsonb_populate_recordset(null::public.matches, p_rows) r
  where m.id = r.id and m.division = p_division and m.stage = 'knockout';
end $$;

-- Saves a result and moves the winner along the bracket.
create function public.save_result(p_match uuid, p_scores jsonb, p_status text, p_winner uuid) returns void
language plpgsql security definer set search_path = '' as $$
declare
  m public.matches;
  n public.matches;
  win uuid := case when p_status = 'done' then p_winner end;
begin
  perform public.require_admin();
  select * into m from public.matches where id = p_match for update;
  if m.id is null then raise exception 'Match not found.'; end if;
  if p_status <> 'scheduled' and (m.team_a is null or m.team_b is null) then
    raise exception 'Both teams must be known first.';
  end if;
  if p_status = 'done' and (win is null or win not in (m.team_a, m.team_b)) then
    raise exception 'Pick a winner first.';
  end if;

  if m.next_match_id is not null then
    select * into n from public.matches where id = m.next_match_id for update;
    if (case m.next_side when 'a' then n.team_a else n.team_b end) is distinct from win then
      if n.status <> 'scheduled' then
        raise exception 'The next match has already started. Reset that one first.';
      end if;
      if m.next_side = 'a' then update public.matches set team_a = win where id = n.id;
      else update public.matches set team_b = win where id = n.id; end if;
    end if;
  elsif m.stage = 'group' and exists (
    select 1 from public.matches where division = m.division and stage = 'knockout' and status <> 'scheduled'
  ) then
    raise exception 'The knockout has started, so group results are locked.';
  end if;

  update public.matches set scores = coalesce(p_scores, '[]'), status = p_status, winner = win where id = p_match;
end $$;

-- ---------------------------------------------------------------- access rules

alter table public.admins enable row level security;
alter table public.settings enable row level security;
alter table public.teams enable row level security;
alter table public.players enable row level security;
alter table public.matches enable row level security;
alter table public.posts enable row level security;

revoke all on public.admins, public.settings, public.teams, public.players, public.matches, public.posts, public.public_teams from anon, authenticated;
grant usage on schema public to anon, authenticated;
grant select on public.settings, public.matches, public.posts, public.public_teams to anon, authenticated;
grant update on public.settings to authenticated;
grant select, update, delete on public.teams to authenticated;
grant select on public.players to authenticated;
grant update (scheduled_at, court) on public.matches to authenticated;
grant insert, update, delete on public.posts to authenticated;

create policy "read settings" on public.settings for select using (true);
create policy "admin edits settings" on public.settings for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin reads teams" on public.teams for select to authenticated using (public.is_admin());
create policy "admin edits teams" on public.teams for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes teams" on public.teams for delete to authenticated using (public.is_admin());
create policy "admin reads players" on public.players for select to authenticated using (public.is_admin());
create policy "read matches" on public.matches for select using (true);
create policy "admin edits matches" on public.matches for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "read published posts" on public.posts for select using (published and published_at <= now());
create policy "admin reads posts" on public.posts for select to authenticated using (public.is_admin());
create policy "admin adds posts" on public.posts for insert to authenticated with check (public.is_admin());
create policy "admin edits posts" on public.posts for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admin deletes posts" on public.posts for delete to authenticated using (public.is_admin());

revoke execute on all functions in schema public from public, anon, authenticated;
grant execute on function public.register_team(jsonb), public.is_admin(), public.verified_email() to anon, authenticated;
grant execute on function public.my_entry(), public.replace_fixtures(text, jsonb), public.fill_knockout(text, jsonb),
  public.save_result(uuid, jsonb, text, uuid) to authenticated;
