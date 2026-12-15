import { SITE } from '../config';
export const GET = () => new Response(JSON.stringify({
  name: `${SITE.name} ${SITE.year}`, short_name: SITE.name, start_url: '/', display: 'standalone', background_color: '#070301', theme_color: '#070301',
  icons: [192, 512].map((n) => ({ src: `/icon-${n}.png`, sizes: `${n}x${n}`, type: 'image/png' })),
}), { headers: { 'content-type': 'application/manifest+json' } });
