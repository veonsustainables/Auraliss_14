import { defineConfig } from 'astro/config';

// GitHub Pages serves the repository at /<name>/. The workflow sets SITE_BASE for that build; locally the site stays at the root.
export default defineConfig({
  site: 'https://veonsustainables.github.io',
  base: process.env.SITE_BASE || '/',
  devToolbar: { enabled: false },
  prefetch: { prefetchAll: true, defaultStrategy: 'hover' },
});
