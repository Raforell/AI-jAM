// Corpses, severed limbs and marble chunks: rigid-ish bodies that can be cut again and again.
import * as THREE from 'three';
import { V, rnd, rr, clamp } from './util.js';
import { sliceArrays, toArrays, toGeometry, bake, merge } from './slice.js';
import { inkMaterial } from './ink.js';

const DIRS = []; for (let x = -1; x <= 1; x++) for (let y = -1; y <= 1; y++) for (let z = -1; z <= 1; z++) if (x || y || z) DIRS.push(new THREE.Vector3(x, y, z).normalize());
const tv = V(), tw = V(), tr = V(), q = new THREE.Quaternion();

export class Gore {
  constructor(scene, blood, hooks) {
    this.scene = scene; this.blood = blood; this.hooks = hooks; this.list = []; this.max = 90;
    this.flesh = inkMaterial('body', { blood: .22 }); this.stone = inkMaterial('body');
  }
  clear() { for (const b of this.list) this.kill(b); this.list.length = 0; }
  kill(b) { this.scene.remove(b.mesh); b.mesh.geometry.dispose(); b.dead = true; }
  // arrays in world space
  spawn(arr, vel, ang, o = {}) {
    if (arr.m.length < 9) return null;
    const p = arr.p, n = p.length / 3, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9];
    for (let i = 0; i < p.length; i++) { const k = i % 3; if (p[i] < lo[k]) lo[k] = p[i]; if (p[i] > hi[k]) hi[k] = p[i]; }
    const c = [0, 1, 2].map(k => (lo[k] + hi[k]) / 2), P = new Float32Array(p.length); for (let i = 0; i < p.length; i++) P[i] = p[i] - c[i % 3];
    const ext = [0, 1, 2].map(k => hi[k] - lo[k]), size = Math.hypot(...ext) / 2;
    if (size < .07) return null;
    const st = Math.max(1, Math.floor(n / 160)); const pts = DIRS.map(d => { let b = -1e9, bi = 0; for (let i = 0; i < n; i += st) { const s = P[i * 3] * d.x + P[i * 3 + 1] * d.y + P[i * 3 + 2] * d.z; if (s > b) { b = s; bi = i; } } return V(P[bi * 3], P[bi * 3 + 1], P[bi * 3 + 2]); });
    const seen = new Set(), sup = pts.filter(v => { const k = v.toArray().map(x => x.toFixed(2)).join(); if (seen.has(k)) return false; seen.add(k); return true; });
    const mesh = new THREE.Mesh(toGeometry({ p: P, n: arr.n, c: arr.c, m: arr.m }), o.stone ? this.stone : this.flesh);
    mesh.position.set(...c); mesh.castShadow = true; mesh.receiveShadow = true; this.scene.add(mesh);
    const b = { mesh, v: vel.clone(), w: ang.clone(), sup, size, vol: ext[0] * ext[1] * ext[2], t: 0, rest: 0, stone: !!o.stone, bleed: o.stone ? 0 : (o.bleed ?? 1), cap: o.cap ? V(o.cap[0] - c[0], o.cap[1] - c[1], o.cap[2] - c[2]) : null, capN: o.capN ? o.capN.clone() : null, heavy: !!o.heavy, gen: o.gen || 0, hitSet: new Set(), dripT: 0, grace: o.grace ?? .1, tag: o.tag };
    this.list.push(b);
    if (this.list.length > this.max) { const k = this.list.findIndex(x => x.rest > 0 || x.t > 3); const old = this.list.splice(k < 0 ? 0 : k, 1)[0]; this.kill(old); }
    return b;
  }
  // cut a living thing apart. parts: [{mesh, parent, joint:Vector3 world}], plane through `at` with normal n
  dismember(parts, n, at, push, o = {}) {
    const w = n.dot(at), sides = [[], []], cap = [null, null]; let area = 0;
    for (let i = 0; i < parts.length; i++) {
      const m = parts[i].mesh; if (!m.visible || parts[i].gone) continue; m.updateWorldMatrix(true, false);
      const r = sliceArrays(bake(m), n.x, n.y, n.z, w, o.stone);
      if (r.a.m.length) sides[0].push({ i, s: r.a }); if (r.b.m.length) sides[1].push({ i, s: r.b });
      if (r.capArea > area) { area = r.capArea; cap[0] = cap[1] = r.capCenter; }
    }
    const out = [];
    sides.forEach((list, sd) => {
      const sg = sd ? -1 : 1, id = new Map(list.map((e, k) => [e.i, k])), root = list.map((_, k) => k), find = k => root[k] === k ? k : (root[k] = find(root[k]));
      for (const e of list) { const pr = parts[e.i].parent; if (pr == null || !id.has(pr)) continue; const jt = parts[e.i].joint; if (!jt || (n.dot(jt) - w) * sg > -.06) root[find(id.get(e.i))] = find(id.get(pr)); }
      const grp = new Map(); list.forEach((e, k) => { const r = find(k); grp.has(r) ? grp.get(r).push(e.s) : grp.set(r, [e.s]); });
      for (const g of grp.values()) {
        tv.copy(n).multiplyScalar(sg * rr(1.6, 3.4) * (o.force ?? 1)); tv.add(push).addScaledVector(V(rr(-1, 1), rr(.5, 2), rr(-1, 1)), .8 * (o.calm ?? 1));
        if (sg * n.y > .3) tv.y += 2.5 * (o.calm ?? 1);
        const b = this.spawn(merge(g), tv, V(rr(-1, 1), rr(-1, 1), rr(-1, 1)).multiplyScalar(5 * (o.calm ?? 1)).addScaledVector(tw.copy(n).cross(push).normalize(), sg * -3 * (o.calm ?? 1)), { ...o, cap: cap[sd], capN: tr.copy(n).multiplyScalar(-sg) });
        if (b) out.push(b);
      }
    });
    return { bodies: out, area, center: cap[0] };
  }
  sever(part, vel, o = {}) { const m = part.mesh; m.updateWorldMatrix(true, false); const a = bake(m); part.gone = true; m.visible = false; return this.spawn(a, vel, V(rr(-9, 9), rr(-9, 9), rr(-9, 9)), { bleed: 1.2, cap: part.joint ? part.joint.toArray() : null, ...o }); }
  reslice(b, n, at, push) {
    b.mesh.updateWorldMatrix(true, false); const arr = bake(b.mesh); let w = n.dot(at); const c = n.dot(b.mesh.position); w = clamp(w, c - b.size * .45, c + b.size * .45);
    const r = sliceArrays(arr, n.x, n.y, n.z, w, b.stone); if (!r.a.m.length || !r.b.m.length) return false;
    const i = this.list.indexOf(b); if (i >= 0) this.list.splice(i, 1); this.kill(b);
    for (const [s, sg] of [[r.a, 1], [r.b, -1]]) this.spawn(s, tv.copy(b.v).multiplyScalar(.4).addScaledVector(n, sg * rr(1.5, 3.5)).add(push).add(tw.set(0, rr(2, 4.5), 0)), V(rr(-9, 9), rr(-9, 9), rr(-9, 9)), { stone: b.stone, gen: b.gen + 1, bleed: .7, cap: r.capCenter, capN: tr.copy(n).multiplyScalar(-sg), grace: .12 });
    return true;
  }
  update(dt, world) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i], m = b.mesh; b.t += dt;
      if (b.bleed > 0 && b.cap) {
        b.bleed -= dt * .55; b.dripT -= dt;
        if (b.dripT <= 0 && b.rest < .2) { b.dripT = .03; tv.copy(b.cap).applyQuaternion(m.quaternion).add(m.position); const nn = tw.copy(b.capN || tv.set(0, 1, 0)).applyQuaternion(m.quaternion); tv.copy(b.cap).applyQuaternion(m.quaternion).add(m.position);
          for (let k = 0; k < 2; k++) { const s = b.bleed * rr(1.5, 5.5); this.blood.drop(tv.x, tv.y, tv.z, nn.x * s + b.v.x * .5 + rr(-.8, .8), nn.y * s + b.v.y * .5 + rr(0, 2), nn.z * s + b.v.z * .5 + rr(-.8, .8), rr(.03, .1), rnd() < .5 ? 1 : 0); } }
      }
      if (b.rest > .5) { if (b.t > 45) { m.position.y -= dt * .4; if (b.t > 48) { this.kill(b); this.list.splice(i, 1); } } continue; }
      b.v.y -= 22 * dt; m.position.addScaledVector(b.v, dt); if (m.position.y < -40) { this.kill(b); this.list.splice(i, 1); continue; }
      const a = b.w.length(); if (a > 1e-4) { if (a > 22) b.w.multiplyScalar(22 / a); q.setFromAxisAngle(tv.copy(b.w).normalize(), Math.min(a, 22) * dt); m.quaternion.premultiply(q); }
      const h = world.wallHit(m.position.x, m.position.y, m.position.z, b.size * .4);
      if (h) { m.position.x = h.x + h.nx * b.size * .4; m.position.z = h.z + h.nz * b.size * .4; const vn = b.v.x * h.nx + b.v.z * h.nz; if (vn < 0) { b.v.x -= 1.4 * vn * h.nx; b.v.z -= 1.4 * vn * h.nz; if (!b.stone && vn < -4) { this.blood.wallSplat(h.x, m.position.y, h.z, h.nx, h.nz, b.size * rr(1.6, 2.6)); this.hooks.gib?.(m.position, b); } } }
      if (m.position.y - b.size < 6) {
        let deep = 0, imp = 0;
        for (const s of b.sup) {
          tr.copy(s).applyQuaternion(m.quaternion); const gx = m.position.x + tr.x, gz = m.position.z + tr.z, gy = world.ground(gx, gz, m.position.y + .5), pen = gy - (m.position.y + tr.y);
          if (pen > 0) {
            deep = Math.max(deep, pen); tv.copy(b.w).cross(tr).add(b.v); // contact velocity
            if (tv.y < 0) {
              const I = b.size * b.size * .32, rn = tw.crossVectors(tr, V(0, 1, 0)); const j = -tv.y * (tv.y < -3 ? 1.28 : 1) / (1 + rn.lengthSq() / I); imp = Math.max(imp, j);
              b.v.y += j; b.w.addScaledVector(rn, j / I);
              const ft = Math.min(.55 * j + .04, Math.hypot(tv.x, tv.z)), fl = Math.hypot(tv.x, tv.z) || 1, fx = -tv.x / fl * ft, fz = -tv.z / fl * ft; b.v.x += fx * .6; b.v.z += fz * .6; b.w.addScaledVector(tw.crossVectors(tr, tv.set(fx, 0, fz)), .6 / I);
            }
          }
        }
        if (deep > 0) {
          m.position.y += deep * .8; b.w.multiplyScalar(1 - Math.min(1, dt * 5)); b.v.x *= 1 - dt * 3; b.v.z *= 1 - dt * 3;
          if (imp > 3) { this.hooks.land?.(m.position, b, imp); if (!b.stone) this.blood.stamp(m.position.x, m.position.z, b.size * rr(1.6, 2.6), { wet: .6 }); }
          if (b.v.lengthSq() < .35 && b.w.lengthSq() < .9) b.rest += dt; else b.rest = 0; m.castShadow = b.rest < .5 || b.size > .8;
        }
      }
    }
  }
}
