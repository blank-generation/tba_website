import sharp from 'sharp';
import { readFile, writeFile } from 'node:fs/promises';

// Depthose exports one point per camera pixel, in raster order, so point i of
// the front scan and point i of the overhead scan sit at the same place in
// their photographs. That lets the stage morph point-for-point between views.
//
// public/stage.bin: for every second pixel of a 756 x 503 raster, 16 bytes:
//   front x,y,z (int16, unit = 1/16384) + front colour (rgb565),
//   above x,y,z (int16)                 + above colour (rgb565).
// Each scan is centred on its median and scaled so its x spread is about +-1.
const width = 756, height = 503, stride = 2;
const cols = Math.ceil(width/stride), rows = Math.ceil(height/stride);
// [name, source, saturation gain, white balance]. The front scan was shot under
// yellow-green light, so it is grey-world balanced and nudged slightly warm.
const scans = [
  ['front', 'punksandai_high_res', 1.4, true],
  ['side', 'purp_highest_res', 1.42, false],
];
const out = Buffer.alloc(cols*rows*16);
for (const [slot, [name, file, gain, balance]] of scans.entries()) {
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
  const poster = Buffer.alloc(width*height*3);
  const mean = [0,1,2].map(k => { let sum = 0; for (let i = 0; i < width*height; i++) sum += data[i*15+12+k]; return sum/(width*height); });
  const grey = (mean[0]+mean[1]+mean[2])/3;
  const white = balance ? mean.map((m, k) => grey/m * [1.04, .95, 1.02][k]) : [1, 1, 1];
  const tone = (...rgb) => {
    const [r, g, b] = rgb.map((v, k) => v*white[k]);
    const lum = .3*r + .55*g + .15*b;
    return [r,g,b].map(v => 255 * Math.min(1, Math.max(0, (lum + (v-lum)*gain - 5)/218)) ** .74);
  };
  for (let i = 0; i < width*height; i++) poster.set(tone(...data.subarray(i*15+12, i*15+15)), i*3);
  // The front view doubles as the stage's still poster (no-JS and reduced motion).
  if (name === 'front') await sharp(poster, { raw:{ width, height, channels:3 } }).webp({ quality:88 }).toFile('public/front.webp');

  let n = 0;
  for (let y = 0; y < height; y += stride) for (let x = 0; x < width; x += stride, n++) {
    const i = y*width + x, o = n*16 + slot*8;
    for (let k = 0; k < 3; k++) {
      const v = (at(i, k) - centre[k]) * scale;
      out.writeInt16LE(Math.round(Math.max(-1.99, Math.min(1.99, v)) * 16384), o + k*2);
    }
    const [r, g, b] = tone(...data.subarray(i*15+12, i*15+15));
    out.writeUInt16LE((r >> 3) << 11 | (g >> 2) << 5 | (b >> 3), o + 6);
  }
}
await writeFile('public/stage.bin', out);
