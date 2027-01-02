// Arena geometry + collision. Colliders: boxes (AABB), columns (sliceable cylinders), and an outer boundary.
import * as THREE from 'three';
import { V, rr, rnd, clamp } from './util.js';
import { Geo } from './geo.js';
import { inkMaterial } from './ink.js';
import { STYLES, pillar } from './places.js';

export const THEMES = {
  cathedral: { sky: 0xe9e7e2, fog: [26, 95], sun: [.45, .8, .35], sunI: 2.5, amb: 1.6, stone: 0xdedcd6, dark: 0xa9a7a3, floor: 0xe4e2dc, line: 0x8f8d89, amb_: 'amb_cathedral' },
  foundry: { sky: 0x16161b, fog: [14, 80], sun: [-.3, .92, .2], sunI: 2.6, amb: 1.6, stone: 0xa3a2a4, dark: 0x66656b, floor: 0xdad8d2, line: 0x59585c, amb_: 'amb_foundry' },
  heaven: { sky: 0xffffff, fog: [34, 130], sun: [.15, .9, -.4], sunI: 2.8, amb: 1.5, stone: 0xf4f2ec, dark: 0xc9c5bb, floor: 0xf6f4ee, line: 0xb5b1a8, amb_: 'amb_heaven' },
};

export class World {
  constructor(scene) { this.scene = scene; this.g = new THREE.Group(); scene.add(this.g); this.mat = inkMaterial('static'); this.cmat = inkMaterial('static'); this.boxes = []; this.cols = []; this.b = { type: 'circle', r: 24 };
    this.sun = new THREE.DirectionalLight(0xffffff, 2.5); this.sun.castShadow = true; const c = this.sun.shadow; c.mapSize.set(2048, 2048); c.camera.near = 1; c.camera.far = 90; const q = 24; Object.assign(c.camera, { left: -q, right: q, top: q, bottom: -q }); c.bias = -.0006; c.normalBias = .04; scene.add(this.sun, this.sun.target);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x8a8a90, 1.2); scene.add(this.hemi); }
  clear() { this.g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material !== this.mat) o.material.dispose(); }); this.g.clear(); this.boxes.length = this.cols.length = 0; }

  build(theme, layout) {
    this.clear(); const T = this.T = THEMES[theme]; this.theme = theme; this.scene.background = new THREE.Color(T.sky); this.scene.fog = new THREE.Fog(T.sky, ...T.fog); this.sd = V(...T.sun).normalize(); this.sun.intensity = T.sunI; this.hemi.intensity = T.amb; this.hemi.groundColor.set(theme === 'foundry' ? 0x55555c : 0x96949a);
    const L = { r: 24, shape: 'circle', cols: [], boxes: [], ...layout }; this.L0 = L.pillar; this.b = { type: L.shape, r: L.r, hx: L.hx || L.r, hz: L.hz || L.r }; const g = new Geo(), sky = new Geo(), S = this.S = STYLES[L.style || 'chapel']; this.wallH = S.h; this.open = !!S.open; this.camPad = S.h < 3 ? 6 : S.h < 8 ? -.2 : 0; this.floor(g, L, T); if (S.arcade) this.walls(g, L, T, S.dome); S.build(g, sky, T, this.b);
    if (sky.p.length) { const k = new THREE.Mesh(sky.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); k.frustumCulled = false; this.g.add(k); }
    for (const q of L.boxes) this.box(g, q, T); const m = new THREE.Mesh(g.build(), this.mat); m.receiveShadow = true; m.castShadow = true; this.g.add(m); for (const c of L.cols) this.column(c, T); this.L = L;
  }
  floor(g, L, T) { // joints are drawn by the shader. open places end at the rim
    const b = this.b, R = Math.max(b.r, b.hx, b.hz) + 1.5; if (!this.open) return g.box(R * 2 + 30, .2, R * 2 + 30, T.floor, { p: [0, -.1, 0] }); if (b.type === 'circle') g.cyl(b.r + .9, b.r + .5, .8, 44, T.floor, { p: [0, -.4, 0] }); else if (L.style === 'bridge') { const z = [-b.hz - 1, -23, -13.5, 13.5, 23, b.hz + 1]; for (let i = 0; i < 5; i++) g.box(b.hx * 2 + 2, .8, z[i + 1] - z[i], T.floor, { p: [0, -.4, (z[i] + z[i + 1]) / 2] }); } /* it has to come apart */ else g.box(b.hx * 2 + 2, .8, b.hz * 2 + 2, T.floor, { p: [0, -.4, 0] });
  }
  walls(g, L, T, dome) {
    const B = this.b, H = 15, seg = []; if (B.type === 'circle') { const n = 20; for (let i = 0; i < n; i++) { const a = i / n * 6.2832; seg.push({ x: Math.sin(a) * (B.r + .6), z: Math.cos(a) * (B.r + .6), a, w: 2 * (B.r + .6) * Math.tan(Math.PI / n) }); } }
    else { const nx = Math.round(B.hx * 2 / 7), nz = Math.round(B.hz * 2 / 7), wx = B.hx * 2 / nx, wz = B.hz * 2 / nz; for (let i = 0; i < nx; i++) { const x = -B.hx + (i + .5) * wx; seg.push({ x, z: -B.hz - .6, a: Math.PI, w: wx }, { x, z: B.hz + .6, a: 0, w: wx }); } for (let i = 0; i < nz; i++) { const z = -B.hz + (i + .5) * wz; seg.push({ x: -B.hx - .6, z, a: -Math.PI / 2, w: wz }, { x: B.hx + .6, z, a: Math.PI / 2, w: wz }); } }
    for (const s of seg) {
      const P = (x, y, z) => [s.x + Math.cos(s.a) * x + Math.sin(s.a) * z, y, s.z - Math.sin(s.a) * x + Math.cos(s.a) * z], r = [0, s.a, 0], W = s.w;
      // pier, arch and a dark recess behind: reads as gothic arcade once inked. local -z faces the arena
      g.box(W + .1, H, .5, T.dark, { p: P(0, H / 2, 1.6), r }); g.box(W * .24, H, 1.3, T.stone, { p: P(-W / 2, H / 2, .3), r }); g.box(W * .24, H, 1.3, T.stone, { p: P(W / 2, H / 2, .3), r });
      g.cyl(.3, .34, 6.4, 7, T.stone, { p: P(-W * .34, 3.5, -.05), r }); g.cyl(.3, .34, 6.4, 7, T.stone, { p: P(W * .34, 3.5, -.05), r }); for (const q of [-1, 1]) { g.box(.9, .35, .9, T.stone, { p: P(q * W * .34, 6.8, -.05), r }); g.box(.95, .5, .95, T.stone, { p: P(q * W * .34, .25, -.05), r }); }
      const hw = W * .38, top = 6.9, n = 5; for (const q of [-1, 1]) for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, f = t => [q * hw * (1 - t * t * .35 - t * .65), top + Math.sqrt(t) * 3.4 * .9 + t * .3]; const [x0, y0] = f(a), [x1, y1] = f(b); const len = Math.hypot(x1 - x0, y1 - y0) + .12, an = Math.atan2(y1 - y0, x1 - x0); g.box(len, .42, .8, T.stone, { p: P((x0 + x1) / 2, (y0 + y1) / 2, .1), r: [0, s.a, an], }); }
      g.box(W + .1, H - 11.4, .9, T.stone, { p: P(0, (H + 11.4) / 2, .5), r }); g.box(W + .2, .5, 1.5, T.stone, { p: P(0, H, .2), r }); g.box(W + .1, .9, .9, T.stone, { p: P(0, .45, .9), r });
      if (this.theme === 'foundry') { for (let i = -1; i <= 1; i++) g.box(.12, 7.4, .12, 0x18181c, { p: P(i * W * .15, 3.9, .7), r }); } else { g.box(.16, 6.2, .2, T.stone, { p: P(0, 5.2, 1.1), r }); g.box(W * .6, .16, .2, T.stone, { p: P(0, 4.2, 1.1), r }); g.ring(.85, .1, 10, T.stone, { p: P(0, 8.3, 1.1), r }); }
      for (const q of [-1, 1]) g.add(new THREE.ConeGeometry(.5, 2.6, 4), T.stone, { p: P(q * W / 2, H + 1.5, .2), r });
    }
    if (dome && B.type === 'circle') { // ribs converging overhead
      const n = 10; for (let i = 0; i < n; i++) { const a = i / n * 6.2832 + .157; for (let k = 0; k < 8; k++) { const f = t => V(Math.sin(a) * (B.r + .4) * Math.cos(t * 1.5), H + Math.sin(t * 1.5) * 13, Math.cos(a) * (B.r + .4) * Math.cos(t * 1.5)); const p = f(k / 8), q = f((k + 1) / 8), d = V().subVectors(q, p), len = d.length(), m = new THREE.Object3D(); m.position.copy(p).addScaledVector(d, .5); m.lookAt(q); const e = new THREE.Euler().setFromQuaternion(m.quaternion); g.box(.7, .9, len + .25, T.stone, { p: m.position.toArray(), r: [e.x, e.y, e.z] }); } } g.ring(2.2, .5, 14, T.stone, { p: [0, H + 13, 0], r: [1.57, 0, 0] }); }
  }
  box(g, q, T) { // {x,z,w,d,h,y=0}
    const y = q.y || 0; g.box(q.w, q.h, q.d, T.stone, { p: [q.x, y + q.h / 2, q.z] }); g.box(q.w + .24, .18, q.d + .24, T.floor, { p: [q.x, y + q.h - .09, q.z] }); this.boxes.push({ x0: q.x - q.w / 2, x1: q.x + q.w / 2, z0: q.z - q.d / 2, z1: q.z + q.d / 2, y0: y, y1: y + q.h });
  }
  column(c, T) { // {x,z,r,h}
    const r = c.r || .62, h = c.h || 8.5, g = new Geo(); pillar(g, c.kind || this.L0, r, h, T);
    const m = new THREE.Mesh(g.build(), inkMaterial('static')); m.position.set(c.x, 0, c.z); m.castShadow = m.receiveShadow = true; this.g.add(m); this.cols.push({ x: c.x, z: c.z, r: r * 1.1, h, h0: h, mesh: m, pos: m.position, cut: 0 });
  }
  inside(x, z, pad = 0) { const b = this.b; return b.type === 'circle' ? Math.hypot(x, z) < b.r - pad : Math.abs(x) < b.hx - pad && Math.abs(z) < b.hz - pad; }
  ground(x, z, y) { let g = this.open && !this.inside(x, z, -.9) ? -90 : 0; for (const b of this.boxes) if (x > b.x0 && x < b.x1 && z > b.z0 && z < b.z1 && b.y1 <= y && b.y1 > g) g = b.y1; for (const c of this.cols) if (c.h < 3 && c.h > g && c.h <= y && (x - c.x) ** 2 + (z - c.z) ** 2 < c.r * c.r) g = c.h; return g; }
  collide(p, r, h) { // pushes p out, returns true if something solid was touched
    let t = false; const b = this.b;
    if (b.type === 'circle') { const d = Math.hypot(p.x, p.z), m = b.r - r; if (d > m) { p.x *= m / d; p.z *= m / d; t = true; } } else { const mx = b.hx - r, mz = b.hz - r; if (Math.abs(p.x) > mx) { p.x = clamp(p.x, -mx, mx); t = true; } if (Math.abs(p.z) > mz) { p.z = clamp(p.z, -mz, mz); t = true; } }
    for (const c of this.cols) { if (p.y > c.h - .35) continue; const dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz), m = c.r + r; if (d < m) { const k = m / (d || 1); p.x = c.x + (dx || .01) * k; p.z = c.z + dz * k; t = true; } }
    for (const q of this.boxes) { if (p.y > q.y1 - .42 || p.y + h < q.y0) continue; const cx = clamp(p.x, q.x0, q.x1), cz = clamp(p.z, q.z0, q.z1), dx = p.x - cx, dz = p.z - cz, d = Math.hypot(dx, dz); if (d >= r) continue; t = true; if (d > 1e-4) { p.x = cx + dx / d * r; p.z = cz + dz / d * r; } else { const e = [p.x - q.x0, q.x1 - p.x, p.z - q.z0, q.z1 - p.z], i = e.indexOf(Math.min(...e)); if (i === 0) p.x = q.x0 - r; else if (i === 1) p.x = q.x1 + r; else if (i === 2) p.z = q.z0 - r; else p.z = q.z1 + r; } }
    return t;
  }
  wallHit(x, y, z, r = 0, nc = false) { const b = this.b; if (y > this.wallH && r < 1) { /* over the rim */ } else if (b.type === 'circle') { const d = Math.hypot(x, z), m = b.r - .05 - r; if (d > m) { const nx = -x / d, nz = -z / d; return { x: -nx * (b.r - .05), z: -nz * (b.r - .05), nx, nz }; } } else { if (x > b.hx - r) return { x: b.hx, z, nx: -1, nz: 0 }; if (x < -b.hx + r) return { x: -b.hx, z, nx: 1, nz: 0 }; if (z > b.hz - r) return { x, z: b.hz, nx: 0, nz: -1 }; if (z < -b.hz + r) return { x, z: -b.hz, nx: 0, nz: 1 }; }
    for (const q of this.boxes) if (y < q.y1 - .1 && y > q.y0 && x > q.x0 - r && x < q.x1 + r && z > q.z0 - r && z < q.z1 + r) { const e = [x - q.x0, q.x1 - x, z - q.z0, q.z1 - z], i = e.indexOf(Math.min(...e)); return [{ x: q.x0, z, nx: -1, nz: 0 }, { x: q.x1, z, nx: 1, nz: 0 }, { x, z: q.z0, nx: 0, nz: -1 }, { x, z: q.z1, nx: 0, nz: 1 }][i]; }
    if (!nc) for (const c of this.cols) if (y < c.h) { const dx = x - c.x, dz = z - c.z, d = Math.hypot(dx, dz); if (d < c.r + r) { const nx = dx / (d || 1), nz = dz / (d || 1); return { x: c.x + nx * c.r, z: c.z + nz * c.r, nx, nz, col: c }; } } return null; }
  clearView(a, b, dt) { for (const c of this.cols) { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((c.x - a.x) * dx + (c.z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1), d = Math.hypot(a.x + dx * t - c.x, a.z + dz * t - c.z), u = c.mesh.material.userData.u.uDissolve, hid = d < c.r + .45 && c.h > 1.2; u.value = clamp(u.value + (hid ? dt * 6 : -dt * 4), 0, .78); } }
  follow(p) { this.sun.target.position.set(Math.round(p.x * 2) / 2, 0, Math.round(p.z * 2) / 2); this.sun.position.copy(this.sun.target.position).addScaledVector(this.sd, 42); }
  spot(from, min = 7, max = 20) { for (let i = 0; i < 60; i++) { const a = rnd() * 6.283, d = rr(min, max), x = from.x + Math.cos(a) * d, z = from.z + Math.sin(a) * d; if (this.inside(x, z, 2) && !this.cols.some(c => Math.hypot(c.x - x, c.z - z) < c.r + 1.2) && !this.boxes.some(b => x > b.x0 - 1 && x < b.x1 + 1 && z > b.z0 - 1 && z < b.z1 + 1)) return V(x, 0, z); } return V(rr(-4, 4), 0, rr(-4, 4)); }
}
