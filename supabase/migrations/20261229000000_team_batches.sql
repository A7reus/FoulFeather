-- The bracket page lists approved teams with each player's batch.
-- Still names and batches only: no IDs, phones, emails or payments.
create or replace view public.public_teams with (security_invoker = false) as
  select t.id, t.division, t.name, p1.name as player1, p2.name as player2, p1.batch as batch1, p2.batch as batch2
  from public.teams t
  join public.players p1 on p1.team_id = t.id and p1.slot = 1
  join public.players p2 on p2.team_id = t.id and p2.slot = 2
  where t.status = 'approved';

notify pgrst, 'reload schema';
