var e=`/`.replace(/\/?$/,`/`),t=t=>e+t.replace(/^\//,``),n=document.querySelector(`.hero`),r=n.querySelector(`.stage`),i=r.querySelector(`canvas`),a=[...n.querySelectorAll(`.mosaic i`)],o=matchMedia(`(prefers-reduced-motion: reduce)`),s=i.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1}),c=[.047,.047,.059],l=0,u=0,d=0,f=0,p=0,m=0,h=!0,g=0,_=0,v=0,y=`#version 300 es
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
}`,b=`#version 300 es
precision mediump float;
in vec3 tint;
out vec4 color;
void main() { color = vec4(tint, 1.); }`,x=`#version 300 es
out vec2 uv;
void main() {
  uv = vec2(gl_VertexID & 1, gl_VertexID >> 1);
  gl_Position = vec4(uv * 2. - 1., 0., 1.);
}`,S=`#version 300 es
precision highp float;
uniform sampler2D last;
uniform vec3 paper;
uniform float zoom, keep;
in vec2 uv;
out vec4 color;
void main() {
  vec3 previous = texture(last, (uv - .5) / zoom + .5).rgb;
  color = vec4(mix(paper, previous, keep), 1.);
}`,C=`#version 300 es
precision highp float;
uniform sampler2D last;
in vec2 uv;
out vec4 color;
void main() { color = texture(last, uv); }`;function w(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)??`link failed`);let i=new Proxy({},{get:(t,n)=>t[n]??=e.getUniformLocation(r,n)});return{use:()=>(e.useProgram(r),i)}}async function T(e,t){let n=await fetch(e,{priority:`high`});if(!n.ok)throw Error(`${e}: ${n.status}`);let r=Number(n.headers.get(`content-length`));if(!r||!n.body)return n.arrayBuffer();let i=n.body.getReader(),a=[],o=0;for(;;){let{done:e,value:n}=await i.read();if(e)break;a.push(n),o+=n.length,t(Math.min(1,o/r))}let s=new Uint8Array(o),c=0;for(let e of a)s.set(e,c),c+=e.length;return s.buffer}var E=r.querySelector(`.loader output`);function D(e){r.classList.add(`counted`),r.style.setProperty(`--l`,String(e)),E.textContent=`${Math.round(e*100)}%`}async function O(e){let n=await T(t(`stage.bin`),D),a=new Float32Array(n,0,8),o=n.slice(32),s=o.byteLength/16,l=2,d=w(e,y,b),f=w(e,x,S),h=w(e,x,C),g=e.createVertexArray();function _(t){e.bindVertexArray(g),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,t,e.STATIC_DRAW);for(let t of[0,1])e.enableVertexAttribArray(t*2),e.vertexAttribPointer(t*2,3,e.SHORT,!0,16,t*8),e.enableVertexAttribArray(t*2+1),e.vertexAttribIPointer(t*2+1,1,e.UNSIGNED_SHORT,16,t*8+6);e.bindVertexArray(null)}_(o);let v=navigator.connection?.saveData;r.clientWidth>=700&&!v&&fetch(t(`stage-fine.bin`),{priority:`low`}).then(e=>e.ok?e.arrayBuffer():null).then(t=>{if(!t||e.isContextLost())return;let n=new Uint8Array(o.byteLength+t.byteLength);n.set(new Uint8Array(o)),n.set(new Uint8Array(t),o.byteLength),o=n.buffer,s=o.byteLength/16,l=1,_(o)}).catch(()=>{});let E=e.createVertexArray(),O=[],A=null,j=``,M=0,N=0;function P(){let t=Math.min(devicePixelRatio,1.5);if(M=Math.round(r.clientWidth*t),N=Math.round(r.clientHeight*t),j!==`${M}x${N}`){j=`${M}x${N}`,i.width=M,i.height=N;for(let{texture:t,buffer:n}of O)e.deleteTexture(t),e.deleteFramebuffer(n);e.deleteRenderbuffer(A),A=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,A),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,M,N),O=[0,1].map(()=>{let t=e.createTexture();e.bindTexture(e.TEXTURE_2D,t),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,M,N),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let n=e.createFramebuffer();return e.bindFramebuffer(e.FRAMEBUFFER,n),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,A),e.clearColor(c[0],c[1],c[2],1),e.clear(e.COLOR_BUFFER_BIT),{texture:t,buffer:n}})}}return(t,n)=>{if(e.isContextLost())return;P();let[o,_]=O;O.reverse(),e.viewport(0,0,M,N),e.bindFramebuffer(e.FRAMEBUFFER,_.buffer),e.bindVertexArray(E),e.bindTexture(e.TEXTURE_2D,o.texture);let v=k(.05,.6,u),y=f.use();e.uniform3fv(y.paper,c);let b=n/16.67;e.uniform1f(y.zoom,(1.003+v*.008)**b),e.uniform1f(y.keep,+!!n),e.drawArrays(e.TRIANGLE_STRIP,0,4);let x=k(.3,.7,.5-.5*Math.cos(t*Math.PI*2/18e3)),S=(e,t)=>e+(t-e)*x,C=M/N,w=S(a[3],a[7]),T=w*503/756,D=.92/w,A=D*C;A<.92/T&&(A=.92/T,D=A/C),C<1&&(D*=C**1.1,A*=C**1.1),y=d.use(),e.uniform2f(y.scale,D,A),e.uniform1f(y.distance,S(a[2],a[6])*(1-u*.5)),e.uniform1f(y.pixel,M*D*w/756),e.uniform1f(y.spacing,l),e.uniform1f(y.biggest,12*M/r.clientWidth),e.uniform4fv(y.frontEye,a.subarray(0,4)),e.uniform4fv(y.aboveEye,a.subarray(4,8)),e.uniform1f(y.time,t),e.uniform1f(y.yaw,.2*Math.sin(t*21e-5)+u*Math.PI*1.1+p*.12),e.uniform1f(y.pitch,.05*Math.sin(t*13e-5)+m*.06),e.uniform1f(y.blend,x),e.uniform1f(y.scream,v),e.bindVertexArray(g),e.clear(e.DEPTH_BUFFER_BIT),e.enable(e.DEPTH_TEST),e.drawArrays(e.POINTS,0,s),e.disable(e.DEPTH_TEST),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindVertexArray(E),e.bindTexture(e.TEXTURE_2D,_.texture),e.uniform1i(h.use().last,0),e.drawArrays(e.TRIANGLE_STRIP,0,4),i.hidden=!1,r.classList.contains(`loading`)&&(r.classList.remove(`loading`),dispatchEvent(new Event(`stage-ready`)))}}function k(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}var A;function j(e){g=0;let t=Math.min(e-(v||e),50);A&&(_+=t),v=e,u+=(l-u)*.12,p+=(d-p)*.06,m+=(f-m)*.06,A?.(_,t||16.67),h&&!o.matches&&(g=requestAnimationFrame(j))}function M(){o.matches?(v=0,A?.(0,0)):!g&&h&&(v=0,g=requestAnimationFrame(j))}s&&(r.classList.add(`loading`),O(s).then(e=>{A=e,M()}).catch(()=>{i.hidden=!0,r.classList.remove(`loading`),dispatchEvent(new Event(`stage-ready`))})),i.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),i.hidden=!0}),i.addEventListener(`webglcontextrestored`,()=>{s&&O(s).then(e=>{A=e,M()})}),new IntersectionObserver(([e])=>{(h=e.isIntersecting)&&M()}).observe(n.querySelector(`.pin`)),r.addEventListener(`pointermove`,e=>{if(e.pointerType!==`mouse`)return;let t=r.getBoundingClientRect();d=(e.clientX-t.left)/t.width*2-1,f=(e.clientY-t.top)/t.height*2-1}),r.addEventListener(`pointerleave`,()=>d=f=0);function N(){let e=getComputedStyle(n.querySelector(`.mosaic`)).gridTemplateColumns.split(` `).length,t=Math.ceil(a.length/e);a.map((n,r)=>{let i=r%e,a=Math.floor(r/e),o=Math.abs(Math.sin(r*91.7+3.1)*437.5)%1;return{i:r,rank:Math.floor((i/e*.55+(t-1-a)/t*.45)*7)/7*.8+o*.2}}).sort((e,t)=>e.rank-t.rank).forEach(({i:e},t)=>{let n=t/(a.length/2);a[e].style.setProperty(`--t`,(n<1?.45+.5*n:1.05).toFixed(3))})}function P(){let e=n.offsetHeight-innerHeight;l=o.matches||e<=0?0:Math.min(1,Math.max(0,-n.getBoundingClientRect().top/e)),n.style.setProperty(`--p`,l.toFixed(4))}addEventListener(`scroll`,P,{passive:!0}),addEventListener(`resize`,()=>{N(),P(),o.matches&&M()}),o.addEventListener(`change`,()=>{P(),M()}),N(),P();