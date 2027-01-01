// Real mesh slicing: splits a closed triangle soup by a plane and caps both halves with meat.
import * as THREE from 'three';
import { bufferGeo } from './geo.js';

// growable flat buffers, reused between cuts: no garbage while slicing
class Side {
  constructor() { this.cap = 6000; this.n = 0; this.p = new Float32Array(this.cap * 3); this.N = new Float32Array(this.cap * 3); this.c = new Float32Array(this.cap * 3); this.m = new Float32Array(this.cap); }
  room(k) { if (this.n + k <= this.cap) return; this.cap = Math.max(this.cap * 2, this.n + k); for (const [f, w] of [['p', 3], ['N', 3], ['c', 3], ['m', 1]]) { const a = new Float32Array(this.cap * w); a.set(this[f]); this[f] = a; } }
  copy(s, v) { const i = this.n++ * 3, j = v * 3; this.p[i] = s.p[j]; this.p[i + 1] = s.p[j + 1]; this.p[i + 2] = s.p[j + 2]; this.N[i] = s.n[j]; this.N[i + 1] = s.n[j + 1]; this.N[i + 2] = s.n[j + 2]; this.c[i] = s.c[j]; this.c[i + 1] = s.c[j + 1]; this.c[i + 2] = s.c[j + 2]; this.m[this.n - 1] = s.m[v]; }
  put(v) { const i = this.n++ * 3; for (let k = 0; k < 3; k++) { this.p[i + k] = v[k]; this.N[i + k] = v[3 + k]; this.c[i + k] = v[6 + k]; } this.m[this.n - 1] = v[9]; }
  out() { const n = this.n; return { p: this.p.slice(0, n * 3), n: this.N.slice(0, n * 3), c: this.c.slice(0, n * 3), m: this.m.slice(0, n) }; }
}
const A = new Side(), B = new Side();
const lerpV = (s, a, b, t) => { const r = new Array(10), i = a * 3, j = b * 3; for (let k = 0; k < 3; k++) { r[k] = s.p[i + k] + (s.p[j + k] - s.p[i + k]) * t; r[3 + k] = s.n[i + k] + (s.n[j + k] - s.n[i + k]) * t; r[6 + k] = s.c[i + k] + (s.c[j + k] - s.c[i + k]) * t; } r[9] = s.m[a] + (s.m[b] - s.m[a]) * t; return r; };
const EMPTY = { p: new Float32Array(0), n: new Float32Array(0), c: new Float32Array(0), m: new Float32Array(0) };

// arrays {p,n,c,m}; plane: unit normal (nx,ny,nz), offset w, dist = n.p - w. Returns {a,b,capArea,capCenter} (a: positive side)
export function sliceArrays(src, nx, ny, nz, w, stone = false) {
  const p = src.p, n = src.m.length, dist = new Float32Array(n); let lo = 1e9, hi = -1e9;
  for (let i = 0, j = 0; i < n; i++, j += 3) { let q = p[j] * nx + p[j + 1] * ny + p[j + 2] * nz - w; if (q > -1e-5 && q < 1e-5) q = 1e-5; dist[i] = q; if (q < lo) lo = q; if (q > hi) hi = q; }
  if (lo > 0) return { a: src, b: EMPTY, capArea: 0, capCenter: [0, 0, 0] }; if (hi < 0) return { a: EMPTY, b: src, capArea: 0, capCenter: [0, 0, 0] }; // most parts are never touched
  A.n = B.n = 0; A.room(n * 3); B.room(n * 3); const segs = [];
  for (let i = 0; i < n; i += 3) {
    const d0 = dist[i], d1 = dist[i + 1], d2 = dist[i + 2], pos = (d0 > 0) + (d1 > 0) + (d2 > 0);
    if (pos === 3) { A.copy(src, i); A.copy(src, i + 1); A.copy(src, i + 2); continue; }
    if (pos === 0) { B.copy(src, i); B.copy(src, i + 1); B.copy(src, i + 2); continue; }
    const one = pos === 1, k = (d0 > 0) === one ? 0 : (d1 > 0) === one ? 1 : 2, a = i + k, b = i + (k + 1) % 3, e = i + (k + 2) % 3;
    const ab = lerpV(src, a, b, dist[a] / (dist[a] - dist[b])), ae = lerpV(src, a, e, dist[a] / (dist[a] - dist[e])), L = one ? A : B, R = one ? B : A;
    L.copy(src, a); L.put(ab); L.put(ae); R.put(ab); R.copy(src, b); R.copy(src, e); R.put(ab); R.copy(src, e); R.put(ae); segs.push([ab, ae]);
  }
  let capArea = 0; const cc = [0, 0, 0];
  const L2 = loops(segs); let need = 0; for (const l of L2) need += l.length * 3; A.room(need); B.room(need);
  for (const loop of L2) {
    let x = 0, y = 0, z = 0, r = 0, g = 0, b = 0;
    for (const v of loop) { x += v[0]; y += v[1]; z += v[2]; r += v[6]; g += v[7]; b += v[8]; }
    const k = 1 / loop.length; x *= k; y *= k; z *= k; r *= k; g *= k; b *= k;
    const mc = stone ? 0 : 1, me = stone ? 0 : 2;
    for (let i = 0; i < loop.length; i++) {
      const u = loop[i], v = loop[(i + 1) % loop.length];
      const ax = u[0] - x, ay = u[1] - y, az = u[2] - z, bx = v[0] - x, by = v[1] - y, bz = v[2] - z;
      const s = (ay * bz - az * by) * nx + (az * bx - ax * bz) * ny + (ax * by - ay * bx) * nz;
      const ar = Math.abs(s) / 2; capArea += ar; cc[0] += x * ar; cc[1] += y * ar; cc[2] += z * ar;
      const [f, h] = s > 0 ? [u, v] : [v, u]; // (centre, f, h) winds toward +n
      const P = (q, sg, mm) => [q[0], q[1], q[2], nx * sg, ny * sg, nz * sg, r, g, b, mm], ctr = [x, y, z];
      B.put(P(ctr, 1, mc)); B.put(P(f, 1, me)); B.put(P(h, 1, me));
      A.put(P(ctr, -1, mc)); A.put(P(h, -1, me)); A.put(P(f, -1, me));
    }
  }
  if (capArea > 0) { cc[0] /= capArea; cc[1] /= capArea; cc[2] /= capArea; }
  return { a: A.out(), b: B.out(), capArea, capCenter: cc };
}

function loops(segs) {
  const key = v => `${Math.round(v[0] * 2e3)},${Math.round(v[1] * 2e3)},${Math.round(v[2] * 2e3)}`;
  const at = new Map(), out = [], used = new Uint8Array(segs.length);
  segs.forEach((s, i) => { for (const e of s) { const k = key(e); const l = at.get(k); l ? l.push(i) : at.set(k, [i]); } });
  for (let i = 0; i < segs.length; i++) {
    if (used[i]) continue;
    used[i] = 1;
    const loop = [segs[i][0]]; let end = segs[i][1];
    for (;;) {
      const k = key(end), nxt = (at.get(k) || []).find(j => !used[j]);
      loop.push(end);
      if (nxt === undefined) break;
      used[nxt] = 1;
      end = key(segs[nxt][0]) === k ? segs[nxt][1] : segs[nxt][0];
    }
    if (loop.length > 2) out.push(loop);
  }
  return out;
}

export const toArrays = (g) => ({ p: g.attributes.position.array, n: g.attributes.normal.array, c: g.attributes.color.array, m: g.attributes.meat.array });
export const toGeometry = (s) => bufferGeo(s.p, s.n, s.c, s.m);

const nm = new THREE.Matrix3();
export function bake(mesh) { // geometry arrays in world space
  const s = toArrays(mesh.geometry), e = mesh.matrixWorld.elements, q = nm.getNormalMatrix(mesh.matrixWorld).elements;
  const p = new Float32Array(s.p.length), n = new Float32Array(s.n.length);
  for (let i = 0; i < p.length; i += 3) {
    const x = s.p[i], y = s.p[i + 1], z = s.p[i + 2], a = s.n[i], b = s.n[i + 1], c = s.n[i + 2];
    p[i] = e[0] * x + e[4] * y + e[8] * z + e[12]; p[i + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; p[i + 2] = e[2] * x + e[6] * y + e[10] * z + e[14];
    const nx = q[0] * a + q[3] * b + q[6] * c, ny = q[1] * a + q[4] * b + q[7] * c, nz = q[2] * a + q[5] * b + q[8] * c, l = 1 / (Math.hypot(nx, ny, nz) || 1);
    n[i] = nx * l; n[i + 1] = ny * l; n[i + 2] = nz * l;
  }
  return { p, n, c: s.c, m: s.m };
}
export function merge(list) {
  let t = 0; for (const s of list) t += s.m.length;
  const o = { p: new Float32Array(t * 3), n: new Float32Array(t * 3), c: new Float32Array(t * 3), m: new Float32Array(t) };
  let k = 0; for (const s of list) { o.p.set(s.p, k * 3); o.n.set(s.n, k * 3); o.c.set(s.c, k * 3); o.m.set(s.m, k); k += s.m.length; }
  return o;
}
