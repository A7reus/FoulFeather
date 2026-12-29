// Placeholder data shown until Supabase is connected. Pages label it as a sample.
import { fillKnockout, makeFixtures } from './fixtures.ts';
import type { Division, Match, Post, Team } from './types.ts';

function rng(seed: number) {
  return () => (seed = (seed * 16807) % 2147483647) / 2147483647;
}

export function sampleTeams(division: Division): Team[] {
  return Array.from({ length: 12 }, (_, i) => {
    const n = String(i + 1).padStart(2, '0');
    return { id: `${division}-${n}`, division, name: `Team ${n}`, player1: `Player ${n}A`, player2: `Player ${n}B`, batch1: String(30 + (i % 5)), batch2: String(30 + ((i * 2) % 5)) };
  });
}

function play(m: Match, random: () => number) {
  const game = (aWins: boolean): [number, number] => {
    const low = 9 + Math.floor(random() * 11);
    return aWins ? [21, low] : [low, 21];
  };
  const a = random() < 0.5;
  m.scores = random() < 0.35 ? [game(a), game(!a), game(a)] : [game(a), game(a)];
  m.status = 'done';
  m.winner = a ? m.team_a : m.team_b;
}

export function sampleMatches(division: Division): Match[] {
  const random = rng(division === 'men' ? 32 : 1342);
  const all = makeFixtures(division, sampleTeams(division).map((t) => t.id), 4, 2, random);
  all.forEach((m, i) => { m.id = `${division}-m${i}`; m.court = `Court ${1 + (i % 2)}`; });
  // ids changed, so link the bracket again by position
  const ko = all.filter((m) => m.stage === 'knockout');
  for (const m of ko) m.next_match_id = ko.find((n) => n.round === m.round + 1 && n.slot === m.slot >> 1)?.id ?? null;
  all.filter((m) => m.stage === 'group').forEach((m) => play(m, random));
  for (const f of fillKnockout(all)) Object.assign(all.find((m) => m.id === f.id)!, f);
  ko.filter((m) => m.round === 1).slice(0, 3).forEach((m) => {
    play(m, random);
    const next = ko.find((n) => n.id === m.next_match_id)!;
    next[m.next_side === 'a' ? 'team_a' : 'team_b'] = m.winner;
  });
  const live = ko.find((m) => m.round === 1 && m.slot === 3)!;
  live.status = 'live';
  live.scores = [[21, 18], [11, 14]];
  return all;
}

const post = (slug: string, title: string, category: Post['category'], excerpt: string, body: string, day: number): Post => ({
  id: slug, slug, title, category, excerpt, body, pinned: day === 3, published: true, published_at: `2026-12-1${day}T12:00:00Z`,
});

export const samplePosts: Post[] = [
  post('sample-announcement', 'Sample announcement', 'announcement', 'This is where announcements will appear.',
    'This is a **sample post**. Real posts are written on the admin page.\n\n## What a post can have\n\n- Headings and lists\n- Links and images\n- Bangla text: শাটল আকাশে!\n\n> Posts use simple Markdown.', 3),
  post('sample-schedule', 'Sample schedule update', 'schedule', 'Match days and court changes will be posted here.', 'Dates and venue will be announced.', 2),
  post('sample-results', 'Sample results', 'results', 'Round-ups after each match day will be posted here.', 'Results will appear here once play begins.', 1),
];
