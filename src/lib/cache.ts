import type { AstroGlobal } from 'astro';

/** Let Netlify's CDN serve the page for a minute, then refresh it in the background. */
export function cache(Astro: AstroGlobal) {
  Astro.response.headers.set('Cache-Control', 'public, max-age=0, must-revalidate');
  Astro.response.headers.set('Netlify-CDN-Cache-Control', 'public, durable, s-maxage=60, stale-while-revalidate=3600');
}

/** A page should still open when the database is down. Says whether the value is the fallback. */
export async function attempt<T>(load: Promise<T>, fallback: T): Promise<[T, boolean]> {
  try { return [await load, false]; } catch (e) { console.error(e); return [fallback, true]; }
}
