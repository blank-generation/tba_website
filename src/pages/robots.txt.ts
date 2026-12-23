import type { APIRoute } from 'astro';
import { asset } from '../url';

export const GET: APIRoute = ({ site }) => new Response(
  ['User-agent: *', 'Allow: /', site && `Sitemap: ${new URL(asset('sitemap.xml'), site).href}`].filter(Boolean).join('\n') + '\n',
  { headers: { 'Content-Type': 'text/plain; charset=utf-8' } },
);
