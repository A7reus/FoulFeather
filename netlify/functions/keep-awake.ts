// Free Supabase projects pause after a week without traffic. One small read a day prevents that.
export default async () => {
  const { PUBLIC_SUPABASE_URL: url, PUBLIC_SUPABASE_KEY: key } = process.env;
  if (!url || !key) return;
  const res = await fetch(`${url}/rest/v1/settings?select=id`, { headers: { apikey: key } });
  console.log('keep-awake', res.status);
};
export const config = { schedule: '@daily' };
