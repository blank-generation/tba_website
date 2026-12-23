var e=`/`.replace(/\/?$/,`/`),t=t=>e+t.replace(/^\//,``),n=document.querySelector(`.hero`),r=n.querySelector(`.stage`),i=r.querySelector(`canvas`),a=[...n.querySelectorAll(`.mosaic i`)],o=matchMedia(`(prefers-reduced-motion: reduce)`),s=i.getContext(`webgl2`,{alpha:!1,antialias:!1,depth:!1}),c=[.047,.047,.059],l=0,u=0,d=0,f=0,p=0,m=0,h=!0,g=0,_=0,v=0,y=`#version 300 es
layout(location=0) in vec3 front;
layout(location=1) in uint frontInk;
layout(location=2) in vec3 above;
layout(location=3) in uint aboveInk;
uniform float yaw, pitch, blend, lens, distance, unit, scream;
uniform vec2 aspect;
out vec3 tint;
out float size;
vec3 ink(uint c) { return vec3(float(c >> 11), float((c >> 5) & 63u), float(c & 31u)) / vec3(31., 63., 31.); }
void main() {
  // The morph sweeps across the stage instead of every point leaving at once.
  float seed = fract(sin(float(gl_VertexID) * 12.9898) * 43758.5453);
  float wave = front.x * .25 + front.y * .15 + seed * .3;
  float t = smoothstep(0., 1., clamp(blend * 1.7 - .35 - wave, 0., 1.));
  vec3 p = mix(front, above, t) * 2.;
  float cy = cos(yaw), sy = sin(yaw), cp = cos(pitch), sp = sin(pitch);
  p = vec3(cy*p.x + sy*p.z, p.y, -sy*p.x + cy*p.z);
  p = vec3(p.x, cp*p.y - sp*p.z, sp*p.y + cp*p.z);
  float w = distance - p.z;
  gl_Position = vec4(p.x * lens / aspect.x, p.y * lens / aspect.y, w * .1, w);
  vec3 c = mix(ink(frontInk), ink(aboveInk), t);
  float light = dot(c, vec3(.2126, .7152, .0722));
  // Lift the shadows: the players are mostly backlit against the screen.
  tint = pow(clamp(mix(vec3(light), c, 1. + scream * .8) * (1.15 + scream * .2), 0., 1.), vec3(.8));
  // Halftone: dot area follows the tone of the point. Even the brightest dot
  // stays under the point spacing, so faces keep their edges.
  size = unit * lens / w * (.3 + .52 * sqrt(light)) * (1. + scream * .3);
  gl_PointSize = size;
}`,b=`#version 300 es
precision highp float;
uniform vec3 paper;
in vec3 tint;
in float size;
out vec4 color;
void main() {
  float r = distance(gl_PointCoord, vec2(.5)) * size;
  float ink = 1. - smoothstep(size * .5 - 1., size * .5, r);
  if (ink < .02) discard;
  color = vec4(mix(paper, tint, ink), 1.);
}`,x=`#version 300 es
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
void main() { color = texture(last, uv); }`;function w(e,t,n){let r=e.createProgram();for(let[i,a]of[[e.VERTEX_SHADER,t],[e.FRAGMENT_SHADER,n]]){let t=e.createShader(i);e.shaderSource(t,a),e.compileShader(t),e.attachShader(r,t)}if(e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS))throw Error(e.getProgramInfoLog(r)??`link failed`);let i=new Proxy({},{get:(t,n)=>t[n]??=e.getUniformLocation(r,n)});return{use:()=>(e.useProgram(r),i)}}async function T(e){let n=await fetch(t(`stage.bin`));if(!n.ok)return;let a=await n.arrayBuffer(),o=a.byteLength/16,s=w(e,y,b),l=w(e,x,S),d=w(e,x,C),f=e.createVertexArray();e.bindVertexArray(f),e.bindBuffer(e.ARRAY_BUFFER,e.createBuffer()),e.bufferData(e.ARRAY_BUFFER,a,e.STATIC_DRAW);for(let t of[0,1])e.enableVertexAttribArray(t*2),e.vertexAttribPointer(t*2,3,e.SHORT,!0,16,t*8),e.enableVertexAttribArray(t*2+1),e.vertexAttribIPointer(t*2+1,1,e.UNSIGNED_SHORT,16,t*8+6);e.bindVertexArray(null);let h=e.createVertexArray(),g=[],_=``,v=0,T=0;function D(){let t=Math.min(devicePixelRatio,1.5);if(v=Math.round(r.clientWidth*t),T=Math.round(r.clientHeight*t),_!==`${v}x${T}`){_=`${v}x${T}`,i.width=v,i.height=T;for(let{texture:t,buffer:n}of g)e.deleteTexture(t),e.deleteFramebuffer(n);g=[0,1].map(()=>{let t=e.createTexture();e.bindTexture(e.TEXTURE_2D,t),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,v,T),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE);let n=e.createFramebuffer();return e.bindFramebuffer(e.FRAMEBUFFER,n),e.framebufferTexture2D(e.FRAMEBUFFER,e.COLOR_ATTACHMENT0,e.TEXTURE_2D,t,0),e.clearColor(c[0],c[1],c[2],1),e.clear(e.COLOR_BUFFER_BIT),{texture:t,buffer:n}})}}return(t,n)=>{if(e.isContextLost())return;D();let[a,_]=g;g.reverse(),e.viewport(0,0,v,T),e.bindFramebuffer(e.FRAMEBUFFER,_.buffer),e.bindVertexArray(h),e.bindTexture(e.TEXTURE_2D,a.texture);let y=E(.05,.6,u),b=l.use();e.uniform3fv(b.paper,c);let x=n/16.67;e.uniform1f(b.zoom,(1.004+y*.012)**x),e.uniform1f(b.keep,n?(.62+y*.33)**x:0),e.drawArrays(e.TRIANGLE_STRIP,0,4);let S=v/T,C=4.2,w=C-u*1.1,O=Math.min(.85,Math.max(.38,S*.9));b=s.use(),e.uniform3fv(b.paper,c),e.uniform2f(b.aspect,O,O/S),e.uniform1f(b.lens,C),e.uniform1f(b.distance,w),e.uniform1f(b.unit,Math.max(v/(378*O),3.6*v/r.clientWidth)),e.uniform1f(b.yaw,.55*Math.sin(t*21e-5)+u*Math.PI*1.1+p*.25),e.uniform1f(b.pitch,.1*Math.sin(t*13e-5)+m*.12),e.uniform1f(b.blend,E(.32,.68,.5-.5*Math.cos(t*Math.PI*2/9e3))),e.uniform1f(b.scream,y),e.bindVertexArray(f),e.drawArrays(e.POINTS,0,o),e.bindFramebuffer(e.FRAMEBUFFER,null),e.bindVertexArray(h),e.bindTexture(e.TEXTURE_2D,_.texture),e.uniform1i(d.use().last,0),e.drawArrays(e.TRIANGLE_STRIP,0,4),i.hidden=!1}}function E(e,t,n){let r=Math.min(1,Math.max(0,(n-e)/(t-e)));return r*r*(3-2*r)}var D;function O(e){g=0;let t=Math.min(e-(v||e),50);_+=t,v=e,u+=(l-u)*.12,p+=(d-p)*.06,m+=(f-m)*.06,D?.(_,t||16.67),h&&!o.matches&&(g=requestAnimationFrame(O))}function k(){o.matches?(v=0,D?.(0,0)):!g&&h&&(v=0,g=requestAnimationFrame(O))}s&&T(s).then(e=>{D=e,k()}).catch(()=>i.hidden=!0),i.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),i.hidden=!0}),i.addEventListener(`webglcontextrestored`,()=>{s&&T(s).then(e=>{D=e,k()})}),new IntersectionObserver(([e])=>{(h=e.isIntersecting)&&k()}).observe(n.querySelector(`.pin`)),r.addEventListener(`pointermove`,e=>{if(e.pointerType!==`mouse`)return;let t=r.getBoundingClientRect();d=(e.clientX-t.left)/t.width*2-1,f=(e.clientY-t.top)/t.height*2-1}),r.addEventListener(`pointerleave`,()=>d=f=0);function A(){let e=getComputedStyle(n.querySelector(`.mosaic`)).gridTemplateColumns.split(` `).length,t=Math.ceil(a.length/e);a.map((n,r)=>{let i=r%e,a=Math.floor(r/e),o=Math.abs(Math.sin(r*91.7+3.1)*437.5)%1;return{i:r,rank:Math.floor((i/e*.55+(t-1-a)/t*.45)*7)/7*.8+o*.2}}).sort((e,t)=>e.rank-t.rank).forEach(({i:e},t)=>{let n=t/(a.length/2);a[e].style.setProperty(`--t`,(n<1?.45+.5*n:1.05).toFixed(3))})}function j(){let e=n.offsetHeight-innerHeight;l=o.matches||e<=0?0:Math.min(1,Math.max(0,-n.getBoundingClientRect().top/e)),n.style.setProperty(`--p`,l.toFixed(4))}addEventListener(`scroll`,j,{passive:!0}),addEventListener(`resize`,()=>{A(),j(),o.matches&&k()}),o.addEventListener(`change`,()=>{j(),k()}),A(),j();