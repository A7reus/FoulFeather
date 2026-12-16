// The home page court: pick a player, smash the shuttle through the title,
// then hit the shuttle at a station to open it. Everything is drawn on a small
// canvas (one canvas pixel = one art pixel) that CSS scales up, so it stays
// fast on cheap phones. The stations are real links laid over the canvas.
import art from '../art.json';
import { SITE } from '../config.ts';
import { calm, go, plainClick, sound, store } from './fx.ts';
import { cells } from './pixelfont.ts';

type Name = keyof typeof art;
type Mode = 'pick' | 'serve' | 'smash' | 'reveal' | 'hub' | 'shot';
interface Bit { x: number; y: number; vx: number; vy: number; c: string; s: number; life: number; spin?: number; a?: number; feather?: boolean }
interface Station { el: HTMLAnchorElement; art: Name; x: number; base: number; drop: number; vy: number; shake: number; landed: boolean }

const C = { black: '#070301', coal: '#1a120c', brown: '#3a210c', rust: '#7a4310', amber: '#d28823', orange: '#f69308', light: '#eab35d', cream: '#fceabe', white: '#fafaf8' };
const NAMES: Name[] = ['player-m-idle', 'player-m-poses', 'player-f-idle', 'player-f-poses', 'bird-fly', 'campus-skyline', 'crowd',
  'station-register', 'station-bracket', 'station-certificates', 'station-news', 'shuttle-s', 'feather-s'];
// What the two banners in the crowd picture say (10 letters at most), changing from one repeat to the next.
const CHEERS = [['GO TEAM!', 'SMASH IT!'], ['NICE SHOT!', 'GAME ON!'], ['PLAY HARD!', 'WELL HIT!']];
const BANNERS = [{ x: 59, y: 79 }, { x: 234, y: 81 }]; // middles, in crowd.webp pixels
const GROUPS = [0, 93, 144, 187, 295]; // people who bounce together, so no banner is split
const DITHER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const rand = (a: number, b: number) => a + Math.random() * (b - a);
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export async function startCourt(root: HTMLElement) {
  const $ = <T extends HTMLElement>(s: string) => root.querySelector<T>(s)!;
  const canvas = $<HTMLCanvasElement>('canvas'), ctx = canvas.getContext('2d')!;
  const prompt = $('.court-prompt'), aim = $<HTMLButtonElement>('.court-aim'), skip = $<HTMLButtonElement>('.court-skip'), replay = $<HTMLButtonElement>('.court-replay');
  const hover = matchMedia('(hover: hover)').matches;
  const picks = [...root.querySelectorAll<HTMLButtonElement>('.court-pick')];

  const img = {} as Record<Name, HTMLImageElement>;
  await Promise.all(NAMES.map(async (n) => {
    const i = new Image();
    i.src = `/art/${n}.webp`;
    await i.decode().catch(() => {});
    img[n] = i;
  }));
  const crowds = [0.15, 0.45].map((dim) => CHEERS.map((pair) => {
    const b = document.createElement('canvas'), c = b.getContext('2d')!;
    b.width = art.crowd.w; b.height = art.crowd.h;
    c.drawImage(img.crowd, 0, 0);
    c.fillStyle = C.brown;
    pair.forEach((text, i) => {
      for (const p of cells(text)) c.fillRect(BANNERS[i].x - text.length * 3 + p.x, BANNERS[i].y - 3 + p.y, 1, 1);
    });
    c.globalCompositeOperation = 'source-atop';
    c.fillStyle = `rgba(7,3,1,${dim})`; c.fillRect(0, 0, b.width, b.height);
    return b;
  }));

  // ------------------------------------------------------------ layout
  let W = 0, H = 0, scale = 1, wide = false, horizon = 0, floor = 0, pickFloor = 0, px = 0, title: { x: number; y: number; s: number; cells: { x: number; y: number }[]; lit: Set<{ x: number; y: number }>; year: { x: number; y: number; s: number; cells: { x: number; y: number }[] } };
  let back: HTMLCanvasElement;
  const stars = Array.from({ length: 46 }, () => ({ x: Math.random(), y: Math.random(), p: rand(0, 6), s: rand(0.6, 2), on: true }));
  const stations: Station[] = [...root.querySelectorAll<HTMLAnchorElement>('.station')].map((el) =>
    ({ el, art: `station-${el.dataset.station}` as Name, x: 0, base: 0, drop: 0, vy: 0, shake: 0, landed: true }));

  function layout() {
    const cw = root.clientWidth, ch = root.clientHeight, dpr = devicePixelRatio || 1;
    wide = cw > ch * 1.05;
    const s = wide ? Math.min(cw / 440, ch / 285) : Math.min(cw / 188, ch / 412);
    scale = s * dpr >= 2 ? Math.floor(s * dpr * 2) / 2 / dpr : s; // near-whole steps keep pixels even
    W = canvas.width = Math.ceil(cw / scale);
    H = canvas.height = Math.ceil(ch / scale);
    canvas.style.width = `${W * scale}px`;
    canvas.style.height = `${H * scale}px`;
    floor = H - (wide ? 10 : 12);
    horizon = wide ? H - 120 : Math.round(H * 0.42);
    px = wide ? Math.round(W * 0.5) - 8 : Math.round(W / 2) - 8;

    pickFloor = floor;
    if (cw < 600 && document.querySelector('script[data-nf-variant]')) { // keep feet clear of Netlify's badge
      pickFloor = Math.min(floor, Math.round(H - 64 / scale));
      px = Math.min(px, Math.round((cw - 186) / scale) - 32);
    }

    const longest = Math.max(...SITE.titleLines.map((l) => l.length)) * 6 - 1;
    const ts = Math.max(2, Math.floor(Math.min(W * 0.92 / longest, wide ? H * 0.3 / 15 : 6)));
    const list = SITE.titleLines.flatMap((l, i) => {
      const off = Math.floor((longest - (l.length * 6 - 1)) / 2);
      return cells(l).map((c) => ({ x: c.x + off, y: c.y + i * 8 }));
    });
    title = { x: Math.round((W - longest * ts) / 2), y: wide ? Math.round(H * 0.15) : Math.round(H * 0.17), s: ts, cells: list, lit: new Set(list.filter((c) => !list.some((o) => o.x === c.x && o.y === c.y - 1))), year: { x: 0, y: 0, s: Math.max(2, Math.floor(ts / 2)), cells: cells(SITE.year) } };
    title.year.x = Math.round(W / 2 - (SITE.year.length * 6 - 1) * title.year.s / 2);
    title.year.y = title.y - title.year.s * 8 - 2;

    root.style.setProperty('--prompt', `${(wide ? title.y + ts * 16 + 3 : Math.max(title.y + ts * 16 + 8, horizon + 18)) * scale}px`);

    stations.forEach((st, i) => {
      if (wide) {
        const gap = Math.min(128, W / 4.3);
        st.x = Math.round(W / 2 + (i - 1.5) * gap);
        st.base = H - 106;
      } else {
        const gap = Math.min(106, W / 2 - 2);
        st.x = Math.round(W / 2 + (i % 2 ? 0.5 : -0.5) * gap);
        st.base = Math.round(H * 0.465) + (i > 1 ? Math.round(Math.min(114, H * 0.262)) : 0);
      }
      const a = art[st.art];
      Object.assign(st.el.style, {
        left: `${(st.x - a.w / 2) * scale}px`, top: `${(st.base - a.h) * scale}px`, width: `${a.w * scale}px`, height: `${a.h * scale + Math.min(15 * scale, 36)}px`,
      });
    });
    picks.forEach((b, i) => Object.assign(b.style, {
      left: `${(W / 2 + (i ? 46 : -46) - 42) * scale}px`, top: `${(pickFloor - 120) * scale}px`, width: `${84 * scale}px`, height: `${128 * scale}px`,
    }));
    Object.assign(aim.style, { left: `${(px - 34) * scale}px`, top: `${(floor - 100) * scale}px`, width: `${82 * scale}px`, height: `${110 * scale}px` });
    back = paintBack();
  }

  /** Everything that never moves, painted once per size. */
  function paintBack() {
    const b = document.createElement('canvas');
    b.width = W; b.height = H;
    const c = b.getContext('2d')!;
    c.imageSmoothingEnabled = false;
    c.fillStyle = C.black; c.fillRect(0, 0, W, H);
    // dusk glow in dithered bands
    const bands = ['#120a05', '#1e1108', '#2e190a', '#46260c'];
    bands.forEach((col, i) => {
      const y0 = Math.round(horizon * (0.3 + i * 0.17));
      c.fillStyle = col;
      c.fillRect(0, y0 + 6, W, horizon - y0);
      for (let y = 0; y < 6; y++) for (let x = (y * 3) % 4; x < W; x += 6 - y) c.fillRect(x, y0 + y, 1, 1);
    });
    // campus, kept dim so the stations stand out
    const sk = img['campus-skyline'], sw = art['campus-skyline'].w;
    const dim = document.createElement('canvas'), d = dim.getContext('2d')!;
    dim.width = sw; dim.height = sk.height;
    d.drawImage(sk, 0, 0); d.globalCompositeOperation = 'source-atop'; d.fillStyle = 'rgba(7,3,1,.42)'; d.fillRect(0, 0, sw, sk.height);
    const sky = c.getImageData(0, 0, W, horizon).data;
    for (let x = Math.round(W / 2 - sw / 2) - sw * Math.ceil(W / sw / 2); x < W; x += sw) c.drawImage(dim, x, horizon - sk.height + 6);
    // moon
    const mx = Math.round(W * 0.83), my = Math.round(horizon * 0.3), r = 9;
    for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) {
      if (x * x + y * y > r * r + r) continue;
      c.fillStyle = (x + 4) ** 2 + (y + 2) ** 2 < 6 || (x - 3) ** 2 + (y - 4) ** 2 < 4 ? C.light : C.cream;
      c.fillRect(mx + x, my + y, 1, 1);
    }
    // court
    c.fillStyle = '#4a240a'; c.fillRect(0, horizon, W, H - horizon);
    const depth = H - horizon;
    for (let y = 0; y < depth; y++) {
      const t = y / depth;
      c.fillStyle = `rgba(7,3,1,${(0.55 - t * 0.35).toFixed(3)})`;
      c.fillRect(0, horizon + y, W, 1);
      if (y % 3 === 0) { c.fillStyle = 'rgba(246,147,8,.06)'; for (let x = (y * 7) % 5; x < W; x += 5) c.fillRect(x, horizon + y, 2, 1); }
    }
    // a real doubles court seen from behind one end, measured in metres
    const near = H - 5, far = horizon + (wide ? 24 : 42), shrink = wide ? 0.56 : 0.6;
    const unit = Math.min(W * 0.95, 480) / 6.1, m = (1 / shrink - 1) / 13.4;
    const at = (x: number, y: number) => {
      const k = 1 / (1 + y * m);
      return { x: W / 2 + x * unit * k, y: near - (near - far) * (1 - k) / (1 - shrink), k };
    };
    const quad = (x: number, y0: number, y1: number, col: string) => {
      const p = at(x, y0), q = at(x, y1);
      c.fillStyle = col;
      for (let y = Math.round(q.y); y <= Math.round(p.y); y++) {
        const half = p.x - W / 2 + (q.x - p.x) * (p.y - y) / (p.y - q.y);
        c.fillRect(Math.round(W / 2 - half), y, Math.round(half * 2), 1);
      }
    };
    quad(3.05, 0, 13.4, 'rgba(210,136,35,.16)');
    quad(2.59, 4.72, 8.68, 'rgba(210,136,35,.12)'); // front court, either side of the net
    const line = (x0: number, y0: number, x1: number, y1: number) => {
      const p = at(x0, y0), q = at(x1, y1), n = Math.ceil(Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)));
      c.fillStyle = '#c9b78f';
      for (let i = 0; i <= n; i++) c.fillRect(Math.round(p.x + (q.x - p.x) * i / n), Math.round(p.y + (q.y - p.y) * i / n), y0 === y1 ? 1 : 2, 1);
    };
    for (const y of [0, 0.76, 4.72, 8.68, 12.64, 13.4]) line(-3.05, y, 3.05, y); // back, long service and short service lines
    for (const x of [-3.05, -2.59, 2.59, 3.05]) line(x, 0, x, 13.4);
    line(0, 0, 0, 4.72); line(0, 8.68, 0, 13.4);
    // net
    const l = at(-3.05, 6.7), rt = at(3.05, 6.7), x0 = Math.round(l.x), x1 = Math.round(rt.x), foot = Math.round(l.y), tape = foot - (wide ? 27 : 24);
    const hem = tape + 2 + Math.floor((foot - tape - 5) / 4) * 4; // the mesh ends on a whole square
    c.fillStyle = 'rgba(7,3,1,.35)'; c.fillRect(x0, foot, x1 - x0, 2);
    c.fillStyle = 'rgba(24,11,4,.86)'; c.fillRect(x0, tape, x1 - x0, hem - tape); // keeps the far court lines from reading as part of the net
    c.fillStyle = 'rgba(252,234,190,.3)';
    for (let y = tape + 2; y < hem; y++) for (let x = x0; x < x1; x++) if ((x - x0) % 4 === 0 || (y - tape - 2) % 4 === 0) c.fillRect(x, y, 1, 1);
    c.fillStyle = C.light; c.fillRect(x0, hem, x1 - x0, 1);
    c.fillStyle = C.white; c.fillRect(x0, tape, x1 - x0, 2);
    for (const x of [x0 - 2, x1]) { c.fillStyle = C.black; c.fillRect(x - 1, tape - 2, 4, foot - tape + 4); c.fillStyle = C.orange; c.fillRect(x, tape - 1, 2, foot - tape + 2); }
    // floodlights
    for (const side of [-1, 1]) {
      const x = Math.round(W / 2 + side * Math.min(W * 0.46, 235)), y = Math.round(horizon - (wide ? 108 : 112));
      // glow, dithered so it fades in pixels
      c.fillStyle = 'rgba(246,147,8,.2)';
      for (let gy = -30; gy <= 30; gy++) for (let gx = -42; gx <= 42; gx++) {
        if (1 - Math.hypot(gx / 1.4, gy) / 30 > DITHER[(gy + 32) % 4][(gx + 44) % 4] / 16 + 0.1) c.fillRect(x + gx, y + gy, 1, 1);
      }
      c.fillStyle = C.coal; c.fillRect(x - 1, y, 3, horizon - y);
      c.fillStyle = C.rust; c.fillRect(x - 1, y, 1, horizon - y);
      c.fillStyle = C.coal; c.fillRect(x - 12, y - 6, 25, 12);
      for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { c.fillStyle = C.cream; c.fillRect(x - 10 + i * 6, y - 4 + j * 5, 4, 3); }
    }
    // stars only where the sky is still empty
    const now = c.getImageData(0, 0, W, horizon).data;
    for (const s of stars) {
      const i = (Math.round(s.y * horizon * 0.62) * W + Math.min(W - 1, Math.round(s.x * W))) * 4;
      s.on = now[i] === sky[i] && now[i + 1] === sky[i + 1];
    }
    return b;
  }

  // ------------------------------------------------------------ state
  let mode: Mode = 'pick', who: 'm' | 'f' = store('local', 'ff-player') === 'f' ? 'f' : 'm';
  let t = 0, modeT = 0, pose = -1, hop = 0, hopV = 0, shake = 0, freeze = 0, flash = 0, cheer = 0, misses = 0, words: { text: string; t: number } | null = null;
  let hasTitle = true;
  const bits: Bit[] = [];
  const sh = { x: 0, y: 0, a: Math.PI / 2, on: false };
  let trail: { x: number; y: number }[] = [];
  let flight: { x0: number; y0: number; x1: number; y1: number; h: number; t: number; d: number; done: () => void } | null = null;
  let aimAt: { x: number; y: number } | null = null;
  let bird: { x: number; y: number; v: number; next: number } | null = null, birdWait = 2.5;

  function set(m: Mode) {
    mode = m; modeT = 0;
    root.dataset.mode = m;
    const tips: Partial<Record<Mode, string>> = { pick: 'Choose your player', serve: 'Tap or swipe to smash!', hub: matchMedia('(pointer: coarse)').matches ? 'Swipe from your player to a stand, or tap one' : 'Drag from your player to a stand, or click one' };
    prompt.textContent = tips[m] ?? '';
    skip.hidden = m === 'hub' || m === 'shot';
    replay.hidden = m !== 'hub';
  }

  const racket = () => ({ x: px + 30, y: floor - 108 - hop });
  function burst(x: number, y: number, n: number, colours: string[], speed = 90) {
    for (let i = 0; i < n; i++) {
      const a = rand(0, 6.28), v = rand(speed * 0.2, speed);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 30, c: colours[i % colours.length], s: Math.random() < 0.4 ? 2 : 1, life: rand(0.3, 0.9) });
    }
  }
  function drop(x: number, y: number, n: number) {
    for (let i = 0; i < n; i++) bits.push({ x, y, vx: rand(-45, 45), vy: rand(-60, 10), c: '', s: 1, life: rand(1.4, 3), feather: true, a: rand(0, 6), spin: rand(-4, 4) });
  }

  function dropStations() {
    stations.forEach((s, i) => { s.drop = -(s.base + 30 + i * 60); s.vy = 0; s.landed = false; });
  }

  function smash() {
    pose = 2; hop = 4; hopV = 95; freeze = 0.09; shake = 5; flash = 0.12;
    sound.hit();
    navigator.vibrate?.(25);
    burst(sh.x, sh.y, 16, [C.white, C.orange, C.light]);
    trail = [];
  }

  function swing() {
    if (mode !== 'serve' || modeT < 0.35) return;
    const r = racket(), near = Math.abs(sh.y - r.y);
    if (near > 62 && misses < 2) {
      pose = 1; misses++;
      words = { text: sh.y < r.y ? 'TOO EARLY!' : 'TOO LATE!', t: 0.7 };
      sound.fault();
      setTimeout(() => { if (mode === 'serve') pose = 0; }, 220);
      return;
    }
    words = { text: near < 16 ? 'PERFECT!' : 'SMASH!', t: 1 };
    smash();
    set('smash');
    fly(W / 2, title.y + title.s * 7, 0.26, 4, () => {
      hasTitle = false;
      cheer = 2.5; shake = 9; flash = 0.2;
      sound.win();
      navigator.vibrate?.([20, 30, 50]);
      for (const c of title.cells) {
        const x = title.x + c.x * title.s, y = title.y + c.y * title.s, dx = x - W / 2, dy = y - (title.y + title.s * 7);
        const d = Math.hypot(dx, dy) + 8;
        bits.push({ x, y, vx: dx / d * rand(60, 190) + rand(-20, 20), vy: dy / d * rand(40, 130) - rand(30, 110), c: Math.random() < 0.25 ? C.light : C.orange, s: title.s, life: rand(1.2, 2.4) });
      }
      const yr = title.year;
      for (const c of yr.cells) bits.push({ x: yr.x + c.x * yr.s, y: yr.y + c.y * yr.s, vx: rand(-90, 90), vy: rand(-120, -20), c: C.cream, s: yr.s, life: rand(1, 2) });
      drop(W / 2, title.y + title.s * 7, 14);
      sh.on = false;
      dropStations();
      set('reveal');
      store('session', 'ff-intro', 'done');
      setTimeout(() => { if (mode === 'reveal') pose = 3; }, 350);
    });
  }

  function fly(x: number, y: number, d: number, h: number, done: () => void) {
    flight = { x0: sh.x, y0: sh.y, x1: x, y1: y, h, t: 0, d, done };
  }

  function shoot(st: Station) {
    if (mode !== 'hub') return;
    set('shot');
    aimAt = null;
    pose = 1;
    const target = { x: st.x, y: st.base - art[st.art].h * 0.5 };
    setTimeout(() => {
      smash();
      fly(target.x, target.y, 0.34, 26, () => {
        st.shake = 0.5; shake = 6; sh.on = false; cheer = 1.5;
        burst(target.x, target.y, 26, [C.orange, C.cream, C.white], 130);
        drop(target.x, target.y, 8);
        sound.win();
        setTimeout(() => go(st.el.href), 170);
      });
    }, 110);
  }

  function miss(x: number, y: number) {
    set('shot');
    pose = 1;
    setTimeout(() => {
      smash();
      fly(x, y, 0.4, 20, () => {
        words = { text: 'FAULT!', t: 1 };
        sound.fault();
        burst(x, y, 10, [C.cream, C.rust], 50);
        sh.on = false;
        setTimeout(() => { pose = 0; set('hub'); sh.on = true; }, 650);
      });
    }, 110);
  }

  function enterHub() {
    hasTitle = false; pose = 0; sh.on = true; flight = null;
    for (const s of stations) { s.drop = 0; s.landed = true; }
    set('hub');
  }
  function enterServe() { pose = 0; sh.on = true; misses = 0; set('serve'); }

  // ------------------------------------------------------------ input
  picks.forEach((b) => b.addEventListener('click', (e) => {
    e.stopPropagation();
    who = b.dataset.who as 'm' | 'f';
    store('local', 'ff-player', who);
    sound.tap();
    hop = 1; hopV = 70;
    enterServe();
  }));
  skip.addEventListener('click', (e) => { e.stopPropagation(); store('session', 'ff-intro', 'done'); enterHub(); });
  replay.addEventListener('click', () => { hasTitle = true; pose = -1; sh.on = false; bits.length = 0; set('pick'); });
  root.addEventListener('pointerdown', (e) => { if (mode === 'serve' && !(e.target as Element).closest('button')) swing(); });
  addEventListener('keydown', (e) => {
    if (mode === 'serve' && (e.key === ' ' || e.key === 'Enter') && !(document.activeElement instanceof HTMLButtonElement && document.activeElement !== aim)) { e.preventDefault(); swing(); }
  });
  stations.forEach((s) => s.el.addEventListener('click', (e) => {
    if (!plainClick(e) || calm()) return;
    e.preventDefault();
    shoot(s);
  }));

  const local = (e: PointerEvent) => { const r = canvas.getBoundingClientRect(); return { x: (e.clientX - r.left) / scale, y: (e.clientY - r.top) / scale }; };
  let from: { x: number; y: number } | null = null;
  aim.addEventListener('pointerdown', (e) => { if (mode === 'hub') { from = local(e); aim.setPointerCapture(e.pointerId); } });
  aim.addEventListener('pointermove', (e) => {
    if (!from || mode !== 'hub') return;
    const p = local(e);
    aimAt = Math.hypot(p.x - from.x, p.y - from.y) > 8 ? p : null;
  });
  const target = (p: { x: number; y: number }) => {
    const over = stations.find((s) => Math.abs(p.x - s.x) < art[s.art].w / 2 + 4 && p.y < s.base + 14 && p.y > s.base - art[s.art].h - 6);
    if (over || !from) return over;
    // a short flick: pick the stand it points at
    const f = from, ang = Math.atan2(p.y - f.y, p.x - f.x);
    return stations.map((s) => {
      const a = Math.atan2(s.base - art[s.art].h / 2 - f.y, s.x - f.x);
      return { s, off: Math.abs(Math.atan2(Math.sin(a - ang), Math.cos(a - ang))) };
    }).filter((o) => o.off < 0.35).sort((a, b) => a.off - b.off)[0]?.s;
  };
  aim.addEventListener('pointerup', () => {
    if (from && aimAt && mode === 'hub') {
      const s = target(aimAt);
      if (s) shoot(s); else miss(clamp(aimAt.x, 8, W - 8), clamp(aimAt.y, 20, floor));
    } else if (mode === 'hub') { hop = 1; hopV = 80; sound.tap(); }
    from = null; aimAt = null;
  });
  aim.addEventListener('pointercancel', () => { from = null; aimAt = null; });

  // ------------------------------------------------------------ step
  function step(dt: number) {
    t += dt; modeT += dt;
    if (words && (words.t -= dt) <= 0) words = null;
    shake = Math.max(0, shake - dt * 22); flash = Math.max(0, flash - dt); cheer = Math.max(0, cheer - dt);
    if (hop > 0 || hopV > 0) { hopV -= 330 * dt; hop = Math.max(0, hop + hopV * dt); if (!hop) { hopV = 0; if (pose === 2) pose = 0; } }

    if (mode === 'serve') {
      // the shuttle drifts down, over and over, until it is hit
      const r = racket(), k = (modeT % 2.1) / 2.1, y = -14 + (floor + 4) * k;
      if (k < 0.02 && modeT > 2) misses++;
      sh.x = r.x + Math.sin(modeT * 4) * 7; sh.y = y; sh.a = Math.PI / 2 + Math.sin(modeT * 4) * 0.3;
    } else if (flight) {
      const f = flight;
      f.t = Math.min(1, f.t + dt / f.d);
      const ox = sh.x, oy = sh.y;
      trail.push({ x: ox, y: oy });
      if (trail.length > 12) trail.shift();
      sh.x = f.x0 + (f.x1 - f.x0) * f.t;
      sh.y = f.y0 + (f.y1 - f.y0) * f.t - Math.sin(f.t * Math.PI) * f.h;
      sh.a = Math.atan2(sh.y - oy, sh.x - ox);
      if (f.t === 1) { flight = null; trail = []; f.done(); }
    } else if (mode === 'hub') {
      const r = racket();
      sh.x = r.x - 2; sh.y = r.y + 34 + Math.sin(t * 3) * 5; sh.a = Math.PI / 2 + Math.sin(t * 2) * 0.2;
    }

    for (const s of stations) {
      s.shake = Math.max(0, s.shake - dt);
      if (s.landed || mode !== 'reveal') continue;
      s.vy += 900 * dt; s.drop += s.vy * dt;
      if (s.drop >= 0) {
        s.drop = 0;
        if (s.vy > 120) { s.vy *= -0.22; shake = Math.max(shake, 3); burst(s.x - 24, s.base, 6, [C.light, C.rust], 45); burst(s.x + 24, s.base, 6, [C.light, C.rust], 45); sound.tap(); } else s.landed = true;
      }
    }
    if (mode === 'reveal' && modeT > 1.3 && stations.every((s) => s.landed)) { pose = 0; sh.on = true; set('hub'); }

    for (let i = bits.length - 1; i >= 0; i--) {
      const b = bits[i];
      b.life -= dt;
      if (b.life <= 0) { bits.splice(i, 1); continue; }
      if (b.feather) {
        b.vy += (22 - b.vy) * dt * 2; b.vx *= 1 - dt; b.a! += b.spin! * dt;
        b.x += (b.vx + Math.sin(b.life * 5) * 14) * dt; b.y += b.vy * dt;
      } else {
        b.vy += 260 * dt; b.x += b.vx * dt; b.y += b.vy * dt;
        if (b.y > floor && b.vy > 0) { b.y = floor; b.vy *= -0.35; b.vx *= 0.6; }
      }
    }

    if (bird) {
      bird.x += bird.v * dt;
      if (bird.x > bird.next) { drop(bird.x - 14, bird.y + 8, 1); bird.next += rand(60, 140); }
      if (bird.x > W + 40) { bird = null; birdWait = rand(3, 8); }
    } else if ((birdWait -= dt) < 0) bird = { x: -36, y: rand(wide ? 34 : 46, horizon * 0.5), v: rand(34, 52), next: rand(30, 120) };
  }

  // ------------------------------------------------------------ draw
  function spr(n: Name, frame: number, x: number, y: number) {
    const a = art[n];
    ctx.drawImage(img[n], frame * a.w, 0, a.w, a.h, Math.round(x), Math.round(y), a.w, a.h);
  }
  function turned(n: Name, x: number, y: number, a: number) {
    ctx.save(); ctx.translate(Math.round(x), Math.round(y)); ctx.rotate(Math.round(a * 8 / Math.PI) * Math.PI / 8);
    ctx.drawImage(img[n], -art[n].w >> 1, -art[n].h >> 1); ctx.restore();
  }
  function person(w: 'm' | 'f', x: number, y: number, p: number, ground = floor) {
    ctx.fillStyle = 'rgba(7,3,1,.5)';
    const sw = Math.round(30 - Math.min(16, hop / 2));
    ctx.fillRect(x - sw, ground - 1, sw * 2, 3); ctx.fillRect(x - sw + 5, ground - 2, sw * 2 - 10, 5);
    const breathe = Math.sin(t * 3.2) > 0.3 ? 1 : 0;
    if (p < 0) spr(`player-${w}-idle`, 0, x - 33, y - art[`player-${w}-idle`].h + 2 - breathe);
    else spr(`player-${w}-poses`, p, x - art[`player-${w}-poses`].ax, y - art[`player-${w}-poses`].h + 2 + (p === 2 ? 14 : 0) - (p === 0 ? breathe : 0));
  }
  function label(text: string, x: number, y: number) {
    const s = Math.max(2, Math.floor(Math.min(3, W / (text.length * 6 + 4))));
    const list = cells(text), w = (text.length * 6 - 1) * s, x0 = Math.round(clamp(x - w / 2, 3, W - w - 3));
    for (const [dx, dy, col] of [[0, s, C.black], [s, 0, C.black], [-s, 0, C.black], [0, -s, C.black], [0, 0, C.white]] as const) {
      ctx.fillStyle = col;
      for (const c of list) ctx.fillRect(x0 + c.x * s + dx, Math.round(y) + c.y * s + dy, s, s);
    }
  }

  function draw() {
    ctx.imageSmoothingEnabled = false;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(back, 0, 0);
    for (const s of stars) {
      const a = Math.sin(t * s.s + s.p);
      if (!s.on || a < -0.3) continue;
      ctx.fillStyle = a > 0.6 ? C.cream : C.rust;
      ctx.fillRect(Math.round(s.x * W), Math.round(s.y * horizon * 0.62), 1, 1);
    }
    if (bird) spr('bird-fly', Math.floor(t * 8) % 4, bird.x, bird.y);
    if (shake) ctx.translate(Math.round(rand(-shake, shake) / 2), Math.round(rand(-shake, shake) / 2));

    // crowd, in front of the court's far edge, in groups that bounce separately
    const cw = art.crowd.w, ch = art.crowd.h, foot = horizon + 9, set = crowds[mode === 'hub' || mode === 'shot' ? 1 : 0];
    let x0 = wide ? Math.round(W / 2 - cw / 2) : Math.round(W * 0.3) - BANNERS[0].x, tile = 0;
    while (x0 > 0) { x0 -= cw - 1; tile++; }
    for (; x0 < W; x0 += cw - 1, tile++) {
      for (let i = 0; i < GROUPS.length - 1; i++) {
        const gx = GROUPS[i], w = GROUPS[i + 1] - gx, x = x0 + gx;
        if (x > W || x + w < 0) continue;
        const up = cheer ? Math.max(0, Math.sin(t * 13 + i * 2.1)) * 7 : Math.sin(t * 2.4 + i * 1.7) > 0.55 ? 1 : 0;
        ctx.drawImage(set[tile % set.length], gx, 0, w, ch, x, Math.round(foot - ch + 1 - up), w, ch);
      }
    }
    // low board they stand behind; it also covers the gap when they jump
    ctx.fillStyle = C.coal; ctx.fillRect(-9, foot - 3, W + 18, 9);
    ctx.fillStyle = C.orange; ctx.fillRect(-9, foot - 3, W + 18, 1);

    if (hasTitle) {
      const { x, y, s } = title, wob = (cx: number) => Math.round(Math.sin(t * 2.2 - cx * 0.22) * 1.6);
      ctx.fillStyle = C.black; for (const c of title.cells) ctx.fillRect(x + c.x * s - 1, y + c.y * s + wob(c.x) - 1, s + 2, s + 5);
      ctx.fillStyle = C.rust; for (const c of title.cells) ctx.fillRect(x + c.x * s, y + c.y * s + wob(c.x) + 3, s, s);
      ctx.fillStyle = C.orange; for (const c of title.cells) ctx.fillRect(x + c.x * s, y + c.y * s + wob(c.x), s, s);
      const yr = title.year;
      ctx.fillStyle = C.black; for (const c of yr.cells) ctx.fillRect(yr.x + c.x * yr.s - 1, yr.y + c.y * yr.s - 1, yr.s + 2, yr.s + 3);
      ctx.fillStyle = C.cream; for (const c of yr.cells) ctx.fillRect(yr.x + c.x * yr.s, yr.y + c.y * yr.s, yr.s, yr.s);
      const glint = (t * 26) % (title.cells.length ? 90 : 1);
      for (const c of title.cells) {
        const on = Math.abs(c.x + c.y - glint) < 2;
        if (!on && !title.lit.has(c)) continue;
        ctx.fillStyle = on ? C.white : C.light; // light catches only the tops of the letters
        ctx.fillRect(x + c.x * s, y + c.y * s + wob(c.x), s, on ? s : 1);
      }
    } else for (const s of stations) {
      const a = art[s.art], x = s.x - a.w / 2 + (s.shake ? Math.round(Math.sin(s.shake * 60) * 3) : 0);
      const hot = aimAt && target(aimAt) === s || s.el.matches(hover ? ':hover, :focus-visible' : ':focus-visible');
      ctx.fillStyle = 'rgba(7,3,1,.5)'; ctx.fillRect(s.x - a.w / 2 - 2, s.base - 2, a.w + 4, 5);
      if (hot && mode === 'hub') { ctx.fillStyle = 'rgba(246,147,8,.28)'; ctx.fillRect(s.x - a.w / 2 - 4, s.base - a.h - 4, a.w + 8, a.h + 8); }
      spr(s.art, 0, x, s.base - a.h + s.drop - (hot && mode === 'hub' ? 3 : 0));
      if (s.art === 'station-bracket' && s.landed) { // a tiny running bracket on the board
        const bx = Math.round(x) + 14, by = s.base - a.h + 24 - (hot && mode === 'hub' ? 3 : 0), k = Math.floor(t * 5) % 16;
        ctx.fillStyle = C.orange;
        [[0, 0, 12, 1], [0, 10, 12, 1], [12, 0, 1, 11], [12, 5, 10, 1], [0, 16, 12, 1], [0, 26, 12, 1], [12, 16, 1, 11], [12, 21, 10, 1], [22, 5, 1, 17], [22, 13, 12, 1]]
          .forEach(([rx, ry, rw, rh], i) => { if (i <= k) ctx.fillRect(bx + rx, by + ry, rw, rh); });
        if (k > 9) { ctx.fillStyle = k % 2 ? C.white : C.light; ctx.fillRect(bx + 37, by + 10, 7, 7); }
      }
    }

    if (mode === 'pick') {
      person('m', W / 2 - 46, pickFloor, -1, pickFloor);
      person('f', W / 2 + 46, pickFloor, -1, pickFloor);
    } else {
      if (mode === 'serve') { // target ring
        const r = racket(), near = Math.abs(sh.y - r.y) < 40, q = near ? 11 : 14 + Math.round(Math.sin(t * 6) * 2);
        ctx.fillStyle = near ? C.white : C.orange;
        for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { ctx.fillRect(r.x + sx * q - (sx > 0 ? 5 : 0), r.y + sy * q, 6, 2); ctx.fillRect(r.x + sx * q, r.y + sy * q - (sy > 0 ? 4 : 0), 2, 6); }
      }
      person(who, px, floor - hop, pose);
    }

    if (aimAt) {
      const r = { x: sh.x, y: sh.y };
      for (let i = 1; i < 14; i++) {
        const k = ((i + (t * 5) % 1) / 14), x = r.x + (aimAt.x - r.x) * k, y = r.y + (aimAt.y - r.y) * k - Math.sin(k * Math.PI) * 20;
        ctx.fillStyle = i % 2 ? C.white : C.orange; ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
      }
      ctx.fillStyle = C.white; ctx.fillRect(Math.round(aimAt.x) - 5, Math.round(aimAt.y), 11, 1); ctx.fillRect(Math.round(aimAt.x), Math.round(aimAt.y) - 5, 1, 11);
    }
    trail.forEach((p, i) => { ctx.fillStyle = i > 7 ? C.cream : i > 3 ? C.orange : C.rust; const s = 1 + (i >> 1); ctx.fillRect(Math.round(p.x - s / 2), Math.round(p.y - s / 2), s, s); });
    if (sh.on) turned('shuttle-s', sh.x, sh.y, sh.a);
    for (const b of bits) {
      if (b.feather) { ctx.globalAlpha = Math.min(1, b.life); turned('feather-s', b.x, b.y, b.a!); ctx.globalAlpha = 1; } else { ctx.fillStyle = b.c; ctx.fillRect(Math.round(b.x), Math.round(b.y), b.s, b.s); }
    }
    if (words) label(words.text.replace('!', ''), px, floor - 165);
    if (flash > 0) { ctx.fillStyle = `rgba(250,250,248,${Math.min(0.55, flash * 4)})`; ctx.fillRect(-9, -9, W + 18, H + 18); }
  }

  // ------------------------------------------------------------ run
  let last = 0, raf = 0, visible = true;
  function frame(now: number) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.04, (now - last) / 1000);
    last = now;
    if (freeze > 0) { freeze -= dt; return; }
    step(dt);
    draw();
  }
  const run = () => {
    cancelAnimationFrame(raf);
    if (visible && !document.hidden && !calm()) { last = performance.now(); raf = requestAnimationFrame(frame); }
  };

  layout();
  if (calm() || store('session', 'ff-intro') === 'done') enterHub(); else set('pick');
  step(0); draw();
  root.classList.add('ready');
  let w0 = root.clientWidth, h0 = root.clientHeight;
  new ResizeObserver(() => {
    if (root.clientWidth === w0 && root.clientHeight === h0) return;
    w0 = root.clientWidth; h0 = root.clientHeight;
    layout(); step(0); draw();
  }).observe(root);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(root);
  document.addEventListener('visibilitychange', run);
  addEventListener('pageshow', (e) => { if (e.persisted) { enterHub(); run(); } });
  run();
}
