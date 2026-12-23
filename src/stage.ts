import { asset } from './url';
// The landing stage: the front and overhead depth scans of the band as square
// points, breathing with slow noise and morphing point-for-point into each
// other while the cloud swings round in 3D. Frames are never cleared: each one
// is drawn over a slightly zoomed, faded copy of the last, so movement leaves
// trails. Scrolling through the pinned section
// spins the cloud, lengthens the echoes and closes the stepped mosaic.
const hero = document.querySelector<HTMLElement>('.hero')!;
const stage = hero.querySelector<HTMLElement>('.stage')!;
const canvas = stage.querySelector('canvas')!;
const cells = [...hero.querySelectorAll<HTMLElement>('.mosaic i')];
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const gl = canvas.getContext('webgl2', { alpha:false, antialias:false, depth:false });
const paper = [.047, .047, .059]; // --bg
let progress = 0, scroll = 0, pointerX = 0, pointerY = 0, x = 0, y = 0;
let visible = true, frame = 0, clock = 0, last = 0;

const cloudVertex = `#version 300 es
layout(location=0) in vec3 front;
layout(location=1) in uint frontInk;
layout(location=2) in vec3 above;
layout(location=3) in uint aboveInk;
uniform float yaw, pitch, blend, lens, distance, unit, spacing, scream, time;
uniform vec2 aspect;
// Where each scan's camera stood (xyz) and its median distance to the scene (w).
uniform vec4 frontEye, aboveEye;
out vec3 tint;
vec3 ink(uint c) { return vec3(float(c >> 11), float((c >> 5) & 63u), float(c & 31u)) / vec3(31., 63., 31.); }
float hash(vec3 p) {
  uvec3 q = uvec3(ivec3(floor(p)) + 32768);
  uint h = q.x * 73856093u ^ q.y * 19349663u ^ q.z * 83492791u;
  h = (h ^ (h >> 13u)) * 1274126177u;
  return float(h & 65535u) / 65535.;
}
float noise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x), mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x), mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  // The morph sweeps across the stage instead of every point leaving at once.
  float seed = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);
  float wave = front.x * .25 + front.y * .15 + seed * .3;
  float t = smoothstep(0., 1., clamp(blend * 1.7 - .35 - wave, 0., 1.));
  vec3 p = mix(front, above, t);
  vec4 eye = mix(frontEye, aboveEye, t);
  // Breathing: three octaves of slow noise push each point along its line of
  // sight, so the scene swells and settles like a depth estimate that won't sit still.
  vec3 q = p * 2.2 + vec3(0., 0., time * .00009);
  float n = noise(q) * .55 + noise(q * 2.1 + 7.3) * .3 + noise(q * 4.3 + 1.9) * .15 - .5;
  vec3 ray = p - eye.xyz;
  p = eye.xyz + ray * (1. + n * (.16 + scream * .25));
  p *= 2.;
  float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  p = vec3(cy*p.x + sy*p.z, p.y, -sy*p.x + cy*p.z);
  p = vec3(p.x, cp*p.y - sp*p.z, sp*p.y + cp*p.z);
  float w = distance - p.z;
  gl_Position = vec4(p.x * lens / aspect.x, p.y * lens / aspect.y, w * .1, w);
  vec3 c = mix(ink(frontInk), ink(aboveInk), t);
  float light = dot(c, vec3(.2126, .7152, .0722));
  tint = clamp(mix(vec3(light), c, 1. + scream * .8) * (1.08 + scream * .2), 0., 1.);
  // Square points as big as the pixel they came from: one raster pixel grows
  // with distance from its camera, so far walls stay as solid as near faces.
  gl_PointSize = clamp(unit * lens / w * length(ray) / eye.w * spacing * 1.35, 1., 48.);
}`;
const cloudFragment = `#version 300 es
precision mediump float;
in vec3 tint;
out vec4 color;
void main() { color = vec4(tint, 1.); }`;
const quad = `#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`;
const echo = `#version 300 es
precision highp float;
uniform sampler2D last;
uniform vec3 paper;
uniform float zoom, keep;
in vec2 uv;
out vec4 color;
void main() {
  vec3 previous = texture(last, (uv - .5) / zoom + .5).rgb;
  color = vec4(mix(paper, previous, keep), 1.);
}`;
const copy = `#version 300 es
precision highp float;
uniform sampler2D last;
in vec2 uv;
out vec4 color;
void main() { color = texture(last, uv); }`;

function program(g: WebGL2RenderingContext, vertex: string, fragment: string) {
  const p = g.createProgram()!;
  for (const [type, source] of [[g.VERTEX_SHADER, vertex], [g.FRAGMENT_SHADER, fragment]] as const) {
    const shader = g.createShader(type)!;
    g.shaderSource(shader, source);
    g.compileShader(shader);
    g.attachShader(p, shader);
  }
  g.linkProgram(p);
  if (!g.getProgramParameter(p, g.LINK_STATUS)) throw Error(g.getProgramInfoLog(p) ?? 'link failed');
  const uniforms = new Proxy({} as Record<string, WebGLUniformLocation | null>, { get: (cache, name: string) => cache[name] ??= g.getUniformLocation(p, name) });
  return { use: () => { g.useProgram(p); return uniforms; } };
}

async function renderer(g: WebGL2RenderingContext) {
  const response = await fetch(asset('stage.bin'));
  if (!response.ok) return;
  const head = await response.arrayBuffer();
  const eyes = new Float32Array(head, 0, 8);
  let points = head.slice(32), count = points.byteLength / 16, spacing = 2;
  const cloud = program(g, cloudVertex, cloudFragment), fade = program(g, quad, echo), show = program(g, quad, copy);
  const vao = g.createVertexArray();
  function upload(data: ArrayBuffer) {
    g.bindVertexArray(vao);
    g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer());
    g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    for (const slot of [0, 1]) {
      g.enableVertexAttribArray(slot*2);
      g.vertexAttribPointer(slot*2, 3, g.SHORT, true, 16, slot*8);
      g.enableVertexAttribArray(slot*2 + 1);
      g.vertexAttribIPointer(slot*2 + 1, 1, g.UNSIGNED_SHORT, 16, slot*8 + 6);
    }
    g.bindVertexArray(null);
  }
  upload(points);
  // stage.bin is every second pixel. Larger screens then fetch the other three
  // quarters and draw every pixel at half the size.
  const save = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
  if (stage.clientWidth >= 700 && !save) fetch(asset('stage-fine.bin')).then(r => r.ok ? r.arrayBuffer() : null).then(rest => {
    if (!rest || g.isContextLost()) return;
    const all = new Uint8Array(points.byteLength + rest.byteLength);
    all.set(new Uint8Array(points)); all.set(new Uint8Array(rest), points.byteLength);
    points = all.buffer; count = points.byteLength / 16; spacing = 1;
    upload(points);
  }).catch(() => {});
  const empty = g.createVertexArray();

  // Two colour targets that take turns being "last frame" and "this frame".
  let targets: { texture: WebGLTexture, buffer: WebGLFramebuffer }[] = [], size = '', width = 0, height = 0;
  function resize() {
    const dpr = Math.min(devicePixelRatio, 1.5);
    width = Math.round(stage.clientWidth * dpr);
    height = Math.round(stage.clientHeight * dpr);
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    canvas.width = width;
    canvas.height = height;
    for (const { texture, buffer } of targets) { g.deleteTexture(texture); g.deleteFramebuffer(buffer); }
    targets = [0, 1].map(() => {
      const texture = g.createTexture()!;
      g.bindTexture(g.TEXTURE_2D, texture);
      g.texStorage2D(g.TEXTURE_2D, 1, g.RGBA8, width, height);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE);
      g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
      const buffer = g.createFramebuffer()!;
      g.bindFramebuffer(g.FRAMEBUFFER, buffer);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, g.TEXTURE_2D, texture, 0);
      g.clearColor(paper[0], paper[1], paper[2], 1);
      g.clear(g.COLOR_BUFFER_BIT);
      return { texture, buffer };
    });
  }

  return (time: number, step: number) => {
    if (g.isContextLost()) return;
    resize();
    const [previous, next] = targets;
    targets.reverse();
    g.viewport(0, 0, width, height);
    g.bindFramebuffer(g.FRAMEBUFFER, next.buffer);
    g.bindVertexArray(empty);
    g.bindTexture(g.TEXTURE_2D, previous.texture);
    const scream = smooth(.05, .6, scroll);
    let u = fade.use();
    g.uniform3fv(u.paper, paper);
    // Echo strength is per 60 Hz frame; scale by the real frame time so trails
    // are the same length on every display. step 0 means a still frame.
    const frames = step / 16.67;
    g.uniform1f(u.zoom, (1.002 + scream * .012) ** frames);
    g.uniform1f(u.keep, step ? (.86 + scream * .1) ** frames : 0);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);

    // Wide screens crop the sides a little to fill; tall ones keep most of the
    // band in frame. The camera dollies in as the pin is scrolled.
    const ratio = width / height, lens = 4.2, distance = lens - scroll * 1.1;
    const across = Math.min(.85, Math.max(.38, ratio * .9));
    u = cloud.use();
    g.uniform2f(u.aspect, across, across / ratio);
    g.uniform1f(u.lens, lens);
    g.uniform1f(u.distance, distance);
    // One raster pixel at the scene's median distance, in screen pixels.
    g.uniform1f(u.unit, width / (378 * across));
    g.uniform1f(u.spacing, spacing);
    g.uniform4fv(u.frontEye, eyes.subarray(0, 4));
    g.uniform4fv(u.aboveEye, eyes.subarray(4, 8));
    g.uniform1f(u.time, time);
    g.uniform1f(u.yaw, .55 * Math.sin(time * .00021) + scroll * Math.PI * 1.1 + x * .25);
    g.uniform1f(u.pitch, .1 * Math.sin(time * .00013) + y * .12);
    // A 9 s cycle: hold each scan for about 3 s, then sweep across in about 1 s.
    g.uniform1f(u.blend, smooth(.32, .68, .5 - .5 * Math.cos(time * Math.PI * 2 / 9000)));
    g.uniform1f(u.scream, scream);
    g.bindVertexArray(vao);
    g.drawArrays(g.POINTS, 0, count);

    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.bindVertexArray(empty);
    g.bindTexture(g.TEXTURE_2D, next.texture);
    g.uniform1i(show.use().last, 0);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    canvas.hidden = false;
  };
}
function smooth(a: number, b: number, v: number) {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

let draw: Awaited<ReturnType<typeof renderer>>;
function tick(now: number) {
  frame = 0;
  const step = Math.min(now - (last || now), 50);
  clock += step;
  last = now;
  scroll += (progress - scroll) * .12;
  x += (pointerX - x) * .06;
  y += (pointerY - y) * .06;
  draw?.(clock, step || 16.67);
  if (visible && !reduced.matches) frame = requestAnimationFrame(tick);
}
function start() {
  if (reduced.matches) { last = 0; draw?.(0, 0); return; }
  if (!frame && visible) { last = 0; frame = requestAnimationFrame(tick); }
}
if (gl) renderer(gl).then(result => { draw = result; start(); }).catch(() => canvas.hidden = true);
canvas.addEventListener('webglcontextlost', event => { event.preventDefault(); canvas.hidden = true; });
canvas.addEventListener('webglcontextrestored', () => { if (gl) renderer(gl).then(result => { draw = result; start(); }); });
new IntersectionObserver(([entry]) => {
  visible = entry.isIntersecting;
  if (visible) start();
}).observe(hero.querySelector('.pin')!);

stage.addEventListener('pointermove', event => {
  if (event.pointerType !== 'mouse') return;
  const box = stage.getBoundingClientRect();
  pointerX = (event.clientX - box.left) / box.width * 2 - 1;
  pointerY = (event.clientY - box.top) / box.height * 2 - 1;
});
stage.addEventListener('pointerleave', () => pointerX = pointerY = 0);

// Stepped mosaic: half the cells close in a staircase from the bottom left,
// a few flashing an ink first; the rest stay open, so the stage leaves as a
// broken mosaic rather than a black wall. Thresholds follow the live grid.
function layout() {
  const columns = getComputedStyle(hero.querySelector('.mosaic')!).gridTemplateColumns.split(' ').length;
  const rows = Math.ceil(cells.length / columns);
  cells.map((_, i) => {
    const col = i % columns, row = Math.floor(i / columns);
    const hash = Math.abs(Math.sin(i * 91.7 + 3.1) * 437.5) % 1;
    const stair = Math.floor((col / columns * .55 + (rows - 1 - row) / rows * .45) * 7) / 7;
    return { i, rank: stair * .8 + hash * .2 };
  }).sort((a, b) => a.rank - b.rank).forEach(({ i }, n) => {
    const share = n / (cells.length / 2);
    cells[i].style.setProperty('--t', (share < 1 ? .45 + .5 * share : 1.05).toFixed(3));
  });
}
function measure() {
  const pinned = hero.offsetHeight - innerHeight;
  progress = reduced.matches || pinned <= 0 ? 0 : Math.min(1, Math.max(0, -hero.getBoundingClientRect().top / pinned));
  hero.style.setProperty('--p', progress.toFixed(4));
}
addEventListener('scroll', measure, { passive:true });
addEventListener('resize', () => { layout(); measure(); if (reduced.matches) start(); });
reduced.addEventListener('change', () => { measure(); start(); });
layout();
measure();
