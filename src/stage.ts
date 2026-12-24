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
uniform float yaw, pitch, blend, distance, pixel, spacing, biggest, scream, time;
uniform vec2 scale;
// Where each scan's camera stood (xyz) and the tangent of half its view (w).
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
float fbm(vec3 q) { return noise(q) * .6 + noise(q * 2.3 + 5.1) * .4 - .5; }
void main() {
  // The morph sweeps across the stage instead of every point leaving at once.
  float seed = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);
  float wave = front.x * .25 + front.y * .15 + seed * .3;
  float t = smoothstep(0., 1., clamp(blend * 1.7 - .35 - wave, 0., 1.));
  // Stored at half scale (int16 / 16384, read back / 32767): double to scene units.
  vec3 p = mix(front, above, t) * 2.;
  vec4 eye = mix(frontEye, aboveEye, t);
  // Breathing: three octaves of slow noise push each point along its line of
  // sight, so the scene swells and settles like a depth estimate that won't sit still.
  vec3 q = p * 1.1 + vec3(0., 0., time * .00009);
  float n = noise(q) * .55 + noise(q * 2.1 + 7.3) * .3 + noise(q * 4.3 + 1.9) * .15 - .5;
  vec3 ray = p - eye.xyz;
  p = eye.xyz + ray * (1. + n * (.07 + scream * .2));
  // Drift: a flowing 3D noise field nudges every point sideways, up and down
  // and in depth, scaled by its distance so near and far ripple alike on screen.
  vec3 r = p * 1.7 + time * vec3(.00011, -.00007, .00013);
  vec3 drift = vec3(fbm(r + vec3(13.7, 0., 0.)), fbm(r + vec3(0., 29.3, 0.)), fbm(r + vec3(0., 0., 41.9)));
  p += drift * length(ray) * (.1 + scream * .2);
  // Jitter each point within its pixel so the raster grid never shows.
  float cell = length(ray) * eye.w * (2. / 756.) * spacing;
  float spin = fract(seed * 7.13);
  p.xy += (vec2(seed, spin) - .5) * cell * .9;
  float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  p = vec3(cy*p.x + sy*p.z, p.y, -sy*p.x + cy*p.z);
  p = vec3(p.x, cp*p.y - sp*p.z, sp*p.y + cp*p.z);
  // The camera stands where the photograph was taken, looking down -z.
  float w = distance - p.z;
  if (w < .02) { gl_Position = vec4(2., 2., 2., 1.); gl_PointSize = 0.; return; }
  // A real depth, so the nearest point wins instead of whichever was drawn last.
  float depth = clamp((w - .02) / 12., 0., 1.) * 2. - 1.;
  gl_Position = vec4(p.x * scale.x, p.y * scale.y, depth * w, w);
  vec3 c = mix(ink(frontInk), ink(aboveInk), t);
  float light = dot(c, vec3(.2126, .7152, .0722));
  // Lift the darks so black clothes and hair keep their detail.
  tint = pow(clamp(mix(vec3(light), c, 1. + scream * .8) * (1.08 + scream * .2), 0., 1.), vec3(.78));
  // Square points as big as the pixel they came from: at rest the cloud is
  // the photograph, and it only breaks up into squares as it turns.
  gl_PointSize = clamp(pixel * length(ray) / w * spacing * 1.05, 1., biggest);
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

// Fetch with progress for the loader. Without a length (or a body stream)
// the bar just keeps stepping instead of counting.
async function download(url: string, progress: (share: number) => void) {
  const response = await fetch(url, { priority: 'high' } as RequestInit);
  if (!response.ok) throw Error(`${url}: ${response.status}`);
  const total = Number(response.headers.get('content-length'));
  if (!total || !response.body) return response.arrayBuffer();
  const reader = response.body.getReader(), parts: Uint8Array[] = [];
  let received = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value);
    received += value.length;
    progress(Math.min(1, received / total));
  }
  const all = new Uint8Array(received);
  let at = 0;
  for (const part of parts) { all.set(part, at); at += part.length; }
  return all.buffer;
}
const counter = stage.querySelector('.loader output')!;
function loaded(share: number) {
  stage.classList.add('counted');
  stage.style.setProperty('--l', String(share));
  counter.textContent = `${Math.round(share * 100)}%`;
}

async function renderer(g: WebGL2RenderingContext) {
  const head = await download(asset('stage.bin'), loaded);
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
  if (stage.clientWidth >= 700 && !save) fetch(asset('stage-fine.bin'), { priority: 'low' } as RequestInit).then(r => r.ok ? r.arrayBuffer() : null).then(rest => {
    if (!rest || g.isContextLost()) return;
    const all = new Uint8Array(points.byteLength + rest.byteLength);
    all.set(new Uint8Array(points)); all.set(new Uint8Array(rest), points.byteLength);
    points = all.buffer; count = points.byteLength / 16; spacing = 1;
    upload(points);
  }).catch(() => {});
  const empty = g.createVertexArray();

  // Two colour targets that take turns being "last frame" and "this frame".
  // They share one depth buffer, which is cleared every frame while the colour never is.
  let targets: { texture: WebGLTexture, buffer: WebGLFramebuffer }[] = [], depth: WebGLRenderbuffer | null = null, size = '', width = 0, height = 0;
  function resize() {
    const dpr = Math.min(devicePixelRatio, 1.5);
    width = Math.round(stage.clientWidth * dpr);
    height = Math.round(stage.clientHeight * dpr);
    if (size === `${width}x${height}`) return;
    size = `${width}x${height}`;
    canvas.width = width;
    canvas.height = height;
    for (const { texture, buffer } of targets) { g.deleteTexture(texture); g.deleteFramebuffer(buffer); }
    g.deleteRenderbuffer(depth);
    depth = g.createRenderbuffer();
    g.bindRenderbuffer(g.RENDERBUFFER, depth);
    g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT16, width, height);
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
      g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, depth);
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
    // Full feedback: the last frame is kept as it is and never fades, so the
    // background never clears and every frame paints over the ones before.
    // The old frames always drift outward a little, so every point leaves a
    // zooming trail; scrolling into the pin speeds it up for the dive. The
    // zoom is per 60 Hz frame, scaled by the real frame time. step 0 means a
    // still frame, which starts from a clear background.
    const frames = step / 16.67;
    g.uniform1f(u.zoom, (1.003 + scream * .008) ** frames);
    g.uniform1f(u.keep, step ? 1 : 0);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);

    // Look from the camera that took the photograph, with its field of view,
    // pulled back a little so the scan's edges show and the trails smear
    // them outward. Between scans the camera eases from one to
    // the other. Scrolling the pin dollies it into the room.
    const blend = smooth(.3, .7, .5 - .5 * Math.cos(time * Math.PI * 2 / 18000));
    const mix = (a: number, b: number) => a + (b - a) * blend;
    const ratio = width / height, tanX = mix(eyes[3], eyes[7]), tanY = tanX * 503 / 756;
    let sx = .92 / tanX, sy = sx * ratio;
    if (sy < .92 / tanY) { sy = .92 / tanY; sx = sy / ratio; }
    // On a tall screen covering crops away most of the band, so pull back
    // further there and let the trails fill above and below.
    if (ratio < 1) { sx *= ratio ** 1.1; sy *= ratio ** 1.1; }
    u = cloud.use();
    g.uniform2f(u.scale, sx, sy);
    g.uniform1f(u.distance, mix(eyes[2], eyes[6]) * (1 - scroll * .5));
    // One raster pixel, in screen pixels, at the distance it was captured from.
    g.uniform1f(u.pixel, width * sx * tanX / 756);
    g.uniform1f(u.spacing, spacing);
    // No point bigger than about 12 CSS px, however close it comes.
    g.uniform1f(u.biggest, 12 * width / stage.clientWidth);
    g.uniform4fv(u.frontEye, eyes.subarray(0, 4));
    g.uniform4fv(u.aboveEye, eyes.subarray(4, 8));
    g.uniform1f(u.time, time);
    // A slow sway of about 12 degrees: enough to show the depth, small enough
    // that the gaps it opens behind the players stay thin.
    g.uniform1f(u.yaw, .2 * Math.sin(time * .00021) + scroll * Math.PI * 1.1 + x * .12);
    g.uniform1f(u.pitch, .05 * Math.sin(time * .00013) + y * .06);
    // An 18 s cycle: hold each scan for about 6.5 s, then sweep across in about 2.5 s.
    g.uniform1f(u.blend, blend);
    g.uniform1f(u.scream, scream);
    g.bindVertexArray(vao);
    g.clear(g.DEPTH_BUFFER_BIT);
    g.enable(g.DEPTH_TEST);
    g.drawArrays(g.POINTS, 0, count);
    g.disable(g.DEPTH_TEST);

    g.bindFramebuffer(g.FRAMEBUFFER, null);
    g.bindVertexArray(empty);
    g.bindTexture(g.TEXTURE_2D, next.texture);
    g.uniform1i(show.use().last, 0);
    g.drawArrays(g.TRIANGLE_STRIP, 0, 4);
    canvas.hidden = false;
    if (stage.classList.contains('loading')) {
      stage.classList.remove('loading');
      dispatchEvent(new Event('stage-ready'));
    }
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
  // The clock only runs once there is something to draw, so a slow download
  // still opens on the front view rather than partway through the cycle.
  if (draw) clock += step;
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
// Without WebGL2, or if the scan fails to load, the poster stays as it is.
const fail = () => { canvas.hidden = true; stage.classList.remove('loading'); dispatchEvent(new Event('stage-ready')); };
if (gl) {
  stage.classList.add('loading');
  renderer(gl).then(result => { draw = result; start(); }).catch(fail);
}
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
