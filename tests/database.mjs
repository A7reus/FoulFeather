// Checks the real database rules. Needs Docker:
//   pnpm supabase start && pnpm supabase db reset && pnpm test:db
// It only ever talks to the local stack.
import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { createClient } from '@supabase/supabase-js';
import { fillKnockout, makeFixtures } from '../src/lib/fixtures.ts';

const env = JSON.parse(execSync('pnpm -s supabase status -o json', { stdio: ['ignore', 'pipe', 'ignore'] }).toString());
const client = (key) => createClient(env.API_URL, key, { auth: { persistSession: false } });
const root = client(env.SECRET_KEY), anon = client(env.PUBLISHABLE_KEY);
const good = async (q) => { const { data, error } = await q; assert.equal(error, null, error?.message); return data; };
const bad = async (q, text) => { const { error } = await q; assert.ok(error, 'should have failed'); if (text) assert.match(error.message, text); };
const none = async (q) => { const { data, error } = await q; assert.ok(error || !data?.length, 'should return nothing'); };

async function person(email, google = true) {
  const c = client(env.PUBLISHABLE_KEY);
  await good(root.auth.admin.createUser({ email, password: 'local-test-only', email_confirm: true, ...(google && { app_metadata: { provider: 'google', providers: ['google'] } }) }));
  await good(c.auth.signInWithPassword({ email, password: 'local-test-only' }));
  return c;
}
const entry = (n, over = {}) => ({
  division: 'men', name: `Team ${n}`, pay_method: 'bkash', trx_id: `TRX${String(n).padStart(5, '0')}`, pay_from: '01712345678',
  players: [1, 2].map((s) => ({ name: `Player ${n}-${s}`, batch: '32', student_id: `id-${n}-${s}`, phone: '+880 1712-345678', email: `P${n}.${s}@JUNIV.edu` })), ...over,
});
const join = (c, p) => c.rpc('register_team', { p });
const people = {};
const signer = async (n) => (people[n] ??= await person(`p${n}.1@juniv.edu`)); // player 1 of team n

execSync(`docker exec -i supabase_db_${process.cwd().split('/').pop()} psql -U postgres -v ON_ERROR_STOP=1`, { input: "insert into public.admins values ('boss@example.com'); truncate public.teams, public.matches, public.posts, public.photos cascade;" });

// sign-up: only @juniv.edu accounts, plus admins on any address
await bad(client(env.PUBLISHABLE_KEY).auth.signUp({ email: 'outsider@gmail.com', password: 'local-test-only' }), /juniv/); // admin-made accounts skip the hook
await bad(join(anon, entry(1)), /sign in/);
await bad(join(await signer(1), entry(1)), /closed/);
const boss = await person('boss@example.com');

// event link
await good(boss.from('settings').update({ event_url: 'https://example.com/event' }).eq('id', 1));
assert.equal((await good(anon.from('settings').select('event_url').single())).event_url, 'https://example.com/event');
await bad(boss.from('settings').update({ event_url: 'javascript:alert(1)' }).eq('id', 1), /check/);

// registration
await good(boss.from('settings').update({ registration_open: true }).eq('id', 1));
await bad(join(await signer(1), entry(2)), /one of the two players/);
await bad(join(await signer(2), entry(2, { players: [entry(2).players[0], { ...entry(2).players[1], email: 'friend@gmail.com' }] })), /juniv/);
assert.match(await good(join(await signer(1), entry(1))), /^FF-M-[0-9A-F]{6}$/);
await bad(join(await signer(2), entry(2, { trx_id: 'trx00001' })), /transaction ID/);
await bad(join(await signer(2), entry(2, { name: 'team 1' })), /name/);
await bad(join(await signer(1), entry(2, { players: entry(1).players })), /already registered/);
await bad(join(await signer(2), entry(2, { players: [entry(2).players[0], { ...entry(2).players[1], phone: '123' }] })), /not valid/);
await bad(join(await signer(2), entry(2, { players: [entry(2).players[0]] })), /not valid/);
await bad(join(await signer(2), entry(2, { division: 'mixed' })), /not valid/);
for (let n = 2; n <= 9; n++) await good(join(await signer(n), entry(n)));
await good(boss.from('settings').update({ deadline: '2020-01-01T00:00:00Z' }).eq('id', 1));
await bad(join(await signer(10), entry(10)), /deadline/);
await good(boss.from('settings').update({ deadline: null }).eq('id', 1));

// privacy: visitors, participants and fake admins see no personal data
const p1 = await signer(1), fake = await person('fake@juniv.edu', false);
for (const c of [anon, p1, fake]) {
  for (const t of ['teams', 'players', 'admins']) await none(c.from(t).select('*'));
  assert.deepEqual(await good(c.from('public_teams').select('*')), []);
  await none(c.from('settings').update({ fee: 1 }).eq('id', 1).select());
  await none(c.from('posts').insert({ slug: 'x', title: 'hack' }).select());
  await none(c.from('teams').update({ status: 'approved' }).neq('name', '').select());
  await bad(c.rpc('replace_fixtures', { p_division: 'men', p_rows: [] }));
  await bad(c.rpc('fill_knockout', { p_division: 'men', p_rows: [] }));
}
assert.equal(await good(p1.rpc('is_admin')), false);
assert.equal((await good(p1.rpc('my_entry')))[0].team, 'Team 1');
assert.deepEqual(await good(fake.rpc('my_entry')), [], 'an address Google has not verified gets nothing');
await bad(anon.rpc('my_entry'));

// rejecting frees the players to register again
const teams = await good(boss.from('teams').select('*, players(*)').order('created_at'));
assert.equal(teams.length, 9);
assert.equal(teams[0].players[0].phone, '01712345678');
await good(boss.from('teams').update({ status: 'rejected' }).eq('id', teams[8].id));
await good(join(boss, entry(9, { name: 'Team 9 again' }))); // admins may enter a team for someone
await bad(boss.from('teams').update({ status: 'pending' }).eq('id', teams[8].id));
await good(boss.from('teams').update({ status: 'approved' }).neq('status', 'rejected'));
const open = await good(anon.from('public_teams').select('*'));
assert.equal(open.length, 9);
assert.deepEqual(Object.keys(open[0]).sort(), ['batch1', 'batch2', 'division', 'id', 'name', 'player1', 'player2'], 'no contact details');
assert.deepEqual([open[0].batch1, open[0].batch2], ['32', '32']);

// whole tournament
await good(boss.rpc('replace_fixtures', { p_division: 'men', p_rows: makeFixtures('men', open.map((t) => t.id), 2, 2) }));
const read = () => good(anon.from('matches').select('*').order('stage').order('round').order('slot'));
const win = (m, w = m.team_a) => boss.rpc('save_result', { p_match: m.id, p_scores: w === m.team_a ? [[21, 9], [21, 11]] : [[9, 21], [11, 21]], p_status: 'done', p_winner: w });
let all = await read();
assert.equal(all.length, 10 + 6 + 3);
await bad(win(all.find((m) => m.stage === 'knockout')), /known/);
await bad(p1.rpc('save_result', { p_match: all[0].id, p_scores: [], p_status: 'done', p_winner: all[0].team_a }), /Admins/);
await bad(win(all.find((m) => m.stage === 'group'), '00000000-0000-0000-0000-000000000000'), /winner/);
for (const m of all.filter((m) => m.stage === 'group')) await good(win(m));
await good(boss.rpc('fill_knockout', { p_division: 'men', p_rows: fillKnockout(await read()) }));
const ko = async () => (await read()).filter((m) => m.stage === 'knockout');
let [s1, s2, f] = await ko();
await good(win(s1)); await good(win(s2, s2.team_b));
[, , f] = await ko();
assert.deepEqual([f.team_a, f.team_b], [s1.team_a, s2.team_b]);
await good(win(s1, s1.team_b));
[, , f] = await ko();
assert.equal(f.team_a, s1.team_b, 'correcting a semi-final moves the other team up');
await good(win(f));
await bad(win(s1, s1.team_a), /already started/);
await bad(win((await read()).find((m) => m.stage === 'group')), /locked/);
await bad(boss.rpc('fill_knockout', { p_division: 'men', p_rows: [] }), /already started/);
await good(boss.from('matches').update({ court: 'Court 1' }).eq('id', f.id));
await bad(boss.from('matches').update({ winner: f.team_b }).eq('id', f.id));
await bad(boss.from('teams').delete().eq('id', f.team_a), /foreign key/);

// news: drafts stay private
await good(boss.from('posts').insert([{ slug: 'draft', title: 'Draft', published: false }, { slug: 'live', title: 'Live', published: true }]));
assert.deepEqual((await good(anon.from('posts').select('slug'))).map((p) => p.slug), ['live']);
// certificate check: nothing until certificates open, then only approved teams
const champ = (await good(boss.from('teams').select('*').eq('id', (await ko())[2].winner)))[0];
const out = (await good(boss.from('teams').select('ref').eq('status', 'rejected')))[0];
const check = (code) => good(anon.rpc('verify_certificate', { p_code: code }));
assert.deepEqual(await check(`${champ.ref}-1`), [], 'closed certificates confirm nothing');
await good(boss.from('settings').update({ certificates_open: true }).eq('id', 1));
const [v] = await check(` ${champ.ref.toLowerCase()}-2 `);
assert.equal(v.award, 'Champion'); assert.equal(v.code, `${champ.ref}-2`); assert.equal(v.team, champ.name);
assert.deepEqual(Object.keys(v).sort(), ['award', 'code', 'division', 'partner', 'player', 'team'], 'no contact details');
assert.deepEqual(await check(`${out.ref}-1`), [], 'rejected teams have no certificate');
assert.deepEqual(await check(`${champ.ref}-3`), []);
assert.deepEqual(await check("' or 1=1 --"), []);
await good(boss.from('settings').update({ certificates_open: false }).eq('id', 1));

// gallery: anyone can look, only admins can add or remove
const jpg = new Blob([Uint8Array.from([0xff, 0xd8, 0xff, 0xd9])], { type: 'image/jpeg' });
await bad(p1.storage.from('gallery').upload('x.jpg', jpg, { contentType: 'image/jpeg' }));
await bad(anon.storage.from('gallery').upload('x.jpg', jpg, { contentType: 'image/jpeg' }));
await bad(p1.from('photos').insert({ path: 'x.jpg', width: 1, height: 1 }).select());
await good(boss.storage.from('gallery').upload('a.jpg', jpg, { contentType: 'image/jpeg', upsert: true }));
await bad(boss.storage.from('gallery').upload('b.png', new Blob(['x'], { type: 'text/html' }), { contentType: 'text/html' }));
await bad(boss.from('photos').insert({ path: '../evil.jpg', width: 1, height: 1 }).select());
const [shot] = await good(boss.from('photos').insert({ path: 'a.jpg', width: 4, height: 3 }).select());
assert.equal((await fetch(`${env.API_URL}/storage/v1/object/public/gallery/a.jpg`)).status, 200, 'photos are public');
assert.equal((await good(anon.from('photos').select('path')))[0].path, 'a.jpg');
await none(p1.from('photos').update({ caption: 'hack' }).eq('id', shot.id).select());
await none(p1.from('photos').delete().eq('id', shot.id).select());
assert.equal((await good(p1.storage.from('gallery').remove(['a.jpg']))).length, 0, 'students cannot delete files');
await good(boss.from('photos').update({ caption: 'Final' }).eq('id', shot.id).select());
assert.equal((await good(boss.storage.from('gallery').remove(['a.jpg']))).length, 1);
await good(boss.from('photos').delete().eq('id', shot.id).select());

// removing a finished draw clears that tournament only and keeps the teams
await good(boss.rpc('replace_fixtures', { p_division: 'women', p_rows: makeFixtures('women', open.map((t) => t.id), 2, 2) }));
await bad(p1.rpc('replace_fixtures', { p_division: 'men', p_rows: [] }), /Admins/);
await good(boss.rpc('replace_fixtures', { p_division: 'men', p_rows: [] }));
const left = await read();
assert.equal(left.length, 10 + 6 + 3); assert.ok(left.every((m) => m.division === 'women'));
assert.equal((await good(anon.from('public_teams').select('id'))).length, open.length);

console.log('database checks passed');
