// The site is served under a sub-path on GitHub Pages (/tba_website/), so every
// link to a file in public/ goes through here. Use asset('og.jpg'), not '/og.jpg'.
const base = import.meta.env.BASE_URL.replace(/\/?$/, '/');
export const asset = (path: string) => base + path.replace(/^\//, '');
