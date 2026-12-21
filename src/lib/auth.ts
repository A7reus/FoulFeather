// Signed-in client. Only the certificates and admin pages load this.
import { createClient, type User } from '@supabase/supabase-js';
import { useEffect, useState } from 'preact/hooks';
import { connected, SUPABASE_KEY, SUPABASE_URL } from './api.ts';

export const db = connected ? createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } }) : null!;

/** undefined while checking, null when signed out. */
export function useUser(): User | null | undefined {
  const [user, setUser] = useState<User | null | undefined>(connected ? undefined : null);
  useEffect(() => {
    if (!connected) return;
    const { data } = db.auth.onAuthStateChange((_, session) => setUser((old) => (old && old.id === session?.user.id ? old : session?.user ?? null)));
    return () => data.subscription.unsubscribe();
  }, []);
  return user;
}

/** juniv: ask Google to offer only university accounts. The database enforces it either way. */
export const signIn = (juniv = false) => db.auth.signInWithOAuth({
  provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account', ...(juniv && { hd: 'juniv.edu' }) } },
});
export const isJuniv = (email = '') => /^[^@\s]+@([a-z0-9-]+\.)*juniv\.edu$/i.test(email.trim());
/** The reason Supabase gives when it refuses a sign-in, then tidies the address bar. */
export function signInError(refused = 'Please sign in with your @juniv.edu account.'): string {
  const q = new URLSearchParams(location.search + '&' + location.hash.slice(1));
  if (!q.get('error')) return '';
  history.replaceState(null, '', location.pathname + location.search.replace(/[?&](error|error_code|error_description)=[^&]*/g, '').replace(/^&/, '?'));
  return /juniv/i.test(q.get('error_description') ?? '') ? refused : 'Sign-in did not finish. Please try again.';
}
export const signOut = () => db.auth.signOut({ scope: 'local' });

/** Unwraps a Supabase answer, throwing a readable error. */
export async function ok<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
