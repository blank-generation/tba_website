// Share image and icons. Run after art.mjs (it reads the member collages).
import sharp from 'sharp';
import { create } from 'fontkitten';
import { readFile, writeFile } from 'node:fs/promises';

// Share preview, 1200×630: the four member collages side by side, logo on top.
// Each collage is 4:5, so every column is a full-height slice; `x` picks the
// slice (0 = left edge, 1 = right edge) that keeps the player and their ink.
const W = 1200, H = 630, col = W / 4;
const slices = [['srini', .35], ['dilip', .45], ['vidyuth', .6], ['vijay', .55]];
const columns = await Promise.all(slices.map(async ([who, x], i) => {
  const img = sharp(`public/member-${who}.webp`).resize({ height: H });
  const { width } = await img.clone().toBuffer({ resolveWithObject: true }).then(r => r.info);
  return { input: await img.extract({ left: Math.round((width - col) * x), top: 0, width: col, height: H }).toBuffer(), left: i * col, top: 0 };
}));
// The logo sits small and low in the middle, below Dilip's and Vidyuth's faces.
const logo = await sharp('public/Broadway_Logo.png').trim().resize({ width: 420 }).toBuffer({ resolveWithObject: true });
const logoLeft = Math.round((W - logo.info.width) / 2), logoTop = H - logo.info.height - 48;
const cy = logoTop + logo.info.height / 2;
// A soft pool of shadow under the logo so it reads over any of the photographs.
const shade = Buffer.from(`<svg width="${W}" height="${H}"><defs><radialGradient id="g" cx="50%" cy="50%" r="50%">
  <stop offset="0" stop-color="#0c0c0f" stop-opacity=".5"/><stop offset=".6" stop-color="#0c0c0f" stop-opacity=".25"/><stop offset="1" stop-color="#0c0c0f" stop-opacity="0"/></radialGradient></defs>
  <ellipse cx="${W/2}" cy="${cy}" rx="360" ry="170" fill="url(#g)"/></svg>`);
await sharp({ create: { width: W, height: H, channels: 3, background: '#0c0c0f' } })
  .composite([...columns, { input: shade }, { input: logo.data, left: logoLeft, top: logoTop }])
  .jpeg({ quality: 86, mozjpeg: true }).toFile('public/og.jpg');

// Icons: "TBA" set like the logo (pink face, black and mint offsets, tilted)
// on the site's near-black, as PNGs plus a favicon.ico holding 16, 32 and 48.
// The letters are Bungee outlines (the face of the NO ACT title), drawn as SVG
// paths and thickened with a stroke of their own colour.
const font = create(await readFile('node_modules/@fontsource/bungee/files/bungee-latin-400-normal.woff'));
let pen = 0, letters = '';
for (const char of 'TBA') {
  const glyph = font.glyphForCodePoint(char.codePointAt(0));
  letters += `<path transform="translate(${pen} 0)" d="${glyph.path.toSVG()}"/>`;
  pen += glyph.advanceWidth + 10;
}
const em = font.unitsPerEm;
// Glyph space points up, so flip it; then lean the word like the logo.
const layer = (fill, d) => `<g fill="${fill}" stroke="${fill}" stroke-width="50" stroke-linejoin="round" transform="translate(${d} ${-d})">${letters}</g>`;
const markSvg = (size, pad, off) => {
  const scale = size * (1 - pad * 2) / (pen + off * 2);
  return `<g transform="translate(${size / 2} ${size / 2}) rotate(-8) scale(${scale} ${-scale}) translate(${-(pen + off * 2) / 2} ${-em * .36})">`
    + layer('#24fcba', off * 2) + layer('#000', off) + layer('#fd007d', 0) + '</g>';
};
// Small sizes get thinner offsets so the letters don't blur into them.
function icon(size, pad = .1, round = .22, off = size < 64 ? 45 : 70) {
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}">
    <rect width="${size}" height="${size}" rx="${size * round}" fill="#0c0c0f"/>${markSvg(size, pad, off)}</svg>`)).png().toBuffer();
}
await writeFile('public/apple-touch-icon.png', await icon(180, .12, 0));
await writeFile('public/icon-192.png', await icon(192));
await writeFile('public/icon-512.png', await icon(512));
// ICO: a directory of PNG images (supported by every browser that reads .ico).
const pngs = await Promise.all([16, 32, 48].map(s => icon(s, .03, .18)));
const head = Buffer.alloc(6 + 16 * pngs.length);
head.writeUInt16LE(1, 2); head.writeUInt16LE(pngs.length, 4);
let offset = head.length;
pngs.forEach((png, i) => {
  const s = [16, 32, 48][i], e = 6 + 16 * i;
  head.writeUInt8(s, e); head.writeUInt8(s, e + 1); head.writeUInt16LE(1, e + 4); head.writeUInt16LE(32, e + 6);
  head.writeUInt32LE(png.length, e + 8); head.writeUInt32LE(offset, e + 12); offset += png.length;
});
await writeFile('public/favicon.ico', Buffer.concat([head, ...pngs]));
