import netlify from '@astrojs/netlify';
import preact from '@astrojs/preact';
import { defineConfig } from 'astro/config';

export default defineConfig({
  site: process.env.URL || 'http://localhost:4321', // Netlify sets URL
  adapter: netlify(),
  integrations: [preact()],
  prefetch: { prefetchAll: true, defaultStrategy: 'tap' },
  devToolbar: { enabled: false },
});
