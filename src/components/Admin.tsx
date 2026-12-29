import { useEffect, useState } from 'preact/hooks';
import { connected, DEFAULTS, photoUrl } from '../lib/api';
import { db, message, ok, signIn, signInError, signOut, useUser } from '../lib/auth';
import { fillKnockout, groupsOf, leader, makeFixtures, roundName, sourceName, suggestGroups } from '../lib/fixtures';
import { fromInput, toInput } from '../lib/format';
import { markdown } from '../lib/markdown';
import { DIVISIONS, type Category, type Division, type Match, type Photo, type Post, type Settings } from '../lib/types';

interface Player { slot: number; name: string; batch: string; student_id: string; phone: string; email: string }
interface Entry { id: string; ref: string; created_at: string; division: Division; name: string; pay_method: string; trx_id: string; pay_from: string; status: 'pending' | 'approved' | 'rejected'; note: string; players: Player[] }
type Say = (text: string, bad?: boolean) => void;
const TABS = { entries: 'Entries', matches: 'Draw and scores', news: 'News', gallery: 'Gallery', settings: 'Settings' };
const divisions = Object.keys(DIVISIONS) as Division[];

export default function Admin() {
  const user = useUser();
  const [admin, setAdmin] = useState<boolean>();
  const [tab, setTab] = useState<keyof typeof TABS>(() => (location.hash.slice(1) in TABS ? (location.hash.slice(1) as keyof typeof TABS) : 'entries'));
  const [signFail] = useState(() => signInError('That Google account is not an organiser. Sign in with an admin account.'));
  const [toast, setToast] = useState<{ text: string; bad: boolean } | null>(null);
  useEffect(() => { if (user) ok(db.rpc('is_admin')).then((v) => setAdmin(!!v), () => setAdmin(false)); else setAdmin(undefined); }, [user]);
  useEffect(() => { if (toast && !toast.bad) { const t = setTimeout(() => setToast(null), 3000); return () => clearTimeout(t); } }, [toast]);
  const say: Say = (text, bad = false) => setToast({ text, bad });

  if (!connected) return <p class="card">Connect the database first. The steps are in README.md.</p>;
  if (user === undefined || (user && admin === undefined)) return <p class="loading">Checking your sign-in</p>;
  if (!user) return <div class="card"><p>Organisers only.</p>{signFail && <p class="alert" role="alert">{signFail}</p>}<button class="btn" type="button" onClick={() => signIn()}>Sign in with Google</button></div>;
  if (!admin) return <div class="card"><p>{user.email} is not an admin.</p><button class="btn ghost" type="button" onClick={() => signOut()}>Use another account</button></div>;
  return (
    <>
      <p class="row who"><span>{user.email}</span><button type="button" class="btn small ghost" onClick={() => signOut()}>Sign out</button></p>
      <div class="seg big" role="group" aria-label="Admin sections">{(Object.keys(TABS) as (keyof typeof TABS)[]).map((k) =>
        <button type="button" class={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => { setTab(k); history.replaceState(null, '', `#${k}`); }}>{TABS[k]}</button>)}</div>
      {toast && <p class={`toast ${toast.bad ? 'bad' : ''}`} role="status"><span>{toast.text}</span><button type="button" aria-label="Close message" onClick={() => setToast(null)}>×</button></p>}
      {tab === 'entries' && <Entries say={say} />}
      {tab === 'matches' && <Matches say={say} />}
      {tab === 'news' && <News say={say} />}
      {tab === 'gallery' && <Gallery say={say} />}
      {tab === 'settings' && <SettingsForm say={say} />}
    </>
  );
}

function csv(rows: Entry[]) {
  // a leading = + - @ would run as a formula in Excel
  const cell = (v: unknown) => `"${String(v ?? '').replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;
  const head = ['Code', 'Tournament', 'Team', 'Status', 'Paid with', 'TrxID', 'Paid from', 'Registered', ...[1, 2].flatMap((n) => ['name', 'batch', 'student ID', 'phone', 'email'].map((k) => `P${n} ${k}`))];
  const body = rows.map((t) => [t.ref, DIVISIONS[t.division], t.name, t.status, t.pay_method, t.trx_id, t.pay_from, t.created_at, ...t.players.flatMap((p) => [p.name, p.batch, p.student_id, p.phone, p.email])]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['﻿' + [head, ...body].map((r) => r.map(cell).join(',')).join('\r\n')], { type: 'text/csv' }));
  a.download = 'entries.csv';
  a.click();
}

function Entries({ say }: { say: Say }) {
  const [rows, setRows] = useState<Entry[]>();
  const [division, setDivision] = useState<Division | ''>('');
  const [status, setStatus] = useState<Entry['status'] | ''>('pending');
  const load = () => ok(db.from('teams').select('*, players(*)').order('created_at').order('slot', { referencedTable: 'players' })).then((d) => setRows(d as Entry[]), (e) => say(message(e), true));
  useEffect(() => { void load(); }, []);
  const change = async (t: Entry, patch: Partial<Entry>, done: string) => {
    try { await ok(db.from('teams').update(patch).eq('id', t.id).select()); say(done); } catch (e) { say(message(e).includes('duplicate') ? 'Another active entry uses the same player, team name or transaction ID.' : message(e), true); }
    await load();
  };
  const remove = async (t: Entry) => {
    if (!confirm(`Delete ${t.name} and its players for good?`)) return;
    try { await ok(db.from('teams').delete().eq('id', t.id).select()); say('Entry deleted.'); } catch (e) { say(message(e).includes('foreign key') ? 'This team is in the draw. Redo the draw without it first.' : message(e), true); }
    await load();
  };
  if (!rows) return <p class="loading">Loading entries</p>;
  const shown = rows.filter((t) => (!division || t.division === division) && (!status || t.status === status));
  const count = (d: Division) => rows.filter((t) => t.division === d && t.status === 'approved').length;
  return (
    <section>
      <p>Approved: {divisions.map((d) => `${DIVISIONS[d]} ${count(d)}`).join(', ')}. Waiting: {rows.filter((t) => t.status === 'pending').length}.</p>
      <div class="tools">
        <label>Tournament<select value={division} onChange={(e) => setDivision(e.currentTarget.value as Division)}><option value="">Both</option>{divisions.map((d) => <option value={d}>{DIVISIONS[d]}</option>)}</select></label>
        <label>Status<select value={status} onChange={(e) => setStatus(e.currentTarget.value as Entry['status'])}><option value="pending">Waiting</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="">All</option></select></label>
        <button class="btn small ghost" type="button" disabled={!shown.length} onClick={() => csv(shown)}>Download CSV</button>
        <button class="btn small ghost" type="button" onClick={load}>Refresh</button>
      </div>
      {!shown.length && <p class="card">Nothing here.</p>}
      {shown.map((t) => (
        <article class="card entry-row" key={t.id}>
          <p class="meta"><span>{DIVISIONS[t.division]}</span><b class={`tag ${t.status}`}>{t.status}</b><span>{t.ref}</span></p>
          <h3>{t.name}</h3>
          <p>{t.pay_method === 'bkash' ? 'bKash' : 'Nagad'} <b class="mono">{t.trx_id}</b> from {t.pay_from}</p>
          <div class="cards two">{t.players.map((p) => <p>{p.name}<br />Batch {p.batch}, ID {p.student_id}<br /><a href={`tel:${p.phone}`}>{p.phone}</a><br />{p.email}</p>)}</div>
          <label class="field"><span>Note to the team</span><input defaultValue={t.note} maxLength={200} onChange={(e) => change(t, { note: e.currentTarget.value }, 'Note saved.')} /></label>
          <p class="actions">
            {t.status !== 'approved' && <button class="btn small" type="button" onClick={() => change(t, { status: 'approved' }, `${t.name} approved.`)}>Approve</button>}
            {t.status !== 'rejected' && <button class="btn small ghost" type="button" onClick={() => change(t, { status: 'rejected' }, `${t.name} rejected.`)}>Reject</button>}
            {t.status === 'rejected' && <button class="btn small ghost" type="button" onClick={() => remove(t)}>Delete</button>}
          </p>
        </article>
      ))}
    </section>
  );
}

function Matches({ say }: { say: Say }) {
  const [division, setDivision] = useState<Division>('men');
  const [matches, setMatches] = useState<Match[]>();
  const [teams, setTeams] = useState<{ id: string; name: string; status: string }[]>([]);
  const [groups, setGroups] = useState(1);
  const [through, setThrough] = useState(2);
  const [busy, setBusy] = useState(false);
  const load = async (d = division) => {
    try {
      const [m, t] = await Promise.all([
        ok(db.from('matches').select('*').eq('division', d).order('stage').order('group_label').order('round').order('slot')),
        ok(db.from('teams').select('id,name,status').eq('division', d)),
      ]);
      setMatches(m as Match[]); setTeams(t!);
    } catch (e) { say(message(e), true); }
  };
  useEffect(() => { setMatches(undefined); void load(); }, [division]);
  const approved = teams.filter((t) => t.status === 'approved');
  useEffect(() => setGroups(suggestGroups(approved.length)), [approved.length, division]);
  if (!matches) return <p class="loading">Loading matches</p>;

  const name = (id: string | null, src: string | null) => (id ? teams.find((t) => t.id === id)?.name ?? 'Unknown' : sourceName(src));
  const ko = matches.filter((m) => m.stage === 'knockout'), total = Math.max(0, ...ko.map((m) => m.round));
  const groupMatches = matches.filter((m) => m.stage === 'group');
  const groupsDone = groupMatches.length > 0 && groupMatches.every((m) => m.status === 'done');
  const filled = groupsDone ? fillKnockout(matches) : [];
  const stale = filled.some((f) => { const m = ko.find((x) => x.id === f.id)!; return m.team_a !== f.team_a || m.team_b !== f.team_b; }) && ko.every((m) => m.status === 'scheduled');

  const act = async (work: () => PromiseLike<unknown>, done: string) => {
    if (busy) return;
    setBusy(true);
    try { await work(); say(done); } catch (e) { say(message(e), true); }
    await load();
    setBusy(false);
  };
  const draw = () => {
    if (matches.length && !confirm('Draw again? This deletes every match and score of this tournament.')) return;
    void act(() => ok(db.rpc('replace_fixtures', { p_division: division, p_rows: makeFixtures(division, approved.map((t) => t.id), groups, through) })), 'Draw published.');
  };
  const remove = () => {
    const played = matches.filter((m) => m.status !== 'scheduled').length;
    if (!confirm(`Remove the ${DIVISIONS[division]} draw? This deletes all ${matches.length} matches${played ? `, including ${played} with scores` : ''}. It cannot be undone. Teams and entries stay.`)) return;
    void act(() => ok(db.rpc('replace_fixtures', { p_division: division, p_rows: [] })), 'Draw removed.');
  };
  const small = Math.floor(approved.length / groups), games = matches.length ? matches.length : null;
  const can = approved.length >= 3 && small >= Math.max(2, through) && groups * through >= 2;

  return (
    <section>
      <div class="seg">{divisions.map((d) => <button type="button" class={d === division ? 'on' : ''} onClick={() => setDivision(d)}>{DIVISIONS[d]}</button>)}</div>
      <details class="card" open={!matches.length}>
        <summary>{matches.length ? 'Redo or remove the draw' : 'Make the draw'}</summary>
        <p>{approved.length} approved teams, placed into groups at random. Everyone in a group plays each other, then the top teams go to the knockout.</p>
        <div class="tools">
          <label>Groups<input type="number" min={1} max={16} value={groups} onInput={(e) => setGroups(Math.max(1, Math.min(16, +e.currentTarget.value || 1)))} /></label>
          <label>Go through per group<select value={through} onChange={(e) => setThrough(+e.currentTarget.value)}><option value={1}>1</option><option value={2}>2</option></select></label>
          <button class="btn" type="button" disabled={!can || busy} onClick={draw}>{matches.length ? 'Draw again' : 'Draw'}</button>
        </div>
        <p class="fine">{can ? `${small}${approved.length % groups ? ` to ${small + 1}` : ''} teams per group, ${groups * through} in the knockout.` : 'You need at least 3 approved teams, 2 or more per group and 2 or more going through.'}{games && ` Now: ${games} matches.`}</p>
        {!!games && <p class="actions"><button class="btn small ghost" type="button" disabled={busy} onClick={remove}>Remove the draw</button></p>}
      </details>
      {stale && <div class="card notice-line"><p>All group matches are finished.</p><button class="btn" type="button" disabled={busy} onClick={() => act(() => ok(db.rpc('fill_knockout', { p_division: division, p_rows: filled })), 'Knockout filled.')}>Send qualifiers to the knockout</button></div>}
      {[...Array.from({ length: total }, (_, i) => [roundName(total - i, total), ko.filter((m) => m.round === total - i)] as const).reverse(), ...groupsOf(matches).map(([g, ms]) => [`Group ${g}`, ms] as const)].map(([title, ms]) => (
        <details class="card" open={ms.some((m) => m.status !== 'done' && m.team_a && m.team_b)} key={division + title}>
          <summary>{title} <small>{ms.filter((m) => m.status === 'done').length}/{ms.length}</small></summary>
          {ms.map((m) => <Score key={m.id + JSON.stringify([m.scores, m.status, m.team_a, m.team_b, m.scheduled_at, m.court])} m={m} a={name(m.team_a, m.a_src)} b={name(m.team_b, m.b_src)} busy={busy} act={act} />)}
        </details>
      ))}
    </section>
  );
}

function Score({ m, a, b, busy, act }: { m: Match; a: string; b: string; busy: boolean; act: (w: () => PromiseLike<unknown>, done: string) => Promise<void> }) {
  const [games, setGames] = useState<[string, string][]>(() => [0, 1, 2].map((i) => [String(m.scores[i]?.[0] ?? ''), String(m.scores[i]?.[1] ?? '')]));
  const [winner, setWinner] = useState('');
  const [when, setWhen] = useState(toInput(m.scheduled_at));
  const [court, setCourt] = useState(m.court);
  const scores = games.filter(([x, y]) => x !== '' && y !== '').map(([x, y]) => [+x, +y] as [number, number]);
  const half = games.some(([x, y]) => (x === '') !== (y === ''));
  const won = winner || leader({ ...m, scores });
  const known = !!(m.team_a && m.team_b);
  const save = (status: Match['status'], done: string) => act(() => ok(db.rpc('save_result', { p_match: m.id, p_scores: status === 'scheduled' ? [] : scores, p_status: status, p_winner: status === 'done' ? won : null })), done);
  return (
    <div class={`score ${m.status}`}>
      <p class="row"><b class={`tag ${m.status}`}>{{ scheduled: 'Not started', live: 'Live', done: 'Final' }[m.status]}</b></p>
      {known && ([[a, m.team_a], [b, m.team_b]] as const).map(([t, id], k) => (
        <div class={`score-row ${m.winner === id ? 'winner' : ''}`}>
          <span>{t}</span>
          {games.map((g, i) => <input type="number" inputMode="numeric" min={0} max={40} aria-label={`${t}, game ${i + 1}`} value={g[k]} onInput={(e) => { const v = e.currentTarget.value; setGames(games.map((x, j) => (j === i ? (k ? [x[0], v] : [v, x[1]]) : x) as [string, string])); }} />)}
        </div>
      ))}
      {!known && <p>{a} v {b}</p>}
      <div class="tools">
        {known && <label>Winner<select value={winner} onChange={(e) => setWinner(e.currentTarget.value)}><option value="">From the score</option><option value={m.team_a!}>{a}</option><option value={m.team_b!}>{b}</option></select></label>}
        <label>Time<input type="datetime-local" value={when} onInput={(e) => setWhen(e.currentTarget.value)} /></label>
        <label>Court<input value={court} maxLength={20} onInput={(e) => setCourt(e.currentTarget.value)} /></label>
      </div>
      <p class="actions">
        {known && <button class="btn small" type="button" disabled={busy || half || !won} onClick={() => save('done', 'Result saved.')}>Save final result</button>}
        {known && <button class="btn small ghost" type="button" disabled={busy || half} onClick={() => save('live', 'Live score saved.')}>Save as live</button>}
        {m.status !== 'scheduled' && <button class="btn small ghost" type="button" disabled={busy} onClick={() => confirm('Clear this result?') && save('scheduled', 'Result cleared.')}>Reset</button>}
        <button class="btn small ghost" type="button" disabled={busy || (when === toInput(m.scheduled_at) && court === m.court)} onClick={() => act(() => ok(db.from('matches').update({ scheduled_at: fromInput(when), court: court.trim() }).eq('id', m.id).select()), 'Time and court saved.')}>Save time and court</button>
      </p>
    </div>
  );
}

const slugify = (s: string) => s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 70).replace(/-$/, '') || `post-${Date.now().toString(36)}`;

function News({ say }: { say: Say }) {
  const [posts, setPosts] = useState<Post[]>();
  const [edit, setEdit] = useState<Partial<Post> | null>(null);
  const [preview, setPreview] = useState(false);
  const [busy, setBusy] = useState(false);
  const load = () => ok(db.from('posts').select('*').order('published_at', { ascending: false })).then((d) => setPosts(d as Post[]), (e) => say(message(e), true));
  useEffect(() => { void load(); }, []);
  if (!posts) return <p class="loading">Loading posts</p>;

  if (edit) {
    const set = (p: Partial<Post>) => setEdit({ ...edit, ...p });
    const save = async (published: boolean) => {
      setBusy(true);
      const row = { title: edit.title!.trim(), slug: edit.slug ?? slugify(edit.title!), excerpt: edit.excerpt?.trim() ?? '', body: edit.body ?? '', category: edit.category ?? 'announcement', pinned: !!edit.pinned, published,
        ...(published && !edit.published ? { published_at: new Date().toISOString() } : {}) };
      try {
        await ok(edit.id ? db.from('posts').update(row).eq('id', edit.id).select() : db.from('posts').insert(row).select());
        say(published ? 'Post published. It can take a minute to appear.' : 'Draft saved.'); setEdit(null); await load();
      } catch (e) {
        if (message(e).includes('posts_slug_key') && !edit.id) { set({ slug: `${slugify(edit.title!)}-${Date.now().toString(36)}` }); say('A post with this title exists. Save again to use a different link.', true); } else say(message(e), true);
      } finally { setBusy(false); }
    };
    return (
      <form class="card fields" onSubmit={(e) => { e.preventDefault(); void save(true); }}>
        <h2>{edit.id ? 'Edit post' : 'New post'}</h2>
        <label class="field"><span>Title</span><input required minLength={2} maxLength={120} value={edit.title ?? ''} onInput={(e) => set({ title: e.currentTarget.value })} /></label>
        <label class="field"><span>Type</span><select value={edit.category ?? 'announcement'} onChange={(e) => set({ category: e.currentTarget.value as Category })}><option value="announcement">Announcement</option><option value="schedule">Schedule</option><option value="results">Results</option></select></label>
        <label class="field"><span>Short summary</span><input maxLength={160} value={edit.excerpt ?? ''} onInput={(e) => set({ excerpt: e.currentTarget.value })} /></label>
        <div class="field"><span class="row"><label for="body">Text</label><button type="button" class="btn small ghost" onClick={() => setPreview(!preview)}>{preview ? 'Write' : 'Preview'}</button></span>
          {preview ? <div class="prose preview" dangerouslySetInnerHTML={{ __html: markdown(edit.body ?? '') }} /> : <textarea id="body" rows={12} value={edit.body ?? ''} onInput={(e) => set({ body: e.currentTarget.value })} />}
          <small>**bold**, ## heading, - list, [text](https://link), ![caption](https://image)</small></div>
        <label class="check"><input type="checkbox" checked={!!edit.pinned} onChange={(e) => set({ pinned: e.currentTarget.checked })} />Pin to the top</label>
        <p class="actions">
          <button class="btn" disabled={busy || !edit.title?.trim()}>{edit.published ? 'Save' : 'Publish'}</button>
          <button class="btn ghost" type="button" disabled={busy || !edit.title?.trim()} onClick={() => save(false)}>{edit.published ? 'Unpublish' : 'Save draft'}</button>
          <button class="btn ghost" type="button" onClick={() => setEdit(null)}>Cancel</button>
        </p>
      </form>
    );
  }
  return (
    <section>
      <p class="actions"><button class="btn" type="button" onClick={() => { setPreview(false); setEdit({}); }}>New post</button></p>
      {!posts.length && <p class="card">No posts yet.</p>}
      {posts.map((p) => (
        <article class="card" key={p.id}>
          <p class="meta"><span>{p.category}</span><b class={`tag ${p.published ? 'approved' : 'pending'}`}>{p.published ? 'Published' : 'Draft'}</b>{p.pinned && <b class="tag">Pinned</b>}</p>
          <h3>{p.title}</h3>
          <p class="actions"><button class="btn small" type="button" onClick={() => { setPreview(false); setEdit(p); }}>Edit</button>
            {p.published && <a class="btn small ghost" href={`/news/${p.slug}`}>View</a>}
            <button class="btn small ghost" type="button" onClick={async () => { if (confirm(`Delete "${p.title}"?`)) { try { await ok(db.from('posts').delete().eq('id', p.id).select()); say('Post deleted.'); } catch (e) { say(message(e), true); } await load(); } }}>Delete</button></p>
        </article>
      ))}
    </section>
  );
}

/** Shrinks a picture in the browser so uploads are quick and storage stays small. */
async function shrink(file: File, max: number, quality: number) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height); bmp.close();
  const blob = await new Promise<Blob | null>((done) => c.toBlob(done, 'image/jpeg', quality));
  if (!blob) throw new Error('Could not compress the picture.');
  return { blob, width: c.width, height: c.height };
}

function Gallery({ say }: { say: Say }) {
  const [photos, setPhotos] = useState<Photo[]>();
  const [busy, setBusy] = useState('');
  const bucket = db.storage.from('gallery');
  const load = () => ok(db.from('photos').select('*').order('created_at', { ascending: false })).then((d) => setPhotos(d as Photo[]), (e) => say(message(e), true));
  useEffect(() => { void load(); }, []);
  if (!photos) return <p class="loading">Loading photos</p>;

  const upload = async (files: File[]) => {
    const failed: string[] = [];
    for (const [i, f] of files.entries()) {
      setBusy(`Uploading ${i + 1} of ${files.length}`);
      const path = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}.jpg`;
      try {
        const big = await shrink(f, 2048, 0.85), small = await shrink(f, 640, 0.8);
        const put = (name: string, blob: Blob) => ok(bucket.upload(name, blob, { contentType: 'image/jpeg', cacheControl: '31536000' }));
        await put(path, big.blob); await put(`thumbs/${path}`, small.blob);
        await ok(db.from('photos').insert({ path, width: big.width, height: big.height }).select());
      } catch (e) {
        await bucket.remove([path, `thumbs/${path}`]).catch(() => null);
        failed.push(`${f.name}: ${/decode|source image|InvalidState/i.test(message(e)) ? 'this file type is not supported here, use JPG or PNG' : message(e)}`);
      }
    }
    setBusy(''); await load();
    if (failed.length) say(`Not uploaded: ${failed.join('; ')}`, true);
    else say(`${files.length} photo${files.length > 1 ? 's' : ''} added. The gallery updates within a minute.`);
  };
  const remove = async (p: Photo) => {
    if (!confirm('Delete this photo?')) return;
    try {
      await ok(db.from('photos').delete().eq('id', p.id).select());
      await ok(bucket.remove([p.path, `thumbs/${p.path}`]));
      say('Photo deleted.');
    } catch (e) { say(message(e), true); }
    await load();
  };
  const caption = async (p: Photo, text: string) => {
    if (text === p.caption) return;
    try { await ok(db.from('photos').update({ caption: text }).eq('id', p.id).select()); say('Caption saved.'); await load(); } catch (e) { say(message(e), true); }
  };

  return (
    <section class="fields">
      <div class="card fields">
        <label class="field"><span>Add photos</span>
          <input type="file" accept="image/jpeg,image/png,image/webp" multiple disabled={!!busy}
            onChange={(e) => { const files = [...(e.currentTarget.files ?? [])]; e.currentTarget.value = ''; if (files.length) void upload(files); }} />
          <small>{busy || 'Choose one or many. They are resized before upload, so large camera photos are fine.'}</small>
        </label>
        <p class="actions"><a class="btn small ghost" href="/gallery">View gallery</a></p>
      </div>
      {!photos.length && <p class="card">No photos yet.</p>}
      {!!photos.length && <ul class="photo-admin">
        {photos.map((p) => (
          <li key={p.id}>
            <img src={photoUrl(p.path, true)} alt={p.caption || 'Photo'} width={p.width} height={p.height} loading="lazy" />
            <label class="field"><span>Caption</span><input maxLength={200} value={p.caption} placeholder="Optional" onChange={(e) => caption(p, e.currentTarget.value.trim())} /></label>
            <button type="button" class="btn small ghost" onClick={() => remove(p)}>Delete</button>
          </li>
        ))}
      </ul>}
    </section>
  );
}

function SettingsForm({ say }: { say: Say }) {
  const [s, setS] = useState<Settings>();
  const [busy, setBusy] = useState(false);
  useEffect(() => { ok(db.from('settings').select('*').single()).then((d) => setS(d as Settings), (e) => say(message(e), true)); }, []);
  if (!s) return <p class="loading">Loading settings</p>;
  const set = (p: Partial<Settings>) => setS({ ...s, ...p });
  const text = (k: 'dates' | 'venue' | 'bkash' | 'nagad' | 'contact', label: string, hint = '') => (
    <label class="field"><span>{label}</span><input value={s[k]} maxLength={120} onInput={(e) => set({ [k]: e.currentTarget.value })} />{hint && <small>{hint}</small>}</label>
  );
  const unpaid = s.registration_open && !s.bkash && !s.nagad;
  return (
    <form class="card fields" onSubmit={async (e) => {
      e.preventDefault(); setBusy(true);
      const row = Object.fromEntries(Object.keys(DEFAULTS).map((k) => [k, s[k as keyof Settings]]));
      try { await ok(db.from('settings').update(row).eq('id', 1).select()); say('Settings saved. Pages update within a minute or two.'); } catch (err) { say(message(err), true); }
      setBusy(false);
    }}>
      <label class="check"><input type="checkbox" checked={s.registration_open} onChange={(e) => set({ registration_open: e.currentTarget.checked })} />Registration is open</label>
      {unpaid && <p class="alert">Add a bKash or Nagad number, or teams will not know where to pay.</p>}
      <label class="field"><span>Registration deadline</span><input type="datetime-local" value={toInput(s.deadline)} onInput={(e) => set({ deadline: fromInput(e.currentTarget.value) })} /><small>Bangladesh time. Leave empty for no deadline.</small></label>
      {text('dates', 'Tournament dates')}
      {text('venue', 'Venue')}
      <label class="field"><span>Fee per team (৳)</span><input type="number" min={0} value={s.fee} onInput={(e) => set({ fee: Math.max(0, +e.currentTarget.value || 0) })} /></label>
      <label class="field"><span>Event link</span><input type="url" inputMode="url" placeholder="https://" pattern="https?://\S+" title="A full link starting with https://" maxLength={500} value={s.event_url} onInput={(e) => set({ event_url: e.currentTarget.value.trim() })} /><small>Shown on the home page, register page and footer. Leave empty to hide it.</small></label>
      {text('bkash', 'bKash number', 'Leave empty to hide bKash')}
      {text('nagad', 'Nagad number', 'Leave empty to hide Nagad')}
      {text('contact', 'Contact for questions', 'Shown publicly while registration is closed')}
      <label class="check"><input type="checkbox" checked={s.certificates_open} onChange={(e) => set({ certificates_open: e.currentTarget.checked })} />Certificates can be downloaded and verified</label>
      <p class="fine">Leave this off until the final is played. Until then players only see a watermarked sample, and the verify page confirms no certificate.</p>
      <p class="actions"><button class="btn" disabled={busy}>Save settings</button></p>
    </form>
  );
}
