// Tournament maths: groups, round robin, standings, knockout. No I/O.
import type { Division, Match } from './types.ts';

export interface Row { team: string; played: number; won: number; lost: number; games: number; points: number }

const letter = (i: number) => String.fromCharCode(65 + i);

export function suggestGroups(teams: number) {
  return Math.max(1, Math.round(teams / 4));
}

/** Every team meets every other once. Returns rounds of pairs. */
export function roundRobin(ids: string[]): [string, string][][] {
  const list: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const rounds: [string, string][][] = [];
  for (let r = 0; r < list.length - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < list.length / 2; i++) {
      const a = list[i], b = list[list.length - 1 - i];
      if (a && b) pairs.push([a, b]);
    }
    rounds.push(pairs);
    list.splice(1, 0, list.pop()!);
  }
  return rounds;
}

function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) {
    const n = order.length * 2 + 1;
    order = order.flatMap((s) => [s, n - s]);
  }
  return order;
}

/** First-round pairs as codes like 'A1' v 'C2'. null is a bye. */
export function knockoutPairs(groups: number, qualifiers: number): [string, string | null][] {
  const seeds: string[] = [];
  for (let q = 1; q <= qualifiers; q++) for (let g = 0; g < groups; g++) seeds.push(letter(g) + q);
  let size = 2;
  while (size < seeds.length) size *= 2;
  const order = seedOrder(size).map((s) => seeds[s - 1] ?? null);
  const pairs: [string, string | null][] = [];
  for (let i = 0; i < size; i += 2) pairs.push([order[i]!, order[i + 1]]);
  // Teams from one group should not meet again straight away.
  const clash = (p: [string, string | null]) => !!p[1] && p[0][0] === p[1][0];
  for (const p of pairs) {
    if (!clash(p)) continue;
    const other = pairs.find((o) => o !== p && o[1] && o[1][0] !== p[0][0] && p[1]![0] !== o[0][0]);
    if (other) [p[1], other[1]] = [other[1], p[1]];
  }
  return pairs;
}

export function makeFixtures(division: Division, teams: string[], groups: number, qualifiers: number, random = Math.random): Match[] {
  const ids = [...teams];
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const pools: string[][] = Array.from({ length: groups }, () => []);
  ids.forEach((id, i) => pools[i % groups].push(id));
  if (Math.min(...pools.map((p) => p.length)) < Math.max(2, qualifiers)) throw new Error('Not enough teams for that many groups.');
  if (groups * qualifiers < 2) throw new Error('At least two teams must qualify for the knockout.');

  const blank = (over: Partial<Match>): Match => ({
    id: crypto.randomUUID(), division, stage: 'group', group_label: null, round: 1, slot: 0,
    team_a: null, team_b: null, a_src: null, b_src: null, next_match_id: null, next_side: null,
    scores: [], status: 'scheduled', winner: null, scheduled_at: null, court: '', ...over,
  });

  const out: Match[] = [];
  pools.forEach((pool, g) =>
    roundRobin(pool).forEach((pairs, r) =>
      pairs.forEach(([a, b], s) => out.push(blank({ group_label: letter(g), round: r + 1, slot: s, team_a: a, team_b: b })))));

  const pairs = knockoutPairs(groups, qualifiers);
  const rounds: (Match | null)[][] = [];
  for (let n = pairs.length, r = 1; n >= 1; n /= 2, r++) {
    rounds.push(Array.from({ length: n }, (_, s) =>
      r === 1 && !pairs[s][1] ? null : blank({ stage: 'knockout', round: r, slot: s })));
  }
  rounds[0].forEach((m, s) => {
    if (m) [m.a_src, m.b_src] = pairs[s];
    else rounds[1][s >> 1]![s % 2 ? 'b_src' : 'a_src'] = pairs[s][0];
  });
  rounds.forEach((ms, r) => ms.forEach((m, s) => {
    const next = rounds[r + 1]?.[s >> 1];
    if (m && next) { m.next_match_id = next.id; m.next_side = s % 2 ? 'b' : 'a'; }
  }));
  return out.concat(rounds.flat().filter((m): m is Match => !!m));
}

/** Wins, then head-to-head if exactly two are level, then game and point difference. */
export function standings(matches: Match[]): Row[] {
  const rows = new Map<string, Row>();
  const row = (t: string) => rows.get(t) ?? rows.set(t, { team: t, played: 0, won: 0, lost: 0, games: 0, points: 0 }).get(t)!;
  for (const m of matches) {
    if (!m.team_a || !m.team_b) continue;
    const a = row(m.team_a), b = row(m.team_b);
    if (m.status !== 'done') continue;
    a.played++; b.played++;
    const [w, l] = m.winner === m.team_a ? [a, b] : [b, a];
    w.won++; l.lost++;
    for (const [x, y] of m.scores) {
      a.games += Math.sign(x - y); b.games += Math.sign(y - x);
      a.points += x - y; b.points += y - x;
    }
  }
  const list = [...rows.values()];
  return list.sort((x, y) => {
    if (x.won !== y.won) return y.won - x.won;
    if (list.filter((r) => r.won === x.won).length === 2) {
      const m = matches.find((m) => m.status === 'done' && [m.team_a, m.team_b].includes(x.team) && [m.team_a, m.team_b].includes(y.team));
      if (m) return m.winner === x.team ? -1 : 1;
    }
    return y.games - x.games || y.points - x.points || 0;
  });
}

export function groupsOf(matches: Match[]): [string, Match[]][] {
  const map = new Map<string, Match[]>();
  for (const m of matches) if (m.stage === 'group') map.set(m.group_label!, [...(map.get(m.group_label!) ?? []), m]);
  return [...map].sort(([a], [b]) => a.localeCompare(b));
}

/** Knockout rows with a_src/b_src turned into real teams. Groups still playing stay empty. */
export function fillKnockout(matches: Match[]): Match[] {
  const place = new Map<string, string>();
  for (const [label, ms] of groupsOf(matches)) {
    if (ms.every((m) => m.status === 'done')) standings(ms).forEach((r, i) => place.set(label + (i + 1), r.team));
  }
  return matches.filter((m) => m.stage === 'knockout' && (m.a_src || m.b_src)).map((m) => ({
    ...m,
    team_a: m.a_src ? place.get(m.a_src) ?? null : m.team_a,
    team_b: m.b_src ? place.get(m.b_src) ?? null : m.team_b,
  }));
}

/** Team that took more games, or null while level. */
export function leader(m: Pick<Match, 'team_a' | 'team_b' | 'scores'>): string | null {
  const d = m.scores.reduce((n, [a, b]) => n + Math.sign(a - b), 0);
  return d > 0 ? m.team_a : d < 0 ? m.team_b : null;
}

export function roundName(round: number, total: number): string {
  return ['Final', 'Semi-finals', 'Quarter-finals'][total - round] ?? `Round of ${2 ** (total - round + 1)}`;
}

export function sourceName(src: string | null): string {
  if (!src) return 'To be decided';
  const place = { 1: 'winner', 2: 'runner-up' }[src.slice(1)] ?? `no. ${src.slice(1)}`;
  return `Group ${src[0]} ${place}`;
}
