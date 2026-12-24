-- Certificate check for the public /verify page and the QR code on each certificate.
-- A code is the team's entry code plus the player's slot, like FF-M-3A7C21-1.
-- Nothing is confirmed until an organiser allows certificates in Settings, and only for approved teams.
-- Only the names, team and award are returned, which the bracket shows publicly anyway.

create function public.verify_certificate(p_code text)
returns table (code text, player text, partner text, team text, division text, award text)
language sql stable security definer set search_path = '' as $$
  select t.ref || '-' || me.slot, me.name, mate.name, t.name, t.division,
         case when f.winner = t.id then 'Champion' when f.winner is not null then 'Runner-up' else 'Participant' end
  from public.teams t
  join public.players me on me.team_id = t.id
  join public.players mate on mate.team_id = t.id and mate.slot <> me.slot
  left join public.matches f on f.division = t.division and f.stage = 'knockout' and f.next_match_id is null
       and t.id in (f.team_a, f.team_b)
  where (select s.certificates_open from public.settings s where s.id = 1)
    and t.status = 'approved'
    and t.ref || '-' || me.slot = upper(btrim(p_code))
$$;

grant execute on function public.verify_certificate(text) to anon, authenticated;

notify pgrst, 'reload schema';
