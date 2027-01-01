// Reads what tools/blender/bosses.py wrote: closed skins with normals and colour ids.
import * as THREE from 'three';
import bin from '../assets/models/bosses.bin';
import { bufferGeo } from './geo.js';

const dv = new DataView(bin.buffer, bin.byteOffset, bin.byteLength), hl = dv.getUint32(0, true), head = JSON.parse(new TextDecoder().decode(bin.subarray(4, 4 + hl))), base = 4 + hl;
const pal = head.pal.map(c => new THREE.Color(c)), cache = {};
export const SWORDS = head.sw; // stuck in GORGE's back: [x, y, z, dx, dy, dz, length]
export const model = name => cache[name] ||= (() => {
  const [, tris, max, off] = head.parts.find(p => p[0] === name), n = tris * 3, p = new Float32Array(n * 3), N = new Float32Array(n * 3), c = new Float32Array(n * 3); let o = base + off;
  for (let i = 0; i < n * 3; i++, o += 2) p[i] = dv.getInt16(o, true) / 32767 * max;
  for (let i = 0; i < n * 3; i++, o++) N[i] = dv.getInt8(o) / 127;
  for (let t = 0; t < tris; t++, o++) { const id = dv.getUint8(o), q = pal[id], b = head.pal[id] === 0xffffff && name[0] === 'w' ? 1.55 : 1; /* WHITE DEATH is whiter than white: he has to burn against his own sky */ for (let k = 0; k < 3; k++) { const j = (t * 3 + k) * 3; c[j] = q.r * b; c[j + 1] = q.g * b; c[j + 2] = q.b * b; } }
  return bufferGeo(p, N, c, new Float32Array(n));
})();
