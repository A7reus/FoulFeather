import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fillKnockout, groupsOf, knockoutPairs, makeFixtures, roundRobin, standings } from '../src/lib/fixtures.ts';
import type { Match } from '../src/lib/types.ts';

const ids = (n: number) => Array.from({ length: n }, (_, i) => `t${i}`);

test('round robin: each pair meets once, nobody plays twice in a round', () => {
  for (let n = 2; n <= 9; n++) {
    const rounds = roundRobin(ids(n));
    const seen = new Set(rounds.flat().map((p) => [...p].sort().join()));
    assert.equal(rounds.flat().length, (n * (n - 1)) / 2);
    assert.equal(seen.size, (n * (n - 1)) / 2);
    for (const r of rounds) assert.equal(new Set(r.flat()).size, r.length * 2);
  }
});

test('knockout: each qualifier appears once and no same-group first match', () => {
  for (let g = 1; g <= 16; g++) for (const q of [1, 2]) {
    if (g * q < 2) continue;
    const pairs = knockoutPairs(g, q);
    const codes = pairs.flat().filter(Boolean);
    assert.equal(new Set(codes).size, g * q);
    assert.equal(codes.length, g * q);
    assert.ok(pairs.every((p) => p[0]));
    if (g > 1) for (const [a, b] of pairs) if (b) assert.notEqual(a[0], b[0], `${g} groups: ${a} v ${b}`);
  }
});

test('a whole tournament of any size ends with one champion', () => {
  for (let n = 3; n <= 40; n++) for (const q of [1, 2]) {
    const g = Math.max(q === 1 ? 2 : 1, Math.round(n / 4));
    if (Math.floor(n / g) < 2) continue;
    const all = makeFixtures('men', ids(n), g, q);
    const win = (m: Match) => {
      assert.ok(m.team_a && m.team_b && m.team_a !== m.team_b, `${n} teams: both sides known`);
      m.status = 'done'; m.winner = m.team_a; m.scores = [[21, 10], [21, 12]];
      const next = all.find((x) => x.id === m.next_match_id);
      if (next) next[m.next_side === 'a' ? 'team_a' : 'team_b'] = m.winner;
    };
    all.filter((m) => m.stage === 'group').forEach(win);
    for (const f of fillKnockout(all)) Object.assign(all.find((m) => m.id === f.id)!, f);
    const ko = all.filter((m) => m.stage === 'knockout').sort((a, b) => a.round - b.round);
    ko.forEach(win);
    assert.equal(ko.length, g * q - 1);
    assert.equal(ko.filter((m) => !m.next_match_id).length, 1);
  }
});

const game = (a: string, b: string, scores: [number, number][], winner: string) =>
  ({ team_a: a, team_b: b, scores, winner, status: 'done', stage: 'group', group_label: 'A' }) as Match;

test('standings: two level teams are split by head-to-head', () => {
  const t = standings([
    game('x', 'y', [[21, 19], [21, 19]], 'x'), game('x', 'z', [[0, 21], [0, 21]], 'z'),
    game('y', 'z', [[21, 0], [21, 0]], 'y'), game('x', 'w', [[21, 19], [21, 19]], 'x'),
    game('y', 'w', [[21, 0], [21, 0]], 'y'), game('z', 'w', [[0, 21], [0, 21]], 'w'),
  ]);
  assert.deepEqual(t.slice(0, 2).map((r) => r.team), ['x', 'y']);
});

test('standings: three level teams are split by game then point difference', () => {
  const t = standings([
    game('x', 'y', [[21, 5], [21, 5]], 'x'), game('y', 'z', [[21, 18], [18, 21], [21, 18]], 'y'), game('z', 'x', [[21, 19], [19, 21], [21, 19]], 'z'),
  ]);
  assert.deepEqual(t.map((r) => r.team), ['x', 'z', 'y']);
});

test('unfinished groups do not feed the knockout', () => {
  const all = makeFixtures('women', ids(8), 2, 2);
  const first = groupsOf(all)[0][1];
  first.forEach((m) => { m.status = 'done'; m.winner = m.team_a; m.scores = [[21, 1]]; });
  const teams = fillKnockout(all).flatMap((m) => [m.team_a, m.team_b]);
  assert.equal(teams.filter(Boolean).length, 2);
});
