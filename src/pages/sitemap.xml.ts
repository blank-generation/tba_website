import type { APIRoute } from 'astro';
import { asset } from '../url';

// One page, so one entry. Needs SITE_URL at build time for an absolute <loc>.
export const GET: APIRoute = ({ site }) => new Response(
  `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${site ? new URL(asset(''), site).href : asset('')}</loc><lastmod>${new Date().toISOString().slice(0, 10)}</lastmod></url>
</urlset>
`,
  { headers: { 'Content-Type': 'application/xml; charset=utf-8' } },
);
