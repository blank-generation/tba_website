import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';

// Depthose exports one point per camera pixel, in raster order, so point i of
// the front scan and point i of the overhead scan sit at the same place in
// their photographs. That lets the stage morph point-for-point between views.
//
// Every pixel of the 756 x 503 raster becomes a point of 16 bytes:
//   front x,y,z (int16, unit = 1/16384) + front colour (rgb565),
//   above x,y,z (int16)                 + above colour (rgb565).
// public/stage.bin holds a 32-byte header, then every second pixel (a quarter
// of the points, enough for phones); public/stage-fine.bin holds the rest,
// which larger screens load afterwards.
// Header, 8 float32: for each scan, where its camera was (x, y, z) and the
// median distance from that camera to the scene, in the same units as the
// points. Points far from their camera are drawn bigger, so the cloud stays
// solid like the photograph it came from.
// Each scan is centred on its median and scaled so its x spread is about +-1.
const width = 756, height = 503;
// [source, saturation gain, white balance]. Set balance to grey-world correct
// a scan shot under one strongly coloured light.
const scans = [
  ['highres_punksandai2', 1.12, false],
  ['purp_highest_res', 1.1, false],
];
const coarse = [], fine = [];
for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) (x % 2 || y % 2 ? fine : coarse).push(y*width + x);
const order = [...coarse, ...fine];
const header = new Float32Array(8);
const out = Buffer.alloc(order.length*16);
for (const [slot, [file, gain, balance]] of scans.entries()) {
  const ply = await readFile(`raw/scans/${file}.ply`);
  const data = ply.subarray(ply.indexOf('end_header\n') + 11);
  if (data.length !== width*height*15) throw Error(`Unexpected PLY layout: ${file}`);
  const at = (i, k) => data.readFloatLE(i*15 + k*4);
  const quantile = (k, q) => {
    const values = Float32Array.from({ length: width*height }, (_, i) => at(i, k)).sort();
    return values[Math.floor(q*(values.length-1))];
  };
  const centre = [0,1,2].map(k => quantile(k, .5));
  const scale = 2 / (quantile(0, .99) - quantile(0, .01));
  // The camera sat at the PLY's origin.
  const camera = centre.map(c => -c * scale);
  const reach = Float32Array.from({ length: Math.ceil(width*height/5) }, (_, n) =>
    Math.hypot(...[0,1,2].map(k => (at(n*5, k) - centre[k])*scale - camera[k]))).sort();
  header.set([...camera, reach[reach.length >> 1]], slot*4);

  const mean = [0,1,2].map(k => { let sum = 0; for (let i = 0; i < width*height; i++) sum += data[i*15+12+k]; return sum/(width*height); });
  const grey = (mean[0]+mean[1]+mean[2])/3;
  const white = balance ? mean.map((m, k) => grey/m * [1.04, .95, 1.02][k]) : [1, 1, 1];
  const tone = (...rgb) => {
    const [r, g, b] = rgb.map((v, k) => v*white[k]);
    const lum = .3*r + .55*g + .15*b;
    return [r,g,b].map(v => 255 * Math.min(1, Math.max(0, (lum + (v-lum)*gain - 5)/218)) ** .74);
  };
  // The front view doubles as the stage's still poster (no-JS and reduced motion).
  if (slot === 0) {
    const poster = Buffer.alloc(width*height*3);
    for (let i = 0; i < width*height; i++) poster.set(tone(...data.subarray(i*15+12, i*15+15)), i*3);
    await sharp(poster, { raw:{ width, height, channels:3 } }).webp({ quality:88 }).toFile('public/front.webp');
  }

  order.forEach((i, n) => {
    const o = n*16 + slot*8;
    for (let k = 0; k < 3; k++) {
      const v = (at(i, k) - centre[k]) * scale;
      out.writeInt16LE(Math.round(Math.max(-1.99, Math.min(1.99, v)) * 16384), o + k*2);
    }
    const [r, g, b] = tone(...data.subarray(i*15+12, i*15+15));
    out.writeUInt16LE((r >> 3) << 11 | (g >> 2) << 5 | (b >> 3), o + 6);
  });
}
await writeFile('public/stage.bin', Buffer.concat([Buffer.from(header.buffer), out.subarray(0, coarse.length*16)]));
await writeFile('public/stage-fine.bin', out.subarray(coarse.length*16));
console.log('header', [...header].map(v => v.toFixed(3)).join(' '));
