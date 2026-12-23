import { defineConfig } from 'astro/config';

// Served from https://blank-generation.github.io/tba_website/. With a custom
// domain later, set site to that domain and base to '/'.
// GitHub Pages serves the committed docs/ folder (Settings → Pages → Deploy
// from a branch → main, /docs), so run npm run build and commit docs/.
export default defineConfig({
  outDir: './docs',
  site: process.env.SITE_URL ?? 'https://blank-generation.github.io',
  base: process.env.BASE_PATH ?? '/tba_website',
  devToolbar: { enabled: false },
});
