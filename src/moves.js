// Human motion for the kings: cut, cleaned and re-timed from captured clips (tools/blender/mocap.py, docs/CREDITS.md).
// Each frame is a pose target, not a bone rotation, so the same swing fits any body the IK can reach with.
import RAW from '../assets/models/moves.json';
import { V, clamp, lerp } from './util.js';
const C = 27, M = {}; for (const k in RAW) M[k] = { k: RAW[k].k, n: RAW[k].n, d: Float32Array.from(RAW[k].d, x => x / 1000) };
const P = { y: 0, lean: 0, twist: 0, sway: 0, h: [V(), V()], e: [V(), V()], f: [V(), V()], d: V(), toe: [0, 0] }, a = new Float32Array(C);
export function pose(name, fr) { // fractional frame, eased between neighbours
  const m = M[name], x = clamp(fr, 0, m.n - 1.001), i = Math.floor(x), t = x - i, n = m.n - 1, at = j => clamp(j, 0, n) * C, p0 = at(i - 1), p1 = at(i), p2 = at(i + 1), p3 = at(i + 2);
  for (let c = 0; c < C; c++) { const A = m.d[p0 + c], B = m.d[p1 + c], D = m.d[p2 + c], E = m.d[p3 + c]; a[c] = B + .5 * t * (D - A + t * (2 * A - 5 * B + 4 * D - E + t * (3 * (B - D) + E - A))); }
  P.y = a[0]; P.lean = a[1]; P.twist = a[2]; P.sway = a[3]; let o = 4; for (const q of [...P.h, ...P.e, ...P.f, P.d]) { q.set(a[o], a[o + 1], a[o + 2]); o += 3; } P.toe[0] = a[25]; P.toe[1] = a[26]; return P;
}
// s: 0 start, 1 end of the wind-up, 2 impact, 3 settled
export const keyed = (name, s) => { const k = M[name].k, i = Math.min(2, Math.floor(s)); return pose(name, lerp(k[i], k[i + 1], clamp(s - i, 0, 1))); };
export const cycle = (name, u) => pose(name, (u - Math.floor(u)) * (M[name].n - 1));
export const length = name => M[name].n;
