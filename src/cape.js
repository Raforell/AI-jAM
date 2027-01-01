import * as THREE from 'three';
import { V, clamp, rnd } from './util.js';
import { inkMaterial } from './ink.js';
const W = 11, H = 15, tmp = V(), t2 = V();
export class Cape {
  constructor(scene) {
    this.mat = inkMaterial('cape', { side: THREE.DoubleSide }); this.len = 1.78; this.p = []; this.o = [];
    for (let i = 0; i < W * H; i++) { this.p.push(V()); this.o.push(V()); }
    const g = this.g = new THREE.BufferGeometry(), n = W * H; this.pa = new THREE.BufferAttribute(new Float32Array(n * 3), 3); g.setAttribute('position', this.pa); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(.96), 3)); g.setAttribute('meat', new THREE.BufferAttribute(new Float32Array(n), 1));
    const uv = [], ix = []; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { uv.push(i / (W - 1), j / (H - 1)); if (i < W - 1 && j < H - 1) { const a = j * W + i; ix.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); } }
    g.setAttribute('cuv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    this.mesh = new THREE.Mesh(g, this.mat); this.mesh.frustumCulled = false; this.mesh.castShadow = true; this.mesh.receiveShadow = true; scene.add(this.mesh);
    this.mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); this.t = 0; this.fresh = true; this.grow = 1; this.scaleK = 1;
  }
  width(j) { return (.66 + 1.15 * Math.pow(j / (H - 1), .8)) * (.6 + .4 * this.grow) * this.scaleK; }
  // torso: Object3D whose local frame has the shoulders; feet: world foot position; back: world dir behind the knight
  update(dt, torso, feet, back, groundY, gust) {
    if (dt <= 0) return; this.t += dt; const p = this.p, o = this.o, right = t2.set(-back.z, 0, back.x).clone();
    const anchor = (i, out) => { const u = i / (W - 1) * 2 - 1, a = u * 1.15; return out.set(Math.sin(a) * .4, .58 - Math.abs(u) * .05, .17 + Math.cos(a) * .07 - .02).applyMatrix4(torso.matrixWorld); };
    if (this.fresh) { this.fresh = false; for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { anchor(i, p[j * W + i]); p[j * W + i].y -= j * .09; p[j * W + i].addScaledVector(back, j * .03); o[j * W + i].copy(p[j * W + i]); } }
    const steps = dt > .02 ? 2 : 1, h = dt / steps;
    for (let s = 0; s < steps; s++) {
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) {
        const k = j * W + i, a = p[k], b = o[k], vx = (a.x - b.x) * .972, vy = (a.y - b.y) * .972, vz = (a.z - b.z) * .972; b.copy(a);
        const w = Math.sin(this.t * 5.1 + j * .55 + i * .8) * .5 + Math.sin(this.t * 2.3 + i * .5) * .5, f = h * h;
        a.x += vx + (back.x * (2.2 + w * 2.4) + right.x * w * 1.6 + gust.x) * f; a.y += vy + (-10.5 + w * 1.2 + gust.y) * f; a.z += vz + (back.z * (2.2 + w * 2.4) + right.z * w * 1.6 + gust.z) * f;
      }
      for (let i = 0; i < W; i++) { anchor(i, p[i]); o[i].copy(p[i]); }
      const rl = this.len * this.grow * this.scaleK / (H - 1), K = this.scaleK;
      for (let it = 0; it < 5; it++) {
        for (let j = 1; j < H; j++) { const rw = this.width(j) / (W - 1);
          for (let i = 0; i < W; i++) { const k = j * W + i;
            this.link(p[k - W], p[k], rl, j === 1 ? 0 : .5); if (i) this.link(p[k - 1], p[k], rw, .5); if (j > 1) this.link(p[k - 2 * W], p[k], rl * 2, j === 2 ? 0 : .5, true); } }
      }
      for (let j = 1; j < H; j++) for (let i = 0; i < W; i++) { const a = p[j * W + i];
        tmp.set(a.x - feet.x, 0, a.z - feet.z); const y = a.y - feet.y; const along = tmp.x * back.x + tmp.z * back.z; if (y > -.1 && y < 1.75 * K && tmp.lengthSq() < 1.1 * K * K) { const need = (y > .9 * K ? .2 : .25) * K; if (along < need) { a.x += back.x * (need - along); a.z += back.z * (need - along); } }
        if (a.y < groundY + .03) { a.y = groundY + .03; o[j * W + i].lerp(a, .5); } }
    }
    const A = this.pa.array; for (let i = 0; i < p.length; i++) { const q = p[i]; if (!Number.isFinite(q.x)) { this.fresh = true; return; } A[i * 3] = q.x; A[i * 3 + 1] = q.y; A[i * 3 + 2] = q.z; }
    this.pa.needsUpdate = true; this.g.computeVertexNormals();
  }
  link(a, b, r, share, maxOnly) { tmp.subVectors(b, a); const l = tmp.length() || 1e-6; if (maxOnly && l > r * .8) return; const d = (l - (maxOnly ? r * .8 : r)) / l; a.addScaledVector(tmp, d * share); b.addScaledVector(tmp, -d * (1 - share)); }
  hem() { return this.p[(H - 1) * W + Math.floor(rnd() * W)]; }
  set soak(v) { this.mat.userData.u.uSoak.value = clamp(v, 0, 1); }
  set glow(v) { this.mat.userData.u.uGlow.value.setRGB(v * .5, 0, .02 * v); }
}
