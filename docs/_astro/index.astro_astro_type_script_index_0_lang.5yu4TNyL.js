var e=`/`.replace(/\/?$/,`/`),t=t=>e+t.replace(/^\//,``),n=document.querySelector(`.hero`),r=n.querySelector(`.stage`),i=r.querySelector(`canvas`),a=[...n.querySelectorAll(`.mosaic i`)],o=matchMedia(`(prefers-reduced-motion: reduce)`),s=i.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1}),c=[.047,.047,.059],l=0,u=0,d=0,f=0,p=0,m=0,h=!0,g=0,_=0,v=0,y=`#version 300 es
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
void main() { color = texture(last, uv); }`;function w(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)??`link failed`);let i=new Proxy({},{get:(t,n)=>t[n]??=e.getUniformLocation(r,n)});return{use:()=>(e.useProgram(r),i)}}async function T(e){let n=await fetch(t(`stage.bin`));if(!n.ok)return;let a=await n.arrayBuffer(),o=new Float32Array(a,0,8),s=a.slice(32),l=s.byteLength/16,d=2,f=w(e,y,b),h=w(e,x,S),g=w(e,x,C),_=e.createVertexArray();function v(t){e.bindVertexArray(_),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,t,e.STATIC_DRAW);for(let t of[0,1])e.enableVertexAttribArray(t*2),e.vertexAttribPointer(t*2,3,e.SHORT,!0,16,t*8),e.enableVertexAttribArray(t*2+1),e.vertexAttribIPointer(t*2+1,1,e.UNSIGNED_SHORT,16,t*8+6);e.bindVertexArray(null)}v(s);let T=navigator.connection?.saveData;r.clientWidth>=700&&!T&&fetch(t(`stage-fine.bin`)).then(e=>e.ok?e.arrayBuffer():null).then(t=>{if(!t||e.isContextLost())return;let n=new Uint8Array(s.byteLength+t.byteLength);n.set(new Uint8Array(s)),n.set(new Uint8Array(t),s.byteLength),s=n.buffer,l=s.byteLength/16,d=1,v(s)}).catch(()=>{});let D=e.createVertexArray(),O=[],k=``,A=0,j=0;function M(){let t=Math.min(devicePixelRatio,1.5);if(A=Math.round(r.clientWidth*t),j=Math.round(r.clientHeight*t),k!==`${A}x${j}`){k=`${A}x${j}`,i.width=A,i.height=j;for(let{texture:t,buffer:n}of O)e.deleteTexture(t),e.deleteFramebuffer(n);O=[0,1].map(()=>{let t=e.createTexture();e.bindTexture(e.TEXTURE_2D,t),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,A,j),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let n=e.createFramebuffer();return e.bindFramebuffer(e.FRAMEBUFFER,n),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0),e.clearColor(c[0],c[1],c[2],1),e.clear(e.COLOR_BUFFER_BIT),{texture:t,buffer:n}})}}return(t,n)=>{if(e.isContextLost())return;M();let[r,a]=O;O.reverse(),e.viewport(0,0,A,j),e.bindFramebuffer(e.FRAMEBUFFER,a.buffer),e.bindVertexArray(D),e.bindTexture(e.TEXTURE_2D,r.texture);let s=E(.05,.6,u),v=h.use();e.uniform3fv(v.paper,c);let y=n/16.67;e.uniform1f(v.zoom,(1.002+s*.012)**y),e.uniform1f(v.keep,n?(.86+s*.1)**y:0),e.drawArrays(e.TRIANGLE_STRIP,0,4);let b=A/j,x=4.2,S=x-u*1.1,C=Math.min(.85,Math.max(.38,b*.9));v=f.use(),e.uniform2f(v.aspect,C,C/b),e.uniform1f(v.lens,x),e.uniform1f(v.distance,S),e.uniform1f(v.unit,A/(378*C)),e.uniform1f(v.spacing,d),e.uniform4fv(v.frontEye,o.subarray(0,4)),e.uniform4fv(v.aboveEye,o.subarray(4,8)),e.uniform1f(v.time,t),e.uniform1f(v.yaw,.55*Math.sin(t*21e-5)+u*Math.PI*1.1+p*.25),e.uniform1f(v.pitch,.1*Math.sin(t*13e-5)+m*.12),e.uniform1f(v.blend,E(.32,.68,.5-.5*Math.cos(t*Math.PI*2/9e3))),e.uniform1f(v.scream,s),e.bindVertexArray(_),e.drawArrays(e.POINTS,0,l),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindVertexArray(D),e.bindTexture(e.TEXTURE_2D,a.texture),e.uniform1i(g.use().last,0),e.drawArrays(e.TRIANGLE_STRIP,0,4),i.hidden=!1}}function E(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}var D;function O(e){g=0;let t=Math.min(e-(v||e),50);_+=t,v=e,u+=(l-u)*.12,p+=(d-p)*.06,m+=(f-m)*.06,D?.(_,t||16.67),h&&!o.matches&&(g=requestAnimationFrame(O))}function k(){o.matches?(v=0,D?.(0,0)):!g&&h&&(v=0,g=requestAnimationFrame(O))}s&&T(s).then(e=>{D=e,k()}).catch(()=>i.hidden=!0),i.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),i.hidden=!0}),i.addEventListener(`webglcontextrestored`,()=>{s&&T(s).then(e=>{D=e,k()})}),new IntersectionObserver(([e])=>{(h=e.isIntersecting)&&k()}).observe(n.querySelector(`.pin`)),r.addEventListener(`pointermove`,e=>{if(e.pointerType!==`mouse`)return;let t=r.getBoundingClientRect();d=(e.clientX-t.left)/t.width*2-1,f=(e.clientY-t.top)/t.height*2-1}),r.addEventListener(`pointerleave`,()=>d=f=0);function A(){let e=getComputedStyle(n.querySelector(`.mosaic`)).gridTemplateColumns.split(` `).length,t=Math.ceil(a.length/e);a.map((n,r)=>{let i=r%e,a=Math.floor(r/e),o=Math.abs(Math.sin(r*91.7+3.1)*437.5)%1;return{i:r,rank:Math.floor((i/e*.55+(t-1-a)/t*.45)*7)/7*.8+o*.2}}).sort((e,t)=>e.rank-t.rank).forEach(({i:e},t)=>{let n=t/(a.length/2);a[e].style.setProperty(`--t`,(n<1?.45+.5*n:1.05).toFixed(3))})}function j(){let e=n.offsetHeight-innerHeight;l=o.matches||e<=0?0:Math.min(1,Math.max(0,-n.getBoundingClientRect().top/e)),n.style.setProperty(`--p`,l.toFixed(4))}addEventListener(`scroll`,j,{passive:!0}),addEventListener(`resize`,()=>{A(),j(),o.matches&&k()}),o.addEventListener(`change`,()=>{j(),k()}),A(),j();