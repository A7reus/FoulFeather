// Public reads and registration, over plain fetch so pages stay light.
import { sampleMatches, samplePosts, sampleTeams } from './sample.ts';
import type { Division, Match, Photo, Post, Settings, Team } from './types.ts';

export const SUPABASE_URL: string = (import.meta.env.PUBLIC_SUPABASE_URL ?? '').replace(/\/$/, '');
export const SUPABASE_KEY: string = import.meta.env.PUBLIC_SUPABASE_KEY ?? '';
/** False until Supabase is connected. The site then shows labelled sample data. */
export const connected = !!(SUPABASE_URL && SUPABASE_KEY);

export const DEFAULTS: Settings = {
  dates: 'To be announced', venue: 'To be announced', deadline: null,
  registration_open: false, certificates_open: false, fee: 200, bkash: '', nagad: '', contact: '', event_url: '',
};

async function rest<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${path}`, {
    ...init,
    headers: { apikey: SUPABASE_KEY, 'content-type': 'application/json' },
    signal: AbortSignal.timeout(12000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok) throw new Error(body?.message ?? `The server answered ${res.status}.`);
  return body as T;
}

export async function getSettings(): Promise<Settings> {
  if (!connected) return DEFAULTS;
  return (await rest<Settings[]>('settings?select=*'))[0] ?? DEFAULTS;
}

export async function getBracket(division: Division): Promise<{ teams: Team[]; matches: Match[] }> {
  if (!connected) return { teams: sampleTeams(division), matches: sampleMatches(division) };
  const [teams, matches] = await Promise.all([
    rest<Team[]>(`public_teams?division=eq.${division}&select=*`),
    rest<Match[]>(`matches?division=eq.${division}&select=*&order=stage,round,slot`),
  ]);
  return { teams, matches };
}

const visible = () => `published=is.true&published_at=lte.${encodeURIComponent(new Date().toISOString())}`;

export async function getPosts(limit = 50): Promise<Post[]> {
  if (!connected) return samplePosts.slice(0, limit);
  return rest(`posts?select=*&${visible()}&order=pinned.desc,published_at.desc&limit=${limit}`);
}

export async function getPost(slug: string): Promise<Post | null> {
  if (!connected) return samplePosts.find((p) => p.slug === slug) ?? null;
  return (await rest<Post[]>(`posts?select=*&${visible()}&slug=eq.${encodeURIComponent(slug)}`))[0] ?? null;
}

export async function getPhotos(): Promise<Photo[]> {
  if (!connected) return [];
  return rest('photos?select=*&order=created_at.desc');
}

/** Public address of a gallery file. Thumbnails live under thumbs/. */
export const photoUrl = (path: string, thumb = false) => `${SUPABASE_URL}/storage/v1/object/public/gallery/${thumb ? 'thumbs/' : ''}${path}`;

export interface Verified { code: string; player: string; partner: string; team: string; division: Division; award: string }
/** A certificate code is the entry code plus the player's slot, like FF-M-3A7C21-1. */
export const CERT_CODE = /^FF-[MW]-[A-Z0-9]{6}-[12]$/;

export async function verifyCertificate(code: string): Promise<Verified | null> {
  if (!connected || !CERT_CODE.test(code)) return null;
  return (await rest<Verified[]>('rpc/verify_certificate', { method: 'POST', body: JSON.stringify({ p_code: code }) }))[0] ?? null;
}

export interface Entry {
  division: Division; name: string; pay_method: string; trx_id: string; pay_from: string;
  players: { name: string; batch: string; student_id: string; phone: string; email: string }[];
}
