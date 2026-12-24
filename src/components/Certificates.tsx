import { useEffect, useRef, useState } from 'preact/hooks';
import { encode } from 'uqr';
import { SITE } from '../config';
import { connected, getSettings } from '../lib/api';
import { db, message, ok, signIn, signInError, signOut, useUser } from '../lib/auth';
import { DIVISIONS, type Division } from '../lib/types';
import { feathers, sound } from '../scripts/fx';
import { Sprite } from './Sprite';

interface MyEntry { ref: string; slot: number; player: string; partner: string; team: string; division: Division; status: 'pending' | 'approved' | 'rejected'; note: string; award: string }
// Under each signature line: [first line, second line]. Signature images go above the line once they arrive.
const SIGNERS = [['Chairman', 'Department of CSE'], ['Signature 2 (placeholder)', 'Title to be confirmed']] as const;
const STATUS = { pending: 'Waiting for payment check', approved: 'Approved', rejected: 'Not accepted' };

export default function Certificates() {
  const user = useUser();
  const [entry, setEntry] = useState<MyEntry | null | undefined>();
  const [open, setOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    setError(signInError());
  }, []);
  useEffect(() => {
    if (!user) return setEntry(undefined);
    Promise.all([ok(db.rpc('my_entry')), getSettings()])
      .then(([rows, s]) => { setEntry((rows as MyEntry[])[0] ?? null); setOpen(s.certificates_open); }, (e) => setError(message(e)));
  }, [user]);

  if (user === undefined) return <p class="loading">Checking your sign-in</p>;
  if (!user) {
    return (
      <div class="card notice">
        <Sprite name="station-certificates" scale={2} />
        <div>
          <h2>Participant sign-in</h2>
          <p>Use the @juniv.edu Google account you gave when your team registered. You will see your entry status here, and your certificate after the tournament.</p>
          {error && <p class="alert" role="alert">{error}</p>}
          <button type="button" class="btn" disabled={!connected} onClick={async () => { const { error } = await signIn(true); if (error) setError(error.message); }}>Sign in with Google</button>
          {!connected && <><p class="fine">Sign-in works once the database is connected. This is how a certificate will look:</p>
            <Paper entry={{ ref: 'FF-SAMPLE', slot: 1, player: 'Participant Name', partner: 'Partner Name', team: 'Team Name', division: 'men', status: 'pending', note: '', award: 'Participant' }} final={false} /></>}
        </div>
      </div>
    );
  }
  const ready = open && entry?.status === 'approved';
  return (
    <div class="portal">
      <p class="row who"><span>Signed in as {user.email}</span><button type="button" class="btn small ghost" onClick={() => signOut()}>Sign out</button></p>
      {error && <p class="alert" role="alert">{error}</p>}
      {entry === undefined && !error && <p class="loading">Finding your entry</p>}
      {entry === null && (
        <div class="empty"><Sprite name="mascot" frame={2} scale={2} /><h2>No entry for this email</h2><p>Sign in with the email your team registered with, or ask an organiser.</p><a class="btn" href="/register">Register a team</a></div>
      )}
      {entry && (
        <>
          <div class="card">
            <p class="meta"><span>{DIVISIONS[entry.division]}</span><b class={`tag ${entry.status}`}>{STATUS[entry.status]}</b></p>
            <h2>{entry.team}</h2>
            <p>{entry.player} and {entry.partner}<br />Entry code {entry.ref}</p>
            {entry.note && <p class="alert">{entry.note}</p>}
          </div>
          {entry.status !== 'rejected' && <>
            <h2>Your certificate</h2>
            {!ready && <p>Certificates are released after the tournament. This is a sample.</p>}
            <Paper entry={entry} final={ready} />
          </>}
        </>
      )}
    </div>
  );
}

function Paper({ entry, final }: { entry: MyEntry; final: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [error, setError] = useState('');
  useEffect(() => { draw(ref.current!, entry, final).catch(() => setError('The certificate could not be drawn. Please refresh.')); }, [entry, final]);
  const save = (e: MouseEvent) => {
    ref.current!.toBlob((blob) => {
      if (!blob) return setError('Saving failed. Please try again.');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = `${SITE.name}-${SITE.year}-${entry.player.replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      sound.win(); feathers(e.clientX, e.clientY, 14, 140);
    }, 'image/png');
  };
  return (
    <div class="paper">
      <canvas ref={ref} width={1536} height={1024} role="img" aria-label={`${final ? 'Certificate' : 'Sample certificate'} for ${entry.player}`} />
      {error && <p class="alert">{error}</p>}
      {final && <button type="button" class="btn" onClick={save}>Download certificate</button>}
    </div>
  );
}

// PLACEHOLDER design: change the wording, signatures and layout here.
async function draw(canvas: HTMLCanvasElement, e: MyEntry, final: boolean) {
  const load = async (src: string) => { const i = new Image(); i.src = src; await i.decode(); return i; };
  const [frame, batch, ju, medal] = await Promise.all([load('/art/certificate-frame.webp'), load('/logos/aterrador.svg'), load('/logos/ju.svg'), load(`/art/medal-${e.division}.webp`),
    document.fonts.load('400 60px "Jersey 15"'), document.fonts.load('600 60px "Hind Siliguri"', e.player + 'ক'), document.fonts.load('400 30px "Hind Siliguri"', e.team + 'ক')]);
  const c = canvas.getContext('2d')!, mid = 768;
  const text = (t: string, y: number, font: string, size: number, colour = '#070301', max = 1120) => {
    const face = (s: number) => { c.font = `${font.replace('$', `${s}px`)}`; };
    face(size);
    while (c.measureText(t).width > max && size > 20) face(--size);
    c.fillStyle = colour; c.textAlign = 'center'; c.fillText(t, mid, y);
  };
  const title = '400 $ "Jersey 15", "Hind Siliguri"', bold = '600 $ "Hind Siliguri"', plain = '400 $ "Hind Siliguri"';
  c.drawImage(frame, 0, 0, 1536, 1024);
  text(`${SITE.name} ${SITE.year}`, 175, title, 54, '#b35f00', 440);
  let half = c.measureText(`${SITE.name} ${SITE.year}`).width / 2;
  text(SITE.tagline, 215, plain, 25, '#070301', 440);
  half = Math.max(half, c.measureText(SITE.tagline).width / 2) + 40; // both logos sit 40px from the words
  const jw = 118 * (ju.naturalWidth / ju.naturalHeight);
  c.drawImage(ju, mid - half - jw, 105, jw, 118);
  c.fillStyle = '#070301'; c.fillRect(mid + half, 122, 260, 88);
  c.drawImage(batch, mid + half + 15, 134, 230, 230 * 120 / 422);
  text(`Certificate of ${e.award === 'Participant' ? 'Participation' : 'Achievement'}`, 345, title, 76);
  text('presented to', 408, plain, 30);
  text(e.player, 500, bold, 74, '#b35f00');
  c.fillStyle = '#f69308'; c.fillRect(368, 528, 800, 4);
  text({ Champion: 'Champions of', 'Runner-up': 'Runners-up of' }[e.award] ?? 'for taking part in', 586, plain, 30);
  text(`${DIVISIONS[e.division]} with ${e.partner}`, 634, bold, 36);
  text(/^team\b/i.test(e.team) ? e.team : `Team ${e.team}`, 680, plain, 30);
  c.imageSmoothingEnabled = false;
  c.drawImage(medal, mid - medal.width, 716, medal.width * 2, medal.height * 2);
  c.imageSmoothingEnabled = true;
  SIGNERS.forEach(([first, second], i) => {
    const x = i ? 1106 : 430;
    c.fillStyle = '#070301'; c.fillRect(x - 150, 790, 300, 3);
    c.font = '600 24px "Hind Siliguri"'; c.fillText(first, x, 824);
    c.font = '400 20px "Hind Siliguri"'; c.fillText(second, x, 852);
  });
  // QR code to the public check, drawn square by square so it stays sharp
  const code = `${e.ref}-${e.slot}`, qr = encode(`${location.origin}/verify/${code}`, { ecc: 'M', border: 0 });
  const cell = Math.floor(116 / qr.size), size = cell * qr.size, qx = 1352 - size / 2, qy = 590;
  c.fillStyle = '#fffdf7'; c.fillRect(qx - 8, qy - 8, size + 16, size + 16);
  c.fillStyle = '#070301';
  qr.data.forEach((row, y) => row.forEach((on, x) => { if (on) c.fillRect(qx + x * cell, qy + y * cell, cell, cell); }));
  c.font = '400 18px "Hind Siliguri"'; c.textAlign = 'center'; c.fillText('Scan to verify', 1352, qy + size + 30);
  text(`${SITE.department}, ${SITE.university}. Certificate ${code}`, 892, plain, 20);
  if (!final) {
    c.save(); c.translate(mid, 530); c.rotate(-0.4); c.globalAlpha = 0.16; c.fillStyle = '#b35f00'; c.font = '400 330px "Jersey 15"'; c.fillText('SAMPLE', 0, 110); c.restore();
  }
}
