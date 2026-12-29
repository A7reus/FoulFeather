import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { getBracket } from '../lib/api';
import { groupsOf, roundName, sourceName, standings } from '../lib/fixtures';
import { dateTime } from '../lib/format';
import { DIVISIONS, type Division, type Match, type Team } from '../lib/types';
import { calm, sound } from '../scripts/fx';
import { Sprite } from './Sprite';

/** Below this width the flowchart becomes one stage at a time. Matches the media query in global.css. */
const phone = () => matchMedia('(max-width: 719px)').matches;

interface Line { d: string; done: boolean; live: boolean; hot: boolean; faint: boolean }

export default function Bracket() {
  const [division, setDivision] = useState<Division>(() => (new URLSearchParams(location.search).get('d') === 'women' ? 'women' : 'men'));
  const [data, setData] = useState<{ division: Division; teams: Team[]; matches: Match[] } | null>(null);
  const [error, setError] = useState(false);
  const [follow, setFollow] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [col, setCol] = useState(0);
  const flow = useRef<HTMLDivElement>(null), scroller = useRef<HTMLDivElement>(null), dialog = useRef<HTMLDialogElement>(null);
  const tabs = useRef<HTMLOListElement>(null), touch = useRef<[number, number] | null>(null);
  const jumped = useRef<Division | null>(null);

  useEffect(() => {
    let alive = true;
    const load = () => {
      if (document.hidden) return;
      getBracket(division).then((d) => { if (alive) { setData({ division, ...d }); setError(false); } }, () => alive && setError(true));
    };
    load();
    const timer = setInterval(load, 30000); // scores refresh by themselves
    document.addEventListener('visibilitychange', load);
    return () => { alive = false; clearInterval(timer); document.removeEventListener('visibilitychange', load); };
  }, [division]);

  const ready = data?.division === division ? data : null;
  const matches = ready?.matches ?? [];
  const team = new Map((ready?.teams ?? []).map((t) => [t.id, t]));
  const groups = groupsOf(matches);
  const ko = matches.filter((m) => m.stage === 'knockout').sort((a, b) => a.round - b.round || a.slot - b.slot);
  const total = Math.max(0, ...ko.map((m) => m.round));
  const rounds = Array.from({ length: total }, (_, i) => ko.filter((m) => m.round === i + 1));
  const final = rounds[total - 1]?.[0];
  const champion = final?.winner ? team.get(final.winner) : undefined;
  const name = (id: string | null, src: string | null, m?: Match, side?: 'a' | 'b') => {
    if (id) return team.get(id)?.name ?? 'Withdrawn team';
    if (src) return sourceName(src);
    const from = m && ko.find((x) => x.next_match_id === m.id && x.next_side === side);
    return from ? `Winner of ${roundName(from.round, total).replace(/s$/, '').toLowerCase()} ${from.slot + 1}` : 'To be decided';
  };
  const stages = ['Groups', ...rounds.map((_, i) => roundName(i + 1, total)), 'Champion'];
  const groupsDone = matches.some((m) => m.stage === 'group') && groups.every(([, ms]) => ms.every((m) => m.status === 'done'));
  const current = !groupsDone ? 0 : champion ? total + 1 : 1 + Math.max(0, rounds.findIndex((r) => r.some((m) => m.status !== 'done')));

  // ---------------------------------------------------------------- connector lines
  useLayoutEffect(() => {
    const root = flow.current;
    if (!root || !ready) return;
    const measure = () => {
      const box = root.getBoundingClientRect();
      const at = (id: string) => root.querySelector(`[data-node="${id}"]`)?.getBoundingClientRect();
      const out: Line[] = [];
      const link = (from: string, to: string, o: Omit<Line, 'd'>, ty = 0.5, lane?: number) => {
        const a = at(from), b = at(to);
        if (!a || !b) return;
        const x1 = a.right - box.left, y1 = a.top + a.height / 2 - box.top, x2 = b.left - box.left, y2 = b.top + b.height * ty - box.top;
        const mid = Math.round(lane === undefined ? x2 - Math.min(18, (x2 - x1) / 2) : x1 + 26 + (x2 - x1 - 34) * lane);
        out.push({ d: `M${x1} ${y1}H${mid}V${y2}H${x2}`, ...o });
      };
      // every line out of the groups gets its own lane, ordered so few of them cross
      const exits = ko.flatMap((m) => (['a', 'b'] as const).flatMap((s) => {
        const a = at(m[`${s}_src`] ?? ''), b = at(m.id);
        return a && b ? [{ key: m.id + s, y: a.top, down: b.top + b.height * (s === 'a' ? 0.3 : 0.7) > a.top + a.height / 2 }] : [];
      })).sort((p, q) => Number(q.down) - Number(p.down) || (p.down ? q.y - p.y : p.y - q.y));
      const lane = (key: string) => (exits.length > 1 ? exits.findIndex((e) => e.key === key) / (exits.length - 1) : 0.5);
      for (const m of ko) {
        for (const s of ['a', 'b'] as const) {
          const src = m[`${s}_src`], id = m[`team_${s}`];
          if (src) link(src, m.id, { done: !!id, live: false, hot: !!follow && id === follow, faint: true }, s === 'a' ? 0.3 : 0.7, lane(m.id + s));
        }
        link(m.id, m.next_match_id ?? 'champion', { done: m.status === 'done', live: m.status === 'live', hot: !!follow && m.winner === follow, faint: false }, m.next_match_id ? (m.next_side === 'a' ? 0.3 : 0.7) : 0.5);
      }
      setLines(out);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(root);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [data, division, follow]);

  const jump = (i: number, smooth = true) => {
    if (phone()) {
      setCol(Math.min(i, total)); // the champion is shown under the final
      const top = scroller.current!.getBoundingClientRect().top - tabs.current!.getBoundingClientRect().bottom;
      if (smooth && top < 0) scrollBy({ top, behavior: 'auto' });
      return;
    }
    const el = scroller.current?.querySelectorAll<HTMLElement>('.flow-col')[i];
    if (!el) return;
    const behavior = smooth && !calm() ? 'smooth' as const : 'auto' as const;
    scroller.current!.scrollTo({ left: el.offsetLeft - 16, behavior });
    if (smooth) {
      const first = el.querySelector<HTMLElement>('.match.live, .match:not(.finished), .match, .champ, .group');
      const r = first?.getBoundingClientRect();
      if (r && (r.top < 130 || r.bottom > innerHeight - 90)) scrollBy({ top: r.top - 170, behavior });
    }
  };
  // keep the chosen stage's tab in view when the tabs are wider than the screen
  useEffect(() => {
    const list = tabs.current, tab = list?.children[col] as HTMLElement | undefined;
    if (list && tab) list.scrollLeft = tab.offsetLeft - (list.clientWidth - tab.offsetWidth) / 2;
  }, [col, data]);

  // open on the stage being played
  useEffect(() => {
    if (!ready || !matches.length || jumped.current === division) return;
    jumped.current = division;
    jump(current, false);
  }, [data]);

  useEffect(() => { if (open) dialog.current?.showModal(); }, [open]);

  const pick = (d: Division) => {
    sound.tap(); setDivision(d); setFollow(null); setError(false);
    history.replaceState(null, '', `?d=${d}`);
  };
  const shown = matches.find((m) => m.id === open);

  return (
    <>
      <div class="seg big" role="group" aria-label="Tournament">
        {(Object.keys(DIVISIONS) as Division[]).map((d) => <button type="button" class={d === division ? 'on' : ''} aria-pressed={d === division} onClick={() => pick(d)}>{DIVISIONS[d]}</button>)}
      </div>

      {!ready && !error && <p class="loading">Loading the bracket</p>}
      {!ready && error && <div class="empty"><Sprite name="mascot" frame={2} scale={2} /><p>The bracket could not be loaded. It will retry by itself.</p></div>}
      {ready && !matches.length && (
        <div class="empty"><Sprite name="mascot" frame={1} scale={2} /><h2>The draw is not out yet</h2>
          <p>Teams will be drawn into groups. The best of each group move on to the knockout.</p>
        </div>
      )}
      {ready && !matches.length && !!ready.teams.length && <section class="team-list"><h2>{approved(ready.teams)}</h2><Teams teams={ready.teams} /></section>}

      {ready && !!matches.length && (
        <>
          <ol class="stages" ref={tabs}>
            {stages.map((t, i) => <li class={`${i < current || champion ? 'won' : i === current ? 'now' : ''} ${i === col ? 'seen' : ''}`}><button type="button" aria-current={i === col ? 'step' : undefined} onClick={() => { sound.tap(); jump(i); }}>{t}</button></li>)}
          </ol>
          {follow && <p class="following">Following <b>{team.get(follow)?.name}</b> <button type="button" class="btn small ghost" onClick={() => setFollow(null)}>Stop</button></p>}
          <div class="flow-scroll" ref={scroller} tabIndex={0} role="region" aria-label="Tournament flowchart" onTouchStart={(e) => {
            const t = e.touches[0];
            // the screen edges belong to the browser's back gesture
            touch.current = e.touches.length === 1 && t.clientX > 24 && t.clientX < innerWidth - 24 ? [t.clientX, t.clientY] : null;
          }} onTouchEnd={(e) => {
            if (!touch.current || !phone()) return;
            const dx = e.changedTouches[0].clientX - touch.current[0], dy = e.changedTouches[0].clientY - touch.current[1];
            const to = col + (dx < 0 ? 1 : -1);
            if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy) && to >= 0 && to <= total) jump(to);
          }} onScroll={(e) => {
            if (phone()) return;
            const s = e.currentTarget, cols = [...s.querySelectorAll<HTMLElement>('.flow-col')];
            const end = s.scrollLeft + s.clientWidth >= s.scrollWidth - 4;
            const i = end && s.scrollLeft > 4 ? cols.length - 1 : cols.findIndex((c) => c.offsetLeft + c.offsetWidth / 2 > s.scrollLeft);
            if (i !== col) setCol(i);
          }}>
            <div class="flow" ref={flow}>
              <svg class="flow-lines" aria-hidden="true">
                {lines.map((l) => <path d={l.d} class={`${l.done ? 'done' : ''} ${l.live ? 'live' : ''} ${l.hot ? 'hot' : ''} ${l.faint ? 'faint' : ''}`} />)}
                {!calm() && lines.filter((l) => (follow ? l.hot : l.done && !l.faint) || l.live).slice(0, 8).map((l, i) => (
                  <image href="/art/shuttle-s.webp" x="-14" y="-13" width="28" height="27" key={l.d}><animateMotion {...{ path: l.d }} dur="2.6s" begin={`${i * 0.35}s`} repeatCount="indefinite" rotate="auto" /></image>
                ))}
              </svg>

              <section class={`flow-col ${col === 0 ? 'seen' : ''}`} aria-label="Groups">
                {groups.map(([label, ms]) => {
                  const rows = standings(ms), over = ms.every((m) => m.status === 'done');
                  const through = new Set(ko.flatMap((m) => [m.a_src, m.b_src]).filter((s) => s?.[0] === label).map((s) => +s!.slice(1)));
                  return (
                    <article class="group">
                      <h3>Group {label}</h3>
                      <table>
                        <thead><tr><th>Team</th><th><abbr title="Played">P</abbr></th><th><abbr title="Won">W</abbr></th><th><abbr title="Lost">L</abbr></th><th><abbr title="Point difference">+/−</abbr></th></tr></thead>
                        <tbody>{rows.map((r, i) => (
                          <tr data-node={label + (i + 1)} class={`${through.has(i + 1) ? (over ? 'through' : 'spot') : ''} ${follow === r.team ? 'hot' : ''}`}>
                            <td><button type="button" onClick={() => { sound.tap(); setFollow(follow === r.team ? null : r.team); }}>{name(r.team, null)}</button></td>
                            <td>{r.played}</td><td>{r.won}</td><td>{r.lost}</td><td>{r.points > 0 ? `+${r.points}` : String(r.points).replace('-', '−')}</td>
                          </tr>
                        ))}</tbody>
                      </table>
                      <details><summary>{ms.filter((m) => m.status === 'done').length} of {ms.length} matches played</summary>
                        {ms.map((m) => <MatchCard m={m} a={name(m.team_a, null)} b={name(m.team_b, null)} follow={follow} onOpen={() => setOpen(m.id)} />)}
                      </details>
                    </article>
                  );
                })}
              </section>

              {rounds.map((r, i) => (
                <section class={`flow-col ${col === i + 1 ? 'seen' : ''}`} aria-label={roundName(i + 1, total)}>
                  {/* Two matches feed one match of the next round. Byes stay as gaps so later rounds line up. */}
                  {Array.from({ length: Math.ceil(2 ** (total - i - 2)) }, (_, t) => {
                    const slots = (i + 1 === total ? [0] : [2 * t, 2 * t + 1]).map((s) => r.find((m) => m.slot === s));
                    const played = slots.filter((m) => m).length, next = roundName(i + 2, total);
                    return (
                      <div class="tie">
                        {slots.map((m) => m
                          ? <MatchCard m={m} a={name(m.team_a, m.a_src, m, 'a')} b={name(m.team_b, m.b_src, m, 'b')} follow={follow} onOpen={() => setOpen(m.id)} />
                          : <i class="bye" />)}
                        {i + 1 < total && !!played && (
                          <button type="button" class="to-next" onClick={() => { sound.tap(); jump(i + 2); }}>
                            {played === 2 ? 'Winners meet in ' : 'Winner goes to '}
                            {i + 2 === total ? 'the final' : next.startsWith('Round') ? `the ${next.toLowerCase()}` : `${next.replace(/s$/, '').toLowerCase()} ${t + 1}`}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </section>
              ))}

              <section class={`flow-col ${col >= total ? 'seen' : ''}`} aria-label="Champion">
                <div class={`champ ${champion ? 'won' : ''}`} data-node="champion">
                  <Sprite name="cup" scale={2} />
                  <b>{champion?.name ?? 'Champion'}</b>
                  <span>{champion ? `${champion.player1} and ${champion.player2}` : 'Who will lift it?'}</span>
                </div>
              </section>
            </div>
          </div>
          <p class="fine center">Tap a team in a group to follow its path. Tap a match for details.</p>
          {!!ready.teams.length && <details class="team-list"><summary>{approved(ready.teams)}</summary><Teams teams={ready.teams} /></details>}
          {error && <p class="alert">Scores may be out of date. Trying to reconnect.</p>}
        </>
      )}

      <dialog ref={dialog} class="card" onClose={() => setOpen(null)} onClick={(e) => { if (e.target === e.currentTarget) e.currentTarget.close(); }}>
        {shown && (
          <div>
            <p class="meta"><span>{shown.stage === 'group' ? `Group ${shown.group_label}` : roundName(shown.round, total).replace(/s$/, '')}</span>{shown.status === 'live' && <b class="tag live">Live</b>}</p>
            {(['a', 'b'] as const).map((side, k) => {
              const id = shown[`team_${side}`], t = id ? team.get(id) : undefined;
              return (
                <div class={`versus ${shown.winner && shown.winner === id ? 'winner' : ''}`}>
                  <div><b>{name(id, shown[`${side}_src`], shown, side)}</b>{t && <small>{t.player1} and {t.player2}</small>}</div>
                  <span class="digits">{shown.scores.map((g) => <i class={g[k] > g[1 - k] ? 'up' : ''}>{g[k]}</i>)}</span>
                  {id && <button type="button" class="btn small ghost" onClick={() => { setFollow(id); dialog.current?.close(); }}>Follow</button>}
                </div>
              );
            })}
            <p>{shown.scheduled_at ? dateTime(shown.scheduled_at) : 'Time to be announced'}{shown.court && `, ${shown.court}`}</p>
            <button type="button" class="btn" onClick={() => dialog.current?.close()}>Close</button>
          </div>
        )}
      </dialog>
    </>
  );
}

const approved = (teams: Team[]) => `${teams.length} approved ${teams.length === 1 ? 'team' : 'teams'}`;

/** One row per player, because partners can come from different batches. */
function Teams({ teams }: { teams: Team[] }) {
  const sorted = [...teams].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  return (
    <table class="teams">
      <thead><tr><th scope="col">Team</th><th scope="col">Players</th><th scope="col">Batch</th></tr></thead>
      {sorted.map((t) => (
        <tbody key={t.id}>
          <tr><th scope="rowgroup" rowSpan={2}>{t.name}</th><td>{t.player1}</td><td>{t.batch1}</td></tr>
          <tr><td>{t.player2}</td><td>{t.batch2}</td></tr>
        </tbody>
      ))}
    </table>
  );
}

function MatchCard({ m, a, b, follow, onOpen }: { m: Match; a: string; b: string; follow: string | null; onOpen: () => void }) {
  const side = (id: string | null, text: string, k: 0 | 1) => (
    <span class={`side ${m.winner ? (m.winner === id ? 'winner' : 'out') : ''} ${id ? '' : 'open'} ${follow && follow === id ? 'hot' : ''}`}>
      <span>{text}</span><span class="digits">{m.scores.map((g) => <i class={g[k] > g[1 - k] ? 'up' : ''}>{g[k]}</i>)}</span>
    </span>
  );
  return (
    <button type="button" class={`match ${m.status === 'live' ? 'live' : ''} ${m.status === 'done' ? 'finished' : ''}`} data-node={m.stage === 'knockout' ? m.id : undefined} onClick={onOpen}>
      {side(m.team_a, a, 0)}{side(m.team_b, b, 1)}
      <small>{m.status === 'live' ? <b class="tag live">Live</b> : m.status === 'done' ? 'Finished' : m.scheduled_at ? dateTime(m.scheduled_at) : 'Time TBA'}{m.court && (m.status === 'live' ? ` ${m.court}` : `, ${m.court}`)}</small>
    </button>
  );
}
