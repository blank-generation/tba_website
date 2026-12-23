import { defineConfig } from 'astro/config';

// Served from https://thebroadwayaddicts.com via GitHub Pages, which publishes
// the committed docs/ folder (Settings → Pages → Deploy from a branch → main,
// /docs). Run npm run build and commit docs/. public/CNAME keeps the custom
// domain, since every build empties docs/.
export default defineConfig({
  outDir: './docs',
  site: 'https://thebroadwayaddicts.com',
  devToolbar: { enabled: false },
});
