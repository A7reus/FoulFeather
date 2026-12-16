// Small effects shared by every page: sound, feather bursts, page wipe.
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

export function store(area: 'local' | 'session', key: string, value?: string): string | null {
  try {
    const s = area === 'local' ? localStorage : sessionStorage;
    if (value !== undefined) s.setItem(key, value);
    return s.getItem(key);
  } catch { return null; }
}

// ---------------------------------------------------------------- sound
let audio: AudioContext | undefined;
export const soundOn = () => store('local', 'ff-sound') === 'on';

function tone(from: number, to: number, length: number, type: OscillatorType, gain = 0.08, delay = 0) {
  if (!soundOn()) return;
  audio ??= new AudioContext();
  void audio.resume();
  const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(from, t);
  o.frequency.exponentialRampToValueAtTime(to, t + length);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(g).connect(audio.destination);
  o.start(t); o.stop(t + length);
}
export const sound = {
  tap: () => tone(520, 780, 0.06, 'square', 0.04),
  hit: () => { tone(1400, 180, 0.09, 'square', 0.1); tone(240, 60, 0.12, 'triangle', 0.2); },
  win: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, f, 0.14, 'square', 0.06, i * 0.09)),
  fault: () => { tone(220, 160, 0.18, 'sawtooth', 0.07); tone(160, 90, 0.28, 'sawtooth', 0.07, 0.18); },
};

// ---------------------------------------------------------------- feathers
export function feathers(x: number, y: number, count = 6, spread = 70) {
  if (calm()) return;
  for (let i = 0; i < count; i++) {
    const el = document.createElement('i');
    el.className = 'feather-bit';
    el.style.left = `${x}px`;
    el.style.top = `${y}px`;
    document.body.append(el);
    const a = Math.random() * Math.PI * 2, d = spread * (0.4 + Math.random() * 0.6), turn = Math.random() * 720 - 360;
    const dx = Math.cos(a) * d, dy = Math.sin(a) * d;
    el.animate([
      { transform: 'translate(-50%,-50%) rotate(0)', opacity: 1 },
      { transform: `translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) rotate(${turn / 2}deg)`, opacity: 1, offset: 0.35, easing: 'ease-in' },
      { transform: `translate(calc(-50% + ${dx * 1.3}px), calc(-50% + ${dy + 90}px)) rotate(${turn}deg)`, opacity: 0 },
    ], { duration: 900 + Math.random() * 500, easing: 'cubic-bezier(.1,.8,.3,1)' }).finished.then(() => el.remove(), () => el.remove());
  }
}

// ---------------------------------------------------------------- page wipe
let leaving = false;
export function go(href: string) {
  if (leaving) return;
  if (calm()) { location.href = href; return; }
  leaving = true;
  store('session', 'ff-wipe', '1');
  document.documentElement.classList.add('wipe-out');
  setTimeout(() => { location.href = href; }, 300);
}

export function plainClick(e: MouseEvent) {
  return e.button === 0 && !e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey && !e.defaultPrevented;
}

export function start() {
  const root = document.documentElement;
  if (root.classList.contains('wipe-in')) setTimeout(() => root.classList.remove('wipe-in'), 500);
  addEventListener('pageshow', (e) => {
    if (e.persisted) { leaving = false; root.classList.remove('wipe-out', 'wipe-in'); store('session', 'ff-wipe', ''); }
  });

  document.addEventListener('click', (e) => {
    const a = (e.target as Element).closest?.('a');
    if (!a || !plainClick(e) || a.target || a.hasAttribute('download')) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.search === location.search)) return;
    e.preventDefault();
    sound.hit();
    feathers(e.clientX || innerWidth / 2, e.clientY || innerHeight / 2);
    // in the tab bar, the shuttle flies to the tapped tab first
    const bar = a.closest<HTMLElement>('.tabs'), shuttle = bar?.querySelector<HTMLElement>('.tab-shuttle');
    if (bar && shuttle && !calm()) {
      const d = a.offsetLeft + a.offsetWidth / 2 - shuttle.offsetLeft, turn = parseFloat(getComputedStyle(shuttle).rotate) || 0;
      const arc = bar.getBoundingClientRect().top > innerHeight / 2 ? -46 : 46, spin = d > 0 ? 180 : -180; // away from the bar
      shuttle.animate([
        { translate: '-50% 0', rotate: `${turn}deg` },
        { translate: `calc(-50% + ${d / 2}px) ${arc}px`, rotate: `${turn + spin}deg`, easing: 'ease-in' },
        { translate: `calc(-50% + ${d}px) 0`, rotate: `${turn + spin * 2}deg` },
      ], { duration: 260, easing: 'ease-out', fill: 'forwards' });
      setTimeout(() => go(url.href), 170);
    } else go(url.href);
  });

  const btn = document.querySelector<HTMLButtonElement>('#sound');
  const show = () => { if (btn) { btn.setAttribute('aria-pressed', String(soundOn())); btn.title = soundOn() ? 'Turn sound off' : 'Turn sound on'; } };
  btn?.addEventListener('click', () => { store('local', 'ff-sound', soundOn() ? 'off' : 'on'); show(); sound.win(); });
  show();

  // reveal on scroll
  const io = new IntersectionObserver((list) => list.forEach((i) => { if (i.isIntersecting) { i.target.classList.add('in'); io.unobserve(i.target); } }), { rootMargin: '0px 0px -8% 0px' });
  document.querySelectorAll('.rise').forEach((el) => io.observe(el));
}
