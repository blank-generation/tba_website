import sharp from 'sharp';
import { readdir, mkdir, writeFile, rm } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';
import { name, shortBio, bio, members, influences, profiles, pressPhotos, album, status, contact } from '../src/band.ts';

// sRGB equivalents of the OKLCH tokens in src/style.css.
const ink = { bg:[12,12,15], paper:[242,238,230], cobalt:[26,56,233], red:[241,45,35], yellow:[246,235,36], pink:[253,0,125], mint:[36,252,186] };
const smooth = (a,b,x) => { const t = Math.min(1,Math.max(0,(x-a)/(b-a))); return t*t*(3-2*t); };

// Collage: a photograph cut out of the dark. Lit edges stay as greyscale
// photocopy, everything in shadow becomes a flat ink inside a stepped block,
// and a few cells are re-screened as a halftone of the same photograph.
// steps[row] is the first block column in that row (a staircase); mirror
// flips the staircase to climb the other way. extra adds more staircases in
// other inks (the first that covers a cell wins). A halftone cell is 'col,row'
// in the dots ink, or ['col,row', ink].
async function collage({ src, crop, size:[W, H], cell, steps, mirror = false, block, extra = [], dots, halftone, solid = [], out, small }) {
  const photo = await sharp(src).rotate().extract(crop).resize(W, H).greyscale().normalise().raw().toBuffer();
  const screens = new Map(halftone.map(h => typeof h === 'string' ? [h, dots] : h)), solids = new Map(solid);
  const stairs = [{ steps, mirror, block }, ...extra];
  const art = Buffer.alloc(W*H*3), cols = W/cell, pitch = Math.round(cell/10), dot = pitch*.53;
  for (let y=0; y<H; y++) for (let x=0; x<W; x++) {
    const i = y*W+x, row = Math.floor(y/cell), col = Math.floor(x/cell), key = `${col},${row}`;
    const tone = photo[i];
    if (solids.has(key)) { art.set(ink[solids.get(key)], i*3); continue; }
    if (screens.has(key)) {
      // Dot area follows the photograph's tone, with a floor so cells over
      // shadow still read as a screen.
      const u = x%pitch - pitch/2, v = y%pitch - pitch/2;
      art.set(Math.hypot(u,v) < 1 + dot*Math.sqrt(.22 + .78*tone/255) ? ink[screens.get(key)] : ink.bg, i*3);
      continue;
    }
    const stair = stairs.find(s => (s.mirror ? cols-1-col : col) >= s.steps[row]);
    const ground = stair ? ink[stair.block] : ink.bg;
    const lit = smooth(28, 78, tone), grey = Math.min(255, tone*1.08);
    art.set(ground.map((c,k) => Math.round(c*(1-lit) + Math.min(255,grey*[1,.985,.95][k])*lit)), i*3);
  }
  const image = sharp(art, { raw:{ width:W, height:H, channels:3 } });
  await image.clone().webp({ quality:86 }).toFile(out);
  for (const width of small ?? []) await image.clone().resize(width).webp({ quality:86 }).toFile(out.replace('.webp', `-${width}.webp`));
}

// The band over the crowd, full width across About: a 2:1 slice of the
// shot from the back of the room, 16 × 8 cells. The silhouetted crowd turns to
// flat ink, cobalt stepping up from the left and pink from the right, while
// the lit stage stays photocopy; the screened cells keep clear of faces.
await collage({
  src:'raw/Gallery/DSC_8018 (1).jpg', crop:{ left:0, top:84, width:3366, height:1683 },
  size:[2400, 1200], cell:150, small:[1200, 1800],
  steps:[14,14,13,14,13,8,7,6], mirror:true, block:'cobalt',
  extra:[{ steps:[15,14,14,13,12,10,9,10], block:'pink' }],
  dots:'red', halftone:['0,2','0,3','1,3', ['0,0','yellow'], ['1,0','yellow'], ['12,7','mint'], ['13,7','mint'], ['14,4','cobalt'], ['15,5','cobalt'], ['9,1','pink']],
  solid:[['7,0','red'], ['15,7','yellow'], ['15,3','mint']], out:'public/about.webp',
});

// The line-up: one 4:5 portrait each, every member with their own ink.
const portraits = {
  brd_srini:   { crop:{ left:1690, top:0, width:3219, height:4024 }, block:'pink',   dots:'yellow', steps:[8,8,6,6,5,5,4,3,3,2], halftone:['0,5','1,5','0,6','7,0'] },
  brd_dilip:   { crop:{ left:0, top:300, width:4024, height:5030 },  block:'cobalt', dots:'red',    steps:[8,7,7,5,5,4,4,3,2,2], halftone:['7,4','6,4','7,5','0,9'], mirror:true },
  brd_vidyuth: { crop:{ left:0, top:250, width:3955, height:4944 }, block:'red',    dots:'cobalt', steps:[8,8,7,7,5,4,4,2,2,1], halftone:['0,3','0,4','1,4','7,9'] },
  brd_vijay:   { crop:{ left:0, top:600, width:4024, height:5030 },  block:'mint',   dots:'pink',   steps:[8,8,8,6,5,5,3,3,2,2], halftone:['7,2','7,3','6,3','1,9'], mirror:true },
};
for (const { photo } of members) {
  await collage({ src:`raw/Members/${photo}.jpg`, size:[800, 1000], cell:100, ...portraits[photo], out:`public/member-${photo.slice(4)}.webp` });
}

// Mosh Pit's thumbnail is a pillarboxed 4:3 frame; keep the band, lose the bars.
await sharp('raw/mosh-frame.jpg').extract({ left:160, top:90, width:960, height:540 })
  .jpeg({ quality:84, mozjpeg:true }).toFile('public/mosh-live.jpg');

for (const file of await readdir('raw/Gallery')) {
  if (!/\.jpe?g$/i.test(file)) continue;
  const photo = sharp(`raw/Gallery/${file}`).rotate();
  for (const size of [800,1920]) {
    await photo.clone().resize({width:size,withoutEnlargement:true}).webp({quality:84})
      .toFile(`public/${file}-${size}.webp`);
  }
}

// Press kit: print-ready photos, the logo, a plain-text bio, and one zip of everything.
const press = 'public/press';
await rm(press, { recursive:true, force:true });
await mkdir(press, { recursive:true });
const slug = s => s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
for (const [n, { file }] of pressPhotos.entries()) {
  await sharp(`raw/Gallery/${file}.jpg`).rotate().resize({ width:3000, withoutEnlargement:true })
    .jpeg({ quality:88, mozjpeg:true }).toFile(`${press}/tba-photo-${n+1}.jpg`);
}
for (const { name: person, photo } of members) {
  const original = sharp(`raw/Members/${photo}.jpg`).rotate();
  await original.clone().resize({ width:3000, height:3000, fit:'inside', withoutEnlargement:true })
    .jpeg({ quality:88, mozjpeg:true }).toFile(`${press}/tba-member-${slug(person)}.jpg`);
  await original.clone().resize(240, 300, { position:'attention' }).webp({ quality:80 }).toFile(`public/member-${photo.slice(4)}-thumb.webp`);
}
await sharp('public/Broadway_Logo.png').toFile(`${press}/tba-logo.png`);
await writeFile(`${press}/tba-bio.txt`, [
  name.toUpperCase(), 'Post-punk from Chennai, India', '',
  'SHORT BIO', shortBio, '',
  'LONG BIO', ...bio.flatMap(p => [p, '']),
  'RELEASES', `${album.title} (${album.kind}, ${album.year})`, '',
  'NOW', status, '',
  'MEMBERS', ...members.map(m => `${m.name}: ${m.role}`), '',
  'FOR FANS OF', influences.join(', '), '',
  'BOOKING AND PRESS', contact.email, contact.phone, `DM us on Instagram: ${profiles.Instagram}`, '',
  'LINKS', ...Object.entries(profiles).map(([k,v]) => `${k}: ${v}`), '',
].join('\n'));
execFileSync('zip', ['-qj', 'the-broadway-addicts-press-kit.zip', ...(await readdir(press))], { cwd: press });
