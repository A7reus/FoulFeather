import { useEffect, useRef, useState } from 'preact/hooks';
import { connected, type Entry } from '../lib/api';
import { db, isJuniv, ok, signIn, signInError, signOut, useUser } from '../lib/auth';
import { dateTime } from '../lib/format';
import { DIVISIONS, type Division, type Settings } from '../lib/types';
import { feathers, sound, store } from '../scripts/fx';
import { Sprite } from './Sprite';

const blank = { name: '', batch: '', student_id: '', phone: '', email: '' };
type Player = typeof blank;
type Errors = Record<string, string>;
const phone = (v: string) => v.replace(/[\s()+-]/g, '').replace(/^88/, '');
const STEPS = ['Tournament', 'Player 1', 'Player 2', 'Team and payment'];
const DRAFT = 'ff-entry';

function checkPlayer(p: Player, other?: Player): Errors {
  const e: Errors = {};
  if (p.name.trim().length < 2) e.name = 'Enter the full name.';
  if (!p.batch.trim()) e.batch = 'Enter the batch.';
  if (!/^[a-z0-9/-]{3,25}$/i.test(p.student_id.trim())) e.student_id = 'Use letters, numbers, - or / only.';
  else if (other && other.student_id.trim().toUpperCase() === p.student_id.trim().toUpperCase()) e.student_id = 'Both players have the same student ID.';
  if (!/^01[3-9]\d{8}$/.test(phone(p.phone))) e.phone = 'Enter an 11-digit mobile number, like 01712345678.';
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email.trim())) e.email = 'Enter a valid email address.';
  else if (!isJuniv(p.email)) e.email = 'Use a @juniv.edu email address.';
  else if (other && other.email.trim().toLowerCase() === p.email.trim().toLowerCase()) e.email = 'Each player needs their own email.';
  return e;
}

export default function Register({ settings: s, down }: { settings: Settings; down: boolean }) {
  const [step, setStep] = useState(0);
  const [division, setDivision] = useState<Division | ''>('');
  const [players, setPlayers] = useState<[Player, Player]>([blank, blank]);
  const methods = (['bkash', 'nagad'] as const).filter((m) => s[m]);
  const [team, setTeam] = useState({ name: '', pay_method: methods[0] ?? 'bkash', trx_id: '', pay_from: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [mood, setMood] = useState<0 | 1 | 2>(0);
  const [fail, setFail] = useState('');
  const [busy, setBusy] = useState(false);
  const [ref, setRef] = useState('');
  const [agree, setAgree] = useState(false);
  const box = useRef<HTMLFormElement>(null);
  const user = useUser();
  const [admin, setAdmin] = useState<boolean>();
  const [signFail, setSignFail] = useState('');
  const mine = user?.email?.toLowerCase() ?? '';
  const locked = !!user && admin === false; // player 1 is the signed-in student

  useEffect(() => {
    try {
      const d = JSON.parse(store('session', DRAFT) || 'null');
      if (d) { setDivision(d.division); setPlayers(d.players); setTeam((t) => ({ ...t, name: d.name })); }
    } catch { /* an unreadable draft is dropped */ }
    const d = new URLSearchParams(location.search).get('d');
    if (d === 'men' || d === 'women') setDivision(d);
  }, []);
  useEffect(() => { setSignFail(signInError()); }, []);
  useEffect(() => {
    setAdmin(undefined);
    if (user) ok(db.rpc('is_admin')).then((a) => setAdmin(!!a), () => setAdmin(false));
  }, [user]);
  useEffect(() => { if (locked) setPlayers((ps) => [{ ...ps[0], email: mine }, ps[1]]); }, [locked, mine]);
  useEffect(() => { if (division) store('session', DRAFT, JSON.stringify({ division, players, name: team.name })); }, [division, players, team.name]);

  const late = !!s.deadline && Date.now() > Date.parse(s.deadline);
  if (down || (connected && (!s.registration_open || late))) {
    return (
      <div class="card notice">
        <Sprite name="umpire" frame={0} scale={2} />
        <div>
          <h2>{down ? 'Registration could not load' : late ? 'Registration has closed' : 'Registration opens soon'}</h2>
          <p>{down ? 'Please refresh in a minute.' : late ? 'The deadline has passed.' : 'Watch the news page for the date.'}</p>
          {!late && !down && <><h3>Have these ready</h3><ul>
            <li>Name, batch, student ID and phone for both players</li>
            <li>A @juniv.edu Google account for each player. You sign in with it to register and to get certificates.</li>
            <li>৳{s.fee} for the team, paid by bKash or Nagad</li>
          </ul></>}
          {s.contact && <p>Questions: {s.contact}</p>}
        </div>
      </div>
    );
  }

  if (connected && (user === undefined || (user && admin === undefined))) return <p class="loading">Checking your sign-in</p>;
  if (connected && (!user || (!isJuniv(mine) && !admin))) {
    return (
      <div class="card notice">
        <Sprite name="umpire" frame={0} scale={2} />
        <div>
          <h2>{user ? 'Use your university account' : 'Sign in to register'}</h2>
          <p>{user ? <>{user.email} is not a @juniv.edu account.</> : 'Sign in with your @juniv.edu Google account. Your partner needs one too.'}</p>
          {signFail && <p class="alert" role="alert">{signFail}</p>}
          <p class="actions"><button type="button" class="btn" onClick={async () => {
            if (user) await signOut();
            const { error } = await signIn(true); if (error) setSignFail(error.message);
          }}>{user ? 'Use another account' : 'Sign in with Google'}</button></p>
          {s.contact && <p>Questions: {s.contact}</p>}
        </div>
      </div>
    );
  }

  if (ref) {
    return (
      <div class="card done">
        <Sprite name="umpire" frame={2} scale={2} />
        <h2 tabIndex={-1} ref={(el) => el?.focus()}>You're in the queue!</h2>
        <p>Your entry code is</p>
        <p class="code">{ref}</p>
        <p>Take a screenshot. An organiser will check the payment and approve <strong>{team.name}</strong>. Sign in on the certificates page to see the status.</p>
        <p class="actions"><a class="btn" href="/certificates">Check status</a><a class="btn ghost" href="/bracket">See bracket</a></p>
      </div>
    );
  }

  const move = (to: number) => {
    setStep(to); setErrors({}); setFail(''); setMood(0);
    requestAnimationFrame(() => { box.current?.querySelector<HTMLElement>('h2')?.focus({ preventScroll: true }); box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  };
  const fault = (e: Errors, text = '') => {
    setErrors(e); setFail(text); setMood(1); sound.fault(); navigator.vibrate?.(60);
    requestAnimationFrame(() => box.current?.querySelector<HTMLElement>('[aria-invalid=true]')?.focus());
  };

  async function next(ev: Event) {
    ev.preventDefault();
    if (busy) return;
    if (step === 0) return division ? (sound.hit(), move(1)) : fault({}, 'Choose a tournament first.');
    if (step < 3) {
      const e = checkPlayer(players[step - 1], step === 2 ? players[0] : undefined);
      return Object.keys(e).length ? fault(e) : (sound.hit(), move(step + 1));
    }
    const e: Errors = {};
    if (team.name.trim().length < 2) e.team = 'Enter a team name.';
    if (!/^[a-z0-9]{6,20}$/i.test(team.trx_id.trim())) e.trx_id = 'Enter the transaction ID from the payment message.';
    if (!/^01[3-9]\d{8}$/.test(phone(team.pay_from))) e.pay_from = 'Enter the 11-digit number you paid from.';
    if (!agree) e.agree = 'Tick the declaration to submit your entry.';
    if (Object.keys(e).length) return fault(e);
    if (!connected) return fault({}, 'This is a preview, so nothing was sent. Connect the database to accept entries.');
    // player 1 may have been edited after player 2 was checked
    for (const i of [0, 1]) if (Object.keys(checkPlayer(players[i], players[1 - i])).length) { move(i + 1); return fault(checkPlayer(players[i], players[1 - i])); }
    setBusy(true); setFail('');
    try {
      const code = await ok(db.rpc('register_team', { p: { division, ...team, players } as Entry })) as string;
      store('session', DRAFT, '');
      setRef(code); sound.win(); feathers(innerWidth / 2, innerHeight / 3, 18, 180);
    } catch (err) {
      fault({}, /fetch|network|timeout/i.test((err as Error).message) ? 'No connection. Your details are still here, so try again.' : (err as Error).message);
    } finally { setBusy(false); }
  }

  const field = (id: string, label: string, value: string, set: (v: string) => void, props: Record<string, unknown> = {}, hint = '') => (
    <label class="field">
      <span>{label}</span>
      <input name={id} value={value} onInput={(e) => { set(e.currentTarget.value); if (errors[id]) setErrors({ ...errors, [id]: '' }); }}
        aria-invalid={errors[id] ? 'true' : undefined} aria-describedby={errors[id] || hint ? `${id}-note` : undefined} {...props} />
      {(errors[id] || hint) && <small id={`${id}-note`} class={errors[id] ? 'bad' : ''}>{errors[id] || hint}</small>}
    </label>
  );
  const player = (i: 0 | 1) => {
    const p = players[i], set = (k: keyof Player) => (v: string) => setPlayers((ps) => ps.map((q, j) => (j === i ? { ...q, [k]: v } : q)) as [Player, Player]);
    return (
      <div class="fields" key={i}>
        {field('name', 'Full name', p.name, set('name'), { maxLength: 60, autocomplete: i ? 'off' : 'name' }, 'As it should appear on the certificate')}
        {field('batch', 'Batch', p.batch, set('batch'), { maxLength: 20, placeholder: 'e.g. 32' })}
        {field('student_id', 'Student ID', p.student_id, set('student_id'), { maxLength: 25, autocapitalize: 'characters' })}
        {field('phone', 'Mobile number', p.phone, set('phone'), { type: 'tel', inputMode: 'tel', maxLength: 20, autocomplete: i ? 'off' : 'tel' })}
        {field('email', 'University email', p.email, set('email'), { type: 'email', inputMode: 'email', maxLength: 120, autocomplete: 'off', placeholder: 'name@juniv.edu', readOnly: i === 0 && locked },
          i === 0 && locked ? 'The account you signed in with' : `${i ? 'Their' : 'Your'} @juniv.edu Google account, used later to get the certificate.`)}
      </div>
    );
  };

  return (
    <form class="entry" ref={box} onSubmit={next} noValidate>
      {user && <p class="row who"><span>Signed in as {user.email}</span><button type="button" class="btn small ghost" onClick={() => signOut()}>Sign out</button></p>}
      <ol class="rally" aria-label={`Step ${step + 1} of 4`}>
        {STEPS.map((t, i) => <li class={i < step ? 'won' : i === step ? 'now' : ''} aria-current={i === step ? 'step' : undefined}><b>{i + 1}</b><span>{t}</span></li>)}
        <i class="sprite rally-shuttle" key={step} style={`--s:${step}`} aria-hidden="true" />
      </ol>
      <div class="card entry-card">
        <div class={`entry-umpire ${mood === 1 ? 'fault' : ''}`} key={`${mood}${fail}${Object.values(errors).join('')}`}>
          <Sprite name="umpire" frame={mood} scale={1} />
          {mood === 1 && <b class="shout">Fault!</b>}
        </div>
        <h2 tabIndex={-1}>{['Which tournament?', 'Player 1', 'Player 2', 'Team and payment'][step]}</h2>

        {step === 0 && (
          <div class="choose" role="radiogroup" aria-label="Tournament">
            {(Object.keys(DIVISIONS) as Division[]).map((d) => (
              <label class={division === d ? 'on' : ''}>
                <input type="radio" name="division" checked={division === d} onChange={() => { setDivision(d); sound.tap(); setMood(0); setFail(''); }} />
                <Sprite name={`medal-${d}`} scale={2} /><b>{DIVISIONS[d]}</b>
              </label>
            ))}
          </div>
        )}
        {step === 1 && player(0)}
        {step === 2 && player(1)}
        {step === 3 && (
          <div class="fields">
            {field('team', 'Team name', team.name, (v) => setTeam({ ...team, name: v }), { maxLength: 30 })}
            <div class="pay">
              <p><strong>Send ৳{s.fee}</strong>, then fill in the details below.</p>
              {methods.length ? methods.map((m) => (
                <p class="pay-line"><span>{m === 'bkash' ? 'bKash' : 'Nagad'}</span><b>{s[m]}</b>
                  <button type="button" class="btn small ghost" onClick={(e) => { const b = e.currentTarget; navigator.clipboard?.writeText(s[m]).then(() => { b.textContent = 'Copied'; }); }}>Copy</button></p>
              )) : <p>The payment number will be announced.</p>}
            </div>
            <fieldset class="field"><legend>Paid with</legend>
              <div class="seg">{(methods.length ? methods : (['bkash', 'nagad'] as const)).map((m) => (
                <label class={team.pay_method === m ? 'on' : ''}><input type="radio" name="pay" checked={team.pay_method === m} onChange={() => setTeam({ ...team, pay_method: m })} />{m === 'bkash' ? 'bKash' : 'Nagad'}</label>
              ))}</div>
            </fieldset>
            {field('trx_id', 'Transaction ID', team.trx_id, (v) => setTeam({ ...team, trx_id: v }), { maxLength: 20, autocapitalize: 'characters', autocomplete: 'off' })}
            {field('pay_from', 'Number you paid from', team.pay_from, (v) => setTeam({ ...team, pay_from: v }), { type: 'tel', inputMode: 'tel', maxLength: 20 })}
            <p class="fine">Organisers use these details only to run the tournament. The bracket shows team and player names, nothing else.</p>
            <div class="declare">
              <label class="check">
                <input type="checkbox" name="agree" checked={agree} onChange={(e) => { setAgree(e.currentTarget.checked); if (errors.agree) setErrors({ ...errors, agree: '' }); }}
                  aria-invalid={errors.agree ? 'true' : undefined} aria-describedby={errors.agree ? 'agree-note' : undefined} />
                <span>I declare that the information in this entry is true and correct, that both players are current students of the Department of CSE, Jahangirnagar University, and that my partner agrees to this entry. We will abide by the tournament rules and accept the organisers' decisions as final.</span>
              </label>
              {errors.agree && <small id="agree-note">{errors.agree}</small>}
            </div>
          </div>
        )}

        {fail && <p class="alert" role="alert">{fail}</p>}
        <p class="actions">
          {step > 0 && <button type="button" class="btn ghost" onClick={() => { sound.tap(); move(step - 1); }}>Back</button>}
          <button class="btn" disabled={busy}>{busy ? 'Sending' : step === 3 ? 'Submit entry' : 'Next'}</button>
        </p>
      </div>
      {s.deadline && <p class="fine">Registration closes {dateTime(s.deadline)}.</p>}
    </form>
  );
}
