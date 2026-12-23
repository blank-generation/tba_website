// Links to files in public/ go through here, so the site still works if it is
// ever served under a sub-path (astro.config base). Use asset("og.jpg").
const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const asset = (path: string) => base + path.replace(/^\//, '');
