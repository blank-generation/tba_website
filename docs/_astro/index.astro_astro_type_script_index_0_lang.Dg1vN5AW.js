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
void main() { color = texture(last, uv); }`;function w(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)??`link failed`);let i=new Proxy({},{get:(t,n)=>t[n]??=e.getUniformLocation(r,n)});return{use:()=>(e.useProgram(r),i)}}async function T(e){let n=await fetch(t(`stage.bin`));if(!n.ok)return;let a=await n.arrayBuffer(),o=new Float32Array(a,0,8),s=a.slice(32),l=s.byteLength/16,d=2,f=w(e,y,b),h=w(e,x,S),g=w(e,x,C),_=e.createVertexArray();function v(t){e.bindVertexArray(_),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,t,e.STATIC_DRAW);for(let t of[0,1])e.enableVertexAttribArray(t*2),e.vertexAttribPointer(t*2,3,e.SHORT,!0,16,t*8),e.enableVertexAttribArray(t*2+1),e.vertexAttribIPointer(t*2+1,1,e.UNSIGNED_SHORT,16,t*8+6);e.bindVertexArray(null)}v(s);let T=navigator.connection?.saveData;r.clientWidth>=700&&!T&&fetch(t(`stage-fine.bin`)).then(e=>e.ok?e.arrayBuffer():null).then(t=>{if(!t||e.isContextLost())return;let n=new Uint8Array(s.byteLength+t.byteLength);n.set(new Uint8Array(s)),n.set(new Uint8Array(t),s.byteLength),s=n.buffer,l=s.byteLength/16,d=1,v(s)}).catch(()=>{});let D=e.createVertexArray(),O=[],k=null,A=``,j=0,M=0;function N(){let t=Math.min(devicePixelRatio,1.5);if(j=Math.round(r.clientWidth*t),M=Math.round(r.clientHeight*t),A!==`${j}x${M}`){A=`${j}x${M}`,i.width=j,i.height=M;for(let{texture:t,buffer:n}of O)e.deleteTexture(t),e.deleteFramebuffer(n);e.deleteRenderbuffer(k),k=e.createRenderbuffer(),e.bindRenderbuffer(e.RENDERBUFFER,k),e.renderbufferStorage(e.RENDERBUFFER,e.DEPTH_COMPONENT16,j,M),O=[0,1].map(()=>{let t=e.createTexture();e.bindTexture(e.TEXTURE_2D,t),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,j,M),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let n=e.createFramebuffer();return e.bindFramebuffer(e.FRAMEBUFFER,n),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0),e.framebufferRenderbuffer(e.FRAMEBUFFER,e.DEPTH_ATTACHMENT,e.RENDERBUFFER,k),e.clearColor(c[0],c[1],c[2],1),e.clear(e.COLOR_BUFFER_BIT),{texture:t,buffer:n}})}}return(t,n)=>{if(e.isContextLost())return;N();let[a,s]=O;O.reverse(),e.viewport(0,0,j,M),e.bindFramebuffer(e.FRAMEBUFFER,s.buffer),e.bindVertexArray(D),e.bindTexture(e.TEXTURE_2D,a.texture);let v=E(.05,.6,u),y=h.use();e.uniform3fv(y.paper,c);let b=n/16.67;e.uniform1f(y.zoom,(1.003+v*.008)**b),e.uniform1f(y.keep,+!!n),e.drawArrays(e.TRIANGLE_STRIP,0,4);let x=E(.3,.7,.5-.5*Math.cos(t*Math.PI*2/18e3)),S=(e,t)=>e+(t-e)*x,C=j/M,w=S(o[3],o[7]),T=w*503/756,k=.92/w,A=k*C;A<.92/T&&(A=.92/T,k=A/C),C<1&&(k*=C**1.1,A*=C**1.1),y=f.use(),e.uniform2f(y.scale,k,A),e.uniform1f(y.distance,S(o[2],o[6])*(1-u*.5)),e.uniform1f(y.pixel,j*k*w/756),e.uniform1f(y.spacing,d),e.uniform1f(y.biggest,12*j/r.clientWidth),e.uniform4fv(y.frontEye,o.subarray(0,4)),e.uniform4fv(y.aboveEye,o.subarray(4,8)),e.uniform1f(y.time,t),e.uniform1f(y.yaw,.2*Math.sin(t*21e-5)+u*Math.PI*1.1+p*.12),e.uniform1f(y.pitch,.05*Math.sin(t*13e-5)+m*.06),e.uniform1f(y.blend,x),e.uniform1f(y.scream,v),e.bindVertexArray(_),e.clear(e.DEPTH_BUFFER_BIT),e.enable(e.DEPTH_TEST),e.drawArrays(e.POINTS,0,l),e.disable(e.DEPTH_TEST),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindVertexArray(D),e.bindTexture(e.TEXTURE_2D,s.texture),e.uniform1i(g.use().last,0),e.drawArrays(e.TRIANGLE_STRIP,0,4),i.hidden=!1}}function E(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}var D;function O(e){g=0;let t=Math.min(e-(v||e),50);_+=t,v=e,u+=(l-u)*.12,p+=(d-p)*.06,m+=(f-m)*.06,D?.(_,t||16.67),h&&!o.matches&&(g=requestAnimationFrame(O))}function k(){o.matches?(v=0,D?.(0,0)):!g&&h&&(v=0,g=requestAnimationFrame(O))}s&&T(s).then(e=>{D=e,k()}).catch(()=>i.hidden=!0),i.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),i.hidden=!0}),i.addEventListener(`webglcontextrestored`,()=>{s&&T(s).then(e=>{D=e,k()})}),new IntersectionObserver(([e])=>{(h=e.isIntersecting)&&k()}).observe(n.querySelector(`.pin`)),r.addEventListener(`pointermove`,e=>{if(e.pointerType!==`mouse`)return;let t=r.getBoundingClientRect();d=(e.clientX-t.left)/t.width*2-1,f=(e.clientY-t.top)/t.height*2-1}),r.addEventListener(`pointerleave`,()=>d=f=0);function A(){let e=getComputedStyle(n.querySelector(`.mosaic`)).gridTemplateColumns.split(` `).length,t=Math.ceil(a.length/e);a.map((n,r)=>{let i=r%e,a=Math.floor(r/e),o=Math.abs(Math.sin(r*91.7+3.1)*437.5)%1;return{i:r,rank:Math.floor((i/e*.55+(t-1-a)/t*.45)*7)/7*.8+o*.2}}).sort((e,t)=>e.rank-t.rank).forEach(({i:e},t)=>{let n=t/(a.length/2);a[e].style.setProperty(`--t`,(n<1?.45+.5*n:1.05).toFixed(3))})}function j(){let e=n.offsetHeight-innerHeight;l=o.matches||e<=0?0:Math.min(1,Math.max(0,-n.getBoundingClientRect().top/e)),n.style.setProperty(`--p`,l.toFixed(4))}addEventListener(`scroll`,j,{passive:!0}),addEventListener(`resize`,()=>{A(),j(),o.matches&&k()}),o.addEventListener(`change`,()=>{j(),k()}),A(),j();