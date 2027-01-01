// Real mesh slicing: splits a closed triangle soup by a plane and caps both halves with meat.
import * as THREE from 'three';
import { bufferGeo } from './geo.js';

const side = () => ({ p: [], n: [], c: [], m: [] });
const put = (o, v) => { o.p.push(v[0], v[1], v[2]); o.n.push(v[3], v[4], v[5]); o.c.push(v[6], v[7], v[8]); o.m.push(v[9]); };
const mix = (a, b, t) => { const r = new Array(10); for (let i = 0; i < 10; i++) r[i] = a[i] + (b[i] - a[i]) * t; return r; };

// arrays {p,n,c,m}; plane: unit normal (nx,ny,nz), offset w, dist = n.p - w. Returns {a,b,capArea,capCenter} (a: positive side)
export function sliceArrays(src, nx, ny, nz, w, stone = false) {
  const A = side(), B = side(), segs = [];
  const { p, n, c, m } = src;
  const tri = [null, null, null], d = [0, 0, 0];
  for (let i = 0; i < m.length; i += 3) {
    for (let k = 0; k < 3; k++) {
      const j = (i + k) * 3;
      let q = p[j] * nx + p[j + 1] * ny + p[j + 2] * nz - w;
      if (q > -1e-5 && q < 1e-5) q = 1e-5;
      d[k] = q;
      tri[k] = [p[j], p[j + 1], p[j + 2], n[j], n[j + 1], n[j + 2], c[j], c[j + 1], c[j + 2], m[i + k]];
    }
    const pos = (d[0] > 0) + (d[1] > 0) + (d[2] > 0);
    if (pos === 3) { put(A, tri[0]); put(A, tri[1]); put(A, tri[2]); continue; }
    if (pos === 0) { put(B, tri[0]); put(B, tri[1]); put(B, tri[2]); continue; }
    const lone = pos === 1 ? d.findIndex(x => x > 0) : d.findIndex(x => x < 0);
    const a = tri[lone], b = tri[(lone + 1) % 3], e = tri[(lone + 2) % 3];
    const ab = mix(a, b, d[lone] / (d[lone] - d[(lone + 1) % 3])), ae = mix(a, e, d[lone] / (d[lone] - d[(lone + 2) % 3]));
    const L = pos === 1 ? A : B, R = pos === 1 ? B : A;
    put(L, a); put(L, ab); put(L, ae);
    put(R, ab); put(R, b); put(R, e); put(R, ab); put(R, e); put(R, ae);
    segs.push([ab, ae]);
  }
  let capArea = 0; const cc = [0, 0, 0];
  for (const loop of loops(segs)) {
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
      put(B, P(ctr, 1, mc)); put(B, P(f, 1, me)); put(B, P(h, 1, me));
      put(A, P(ctr, -1, mc)); put(A, P(h, -1, me)); put(A, P(f, -1, me));
    }
  }
  if (capArea > 0) { cc[0] /= capArea; cc[1] /= capArea; cc[2] /= capArea; }
  return { a: A, b: B, capArea, capCenter: cc };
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
