// Persistent blood: GPU paint map for looks, coarse CPU grid for gameplay, droplets in between.
import * as THREE from 'three';
import { V, rnd, rr, clamp } from './util.js';
import { inkU, NOISE, CUTAWAY } from './ink.js';

const N = 128, MAXS = 700, MAXD = 1800, MAXW = 420;

function splatAtlas() { // 4x4 cells: 0-9 splats, 10-15 directional streaks (pointing +x)
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d'), q = S / 4;
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 16; i++) {
    g.save(); g.beginPath(); g.rect((i % 4) * q, (i >> 2) * q, q, q); g.clip(); g.translate((i % 4 + .5) * q, ((i >> 2) + .5) * q); g.fillStyle = '#fff';
    const blob = (x, y, R, k = .25) => { g.beginPath(); const n = 22, o = []; for (let j = 0; j < n; j++) o.push(R * (1 - k + r() * k * 2)); for (let j = 0; j <= n * 4; j++) { const t = j / 4, a = t / n * 6.2832, f = t % 1, v = o[Math.floor(t) % n] * (1 - f) + o[(Math.floor(t) + 1) % n] * f; g.lineTo(x + Math.cos(a) * v, y + Math.sin(a) * v); } g.fill(); };
    if (i < 10) {
      const R = q * (.17 + r() * .06); blob(0, 0, R, .2);
      for (let j = 0; j < 14 + r() * 12; j++) { // spikes with a bead on the end
        const a = r() * 6.28, L = R * (1.1 + r() * 1.25), w = R * (.05 + r() * .13);
        g.beginPath(); g.moveTo(Math.cos(a + .2) * R * .8, Math.sin(a + .2) * R * .8); g.lineTo(Math.cos(a) * L, Math.sin(a) * L); g.lineTo(Math.cos(a - .2) * R * .8, Math.sin(a - .2) * R * .8); g.fill(); blob(Math.cos(a) * L, Math.sin(a) * L, w, .2);
      }
      for (let j = 0; j < 26; j++) { const a = r() * 6.28, L = R * (1.3 + r() * 1.25); blob(Math.cos(a) * L, Math.sin(a) * L, q * (.004 + r() * r() * .022), .2); }
    } else {
      for (let j = 0; j < 46; j++) { const x = (-.44 + r() * .84) * q, w = (.5 + x / q) * .24, y = (r() - .5) * 2 * w * q * r(), L = q * (.03 + r() * .16), h = q * (.006 + r() * .025) * (1.15 - x / q); g.beginPath(); g.ellipse(x, y, L * .5, h, Math.atan2(y, x + q * .6), 0, 6.3); g.fill(); }
      blob(-q * .34, 0, q * .08);
    }
    g.restore();
  }
  const t = new THREE.CanvasTexture(c); t.flipY = false; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 4; return t;
}

const QV = `attribute vec4 a,b; varying vec2 vUv; varying float vK;`;
const cellUV = `vec2 cell(float k, vec2 u){ return (vec2(mod(k,4.),floor(k/4.))+u)/4.; }`;

export class Blood {
  constructor(renderer, scene, size = 64) {
    this.r = renderer; this.size = size; this.atlas = splatAtlas();
    this.rt = new THREE.WebGLRenderTarget(2048, 2048, { type: THREE.UnsignedByteType, depthBuffer: false });
    inkU.uBloodMap.value = this.rt.texture; inkU.uArena.value = size;
    this.wet = new Float32Array(N * N); this.stain = new Uint8Array(N * N); this.floorCells = N * N; this.stained = 0; this.mask = null;
    // --- stamps (a: x,z,size,rot / b: cell,wet,stain,alpha). add and dry queues
    const mk = (blend) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      g.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4)); g.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(MAXS * 4), 4)); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({ uniforms: { t: { value: this.atlas }, s: { value: size } }, depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: blend, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
        vertexShader: `${QV} uniform float s; varying vec4 vB; void main(){ vUv=position.xy+.5; vB=b; float c=cos(a.w),n=sin(a.w); vec2 p=position.xy*a.z*vec2(b.w,1.); p=vec2(p.x*c-p.y*n,p.x*n+p.y*c)+a.xy; gl_Position=vec4(p/s*2.,0.,1.); }`,
        fragmentShader: `varying vec2 vUv; varying vec4 vB; uniform sampler2D t; ${cellUV} void main(){ float k; if(vB.x<-2.) k=1.; else if(vB.x<0.){ k=smoothstep(1.,.55,length(vUv-.5)*2.); } else k=texture2D(t,cell(vB.x,vUv)).r; gl_FragColor=vec4(vB.y*k,vB.z*k,0.,0.); }` });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; const sc = new THREE.Scene(); sc.add(mesh); return { g, sc, n: 0 };
    };
    this.add = mk(THREE.AddEquation); this.sub = mk(THREE.ReverseSubtractEquation); this.cam = new THREE.Camera();
    // --- droplets
    // Each drop is a soft streak in a field of its own. Where streaks overlap they add up, and the final pass cuts the field at one level:
    // drops that touch become one body of liquid, strands stretch, thin out and snap
    { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); for (const k of ['a', 'b']) { const q = new THREE.InstancedBufferAttribute(new Float32Array(MAXD * 4), 4); q.setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, q); } g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...inkU, z: { value: null }, px: { value: new THREE.Vector2(1, 1) } },
        vertexShader: `attribute vec4 a,b; varying vec2 u; varying float sd; uniform vec4 uHero; uniform vec2 px; void main(){ u=position.xy; sd=b.w; vec3 c0=a.xyz; float nr=smoothstep(1.2,8.5,distance(c0,cameraPosition)); { vec3 d=uHero.xyz-cameraPosition; float L=length(d); d/=L; vec3 q=c0-cameraPosition; float t=dot(q,d); nr*=uHero.w<.5||t>L-.3?1.:smoothstep(.55,1.25,length(q-d*t)); } float s=a.w*mix(.12,1.,nr);
          vec4 c=viewMatrix*vec4(c0,1.); vec2 v=(viewMatrix*vec4(b.xyz,0.)).xy; float sp=length(v); vec2 d=sp>.3?v/sp:vec2(0.,1.); float w=max(s*2.1,-c.z*px.y*3.2/projectionMatrix[1][1]); float l=w*1.05+sp*.021*mix(.3,1.,nr); c.xy+=d*position.y*l+vec2(-d.y,d.x)*position.x*w; gl_Position=projectionMatrix*c; }`,
        fragmentShader: `varying vec2 u; varying float sd; uniform sampler2D z; uniform vec2 px; void main(){ if(gl_FragCoord.z>texture2D(z,gl_FragCoord.xy*px).r+.00002) discard; float y=u.y-.3, x=u.x+sin(u.y*4.+sd)*.16*(1.-u.y); float w=y>0.?1.:pow(max(0.,(u.y+1.)/1.3),.65); float r=length(vec2(x/max(w,.06),y/(y>0.?.7:1.3))); float f=max(0.,1.-r); f=f*f*(3.-2.*f); gl_FragColor=vec4(f*.5); }` });
      this.liq = new THREE.Mesh(g, m); this.liq.frustumCulled = false; this.liqS = new THREE.Scene(); this.liqS.add(this.liq); }
    this.d = []; this.pool = [];
    // --- wall decals + airborne ink splashes share one quad shader
    const quad = (max, body) => {
      const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
      for (const k of ['a', 'b']) g.setAttribute(k, new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4)); g.instanceCount = 0;
      const m = new THREE.ShaderMaterial({ uniforms: { t: { value: this.atlas }, ...inkU }, side: THREE.DoubleSide, transparent: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, vertexShader: body,
        fragmentShader: `varying vec2 vUv; varying float vK; varying float vE; varying vec3 vP; uniform sampler2D t; uniform vec3 uRed; ${cellUV} ${NOISE} ${CUTAWAY} void main(){ if(cutaway(vP,1.35)) discard; float k=texture2D(t,cell(vK,vUv)).r; if(k<max(.4,vE)) discard; gl_FragColor=vec4(uRed*(.62+.3*k),1.); }` });
      const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; scene.add(mesh); return { g, mesh };
    };
    this.wall = quad(MAXW, `${QV} varying float vE; varying vec3 vP; void main(){ vUv=position.xy+.5; vK=b.w; vE=0.; vec3 n=vec3(b.x,0.,b.y); vec3 r=vec3(n.z,0.,-n.x); vec3 p=a.xyz+n*.03+(r*position.x+vec3(0.,1.,0.)*position.y)*a.w; vP=p; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`); this.wi = 0;
    this.air = quad(64, `${QV} varying float vE; varying vec3 vP; void main(){ vUv=position.xy+.5; vK=b.z; vE=b.w; float c=cos(b.x),s=sin(b.x); vec2 q=position.xy*a.w*vec2(b.y,1.); q=vec2(q.x*c-q.y*s,q.x*s+q.y*c); vec4 p=viewMatrix*vec4(a.xyz,1.); p.xy+=q; p.z+=.5; vP=(vec4(p.xyz-viewMatrix[3].xyz,0.)*viewMatrix).xyz; gl_Position=projectionMatrix*p; }`);
    { const m = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { ...inkU, z: this.liq.material.uniforms.z, px: this.liq.material.uniforms.px, t: { value: this.atlas } }, vertexShader: this.air.mesh.material.vertexShader }); // the drawn splash is made of the same liquid
      m.fragmentShader = `varying vec2 vUv; varying float vK; varying float vE; varying vec3 vP; uniform sampler2D t,z; uniform vec2 px; ${cellUV} float lz(float d){ return .12*330./(330.-d*329.88); } void main(){ float gap=lz(texture2D(z,gl_FragCoord.xy*px).r)-lz(gl_FragCoord.z); if(gap<0.) discard; vec2 e=min(vUv,1.-vUv); float k=texture2D(t,cell(vK,clamp(vUv,.01,.99)),2.6).r*.72+texture2D(t,cell(vK,clamp(vUv,.01,.99)),.8).r*.28; k*=smoothstep(.0,.13,min(e.x,e.y)); float f=max(0.,k-vE*.95)/(1.-vE*.9); gl_FragColor=vec4(f*.62*smoothstep(0.,.4,gap)); }`; this.air.mesh.removeFromParent(); this.air.mesh.material = m; this.liqS.add(this.air.mesh); }
    this.puffs = []; this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = V(); this._z = V(0, 0, 1); this._v = V();
    this.clear();
  }
  setSize(s) { this.size = s; inkU.uArena.value = s; this.add.sc.children[0].material.uniforms.s.value = s; this.sub.sc.children[0].material.uniforms.s.value = s; }
  clear(inside) { // inside(x,z) -> is this cell walkable floor (for coverage %)
    const old = this.r.getRenderTarget(), c = new THREE.Color(); this.r.getClearColor(c); const al = this.r.getClearAlpha();
    this.r.setRenderTarget(this.rt); this.r.setClearColor(0, 0); this.r.clear(); this.r.setRenderTarget(old); this.r.setClearColor(c, al);
    this.wet.fill(0); this.stain.fill(0); this.stained = 0; this.add.n = this.sub.n = 0; this.d.length = 0; this.wi = 0; this.wall.g.instanceCount = 0; this.puffs.length = 0;
    this.floorCells = 0; this.mask = inside || null;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) if (!inside || inside((i + .5) / N * this.size - this.size / 2, (j + .5) / N * this.size - this.size / 2)) this.floorCells++;
  }
  cells(x, z, r, fn) {
    const k = N / this.size, cx = (x + this.size / 2) * k, cz = (z + this.size / 2) * k, R = Math.max(r * k, .7);
    for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(N - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(N - 1, cx + R); i++) {
      const dx = i + .5 - cx, dz = j + .5 - cz; if (dx * dx + dz * dz <= R * R) fn(j * N + i, i, j);
    }
  }
  stamp(x, z, size, { cell = -2, rot = rnd() * 6.28, wet = .75, stain = .7, stretch = 1 } = {}) {
    const q = this.add; if (q.n >= MAXS) return; if (cell === -2) cell = Math.floor(rnd() * 10);
    const i = q.n++ * 4; q.g.attributes.a.array.set([x, z, size, rot], i); q.g.attributes.b.array.set([cell, wet, stain, stretch], i);
    this.cells(x, z, size * .24, (k, ci, cj) => {
      this.wet[k] = Math.min(1, this.wet[k] + wet * .8);
      if (!this.stain[k] && (!this.mask || this.mask((ci + .5) / N * this.size - this.size / 2, (cj + .5) / N * this.size - this.size / 2))) { this.stain[k] = 1; this.stained++; }
    });
  }
  // remove wetness (and the stain too if scrub). returns how much was drunk
  dry(x, z, r, amount = .5, scrub = false) {
    let got = 0; this.cells(x, z, r, k => { const w = Math.min(this.wet[k], amount); this.wet[k] -= w; got += w; if (scrub && this.stain[k]) { this.stain[k] = 0; this.stained--; got += .2; } });
    const q = this.sub; if (q.n < MAXS) { const i = q.n++ * 4; q.g.attributes.a.array.set([x, z, r * 2.3, 0], i); q.g.attributes.b.array.set([-1, amount, scrub ? amount : 0, 1], i); }
    return got;
  }
  wetAt(x, z) { const k = N / this.size, i = Math.floor((x + this.size / 2) * k), j = Math.floor((z + this.size / 2) * k); return i < 0 || j < 0 || i >= N || j >= N ? 0 : this.wet[j * N + i]; }
  get coverage() { return this.stained / Math.max(1, this.floorCells); }
  drop(x, y, z, vx, vy, vz, size = .06, paint = 1) {
    if (this.d.length >= MAXD) return;
    const o = this.pool.pop() || {}; o.x = x; o.y = y; o.z = z; o.vx = vx; o.vy = vy; o.vz = vz; o.s = size; o.p = paint; o.t = 0; o.l = 0; o.sd = rnd() * 6.28; this.d.push(o); return o;
  }
  // burst: n droplets from p, biased along dir
  burst(p, dir, n, speed = 9, spread = .6, size = .07) {
    // ropes, not confetti: a few directions, and along each one a run of drops from slow and fat to fast and thin
    for (let i = 0; i < n;) {
      const m = Math.min(n - i, 4 + Math.floor(rnd() * 5)), a = rnd() * 6.283, c = rnd() * 2 - 1, s = Math.sqrt(1 - c * c) * spread, k0 = .15 + rnd() * .3, k1 = .55 + rnd() * .75, ox = rr(-.16, .16), oy = rr(-.16, .16), oz = rr(-.16, .16), fat = .35 + rnd() * rnd() * .85;
      for (let j = 0; j < m; j++, i++) { const u = m > 1 ? j / (m - 1) : 1, k = (k0 + (k1 - k0) * u) * speed, w = .1; this.drop(p.x + ox, p.y + oy, p.z + oz, (dir.x + Math.cos(a) * s + rr(-w, w)) * k, (dir.y + c * spread + rr(-w, w)) * k + 1.5, (dir.z + Math.sin(a) * s + rr(-w, w)) * k, size * fat * (1.05 - u * .6), rnd() < .38 ? 1 : 0); }
    }
    for (let i = 0; i < n / 7; i++) { const a = rnd() * 6.283, c = rnd() * 2 - 1, k = (.1 + rnd() * .5) * speed, o = this.drop(p.x, p.y, p.z, (dir.x + Math.cos(a) * spread) * k, (dir.y + c * spread) * k + 1, (dir.z + Math.sin(a) * spread) * k, size * rr(1.5, 2.7), 0); if (o) o.l = rr(.22, .5); } // the mass they tear away from
  }
  // drawn ink splash in the air, readable for a few frames: sells the cut
  puff(p, size, rot = rnd() * 6.28, life = .16, stretch = 1, cell = -1) { size *= 1 / (1 + this.puffs.length * .22); if (this.puffs.length < 64) this.puffs.push({ x: p.x, y: p.y, z: p.z, s: size, r: rot, t: 0, l: life, st: stretch, c: cell < 0 ? (stretch > 1.3 ? 10 + Math.floor(rnd() * 6) : Math.floor(rnd() * 10)) : cell }); }
  wallSplat(x, y, z, nx, nz, size) {
    const i = (this.wi % MAXW) * 4; this.wi++; const A = this.wall.g.attributes; A.a.array.set([x, y, z, size], i); A.b.array.set([nx, nz, 0, Math.floor(rnd() * 10)], i);
    A.a.needsUpdate = A.b.needsUpdate = true; this.wall.g.instanceCount = Math.min(this.wi, MAXW);
  }
  // blood ages: fresh is bright and worth drinking, old is a dark stain. keeps the floor readable too
  age(dt) { this.ageT = (this.ageT || 0) + dt; if (this.ageT < .4) return; this.ageT = 0; const a = .018; for (let i = 0; i < this.wet.length; i++) if (this.wet[i] > 0) this.wet[i] = Math.max(0, this.wet[i] - a); const q = this.sub; if (q.n < MAXS) { const i = q.n++ * 4; q.g.attributes.a.array.set([0, 0, this.size * 1.1, 0], i); q.g.attributes.b.array.set([-3, a, 0, 1], i); } }
  update(dt, world) {
    this.age(dt);
    const d = this.d; let n = 0;
    for (let i = d.length - 1; i >= 0; i--) {
      const o = d[i]; o.t += dt; o.vy -= 24 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.z += o.vz * dt;
      let dead = o.t > 4 || o.l && o.t > o.l;
      if (!dead && o.p) { const h = world.wallHit(o.x, o.y, o.z); if (h) { this.wallSplat(h.x, o.y, h.z, h.nx, h.nz, clamp(o.s * 11, .35, 2.2) * rr(.7, 1.4)); dead = true; } }
      if (!dead && o.y < 3.5 && o.vy < 0) {
        const g = world.ground(o.x, o.z, o.y + .6); if (o.y <= g + .02) {
          dead = true; if (o.p) { const sp = Math.hypot(o.vx, o.vz), st = sp > 7; this.stamp(o.x, o.z, clamp(o.s * 26, .45, 2.4) * rr(.8, 1.5), st ? { cell: 10 + Math.floor(rnd() * 6), rot: Math.atan2(o.vz, o.vx), stretch: 1.5, wet: .7 } : undefined); }
        }
      }
      if (dead) { this.pool.push(o); d[i] = d[d.length - 1]; d.pop(); }
    }
    const la = this.liq.geometry.attributes, aa = la.a.array, bb = la.b.array; for (const o of d) { const q = n++ * 4, f = o.l ? Math.max(.05, 1 - o.t / o.l) : 1; aa[q] = o.x; aa[q + 1] = o.y; aa[q + 2] = o.z; aa[q + 3] = o.s * f; bb[q] = o.vx; bb[q + 1] = o.vy; bb[q + 2] = o.vz; bb[q + 3] = o.sd; }
    this.liq.geometry.instanceCount = n; for (const q of [la.a, la.b]) { q.clearUpdateRanges(); q.addUpdateRange(0, n * 4); q.needsUpdate = true; }
    const A = this.air.g.attributes; let k = 0;
    for (let i = this.puffs.length - 1; i >= 0; i--) { const p = this.puffs[i]; p.t += dt; if (p.t > p.l) { this.puffs.splice(i, 1); continue; } const t = p.t / p.l; A.a.array.set([p.x, p.y, p.z, p.s * (.55 + .6 * (1 - (1 - t) ** 3))], k * 4); A.b.array.set([p.r, p.st, p.c, Math.max(0, t * 1.3 - .3)], k * 4); k++; }
    this.air.g.instanceCount = k; A.a.needsUpdate = A.b.needsUpdate = true;
  }
  flush() { // push queued stamps into the paint map
    const old = this.r.getRenderTarget(), ac = this.r.autoClear; this.r.autoClear = false;
    for (const q of [this.add, this.sub]) if (q.n) { q.g.instanceCount = q.n; q.g.attributes.a.needsUpdate = q.g.attributes.b.needsUpdate = true; this.r.setRenderTarget(this.rt); this.r.render(q.sc, this.cam); q.n = 0; }
    this.r.setRenderTarget(old); this.r.autoClear = ac;
  }
}
