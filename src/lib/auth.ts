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

export const signIn = () => db.auth.signInWithOAuth({
  provider: 'google', options: { redirectTo: location.origin + location.pathname, queryParams: { prompt: 'select_account' } },
});
export const signOut = () => db.auth.signOut({ scope: 'local' });

/** Unwraps a Supabase answer, throwing a readable error. */
export async function ok<T>(q: PromiseLike<{ data: T; error: { message: string } | null }>): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data;
}
export const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong.');
