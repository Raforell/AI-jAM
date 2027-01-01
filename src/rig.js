import * as THREE from 'three';
import { V } from './util.js';
const x = V(), y = V(), z = V(), d = V(), k = V(), m = new THREE.Matrix4();
// orient a limb modelled along -Y so it runs a->b with its front (-Z) toward pole
export function aim(mesh, a, b, pole) {
  y.subVectors(a, b); const l = y.length() || 1e-5; y.multiplyScalar(1 / l);
  z.copy(pole).multiplyScalar(-1); z.addScaledVector(y, -z.dot(y)); if (z.lengthSq() < 1e-6) z.set(1, 0, 0).addScaledVector(y, -y.x); z.normalize();
  x.crossVectors(y, z); m.makeBasis(x, y, z); mesh.quaternion.setFromRotationMatrix(m); mesh.position.copy(a);
}
// two-bone IK in the parent's space. out receives the joint position
export function limb(up, lo, a, b, l1, l2, pole, out = k) {
  d.subVectors(b, a); let L = d.length(); const mx = (l1 + l2) * .999;
  if (L > mx) { d.multiplyScalar(mx / L); b = b.clone().copy(a).add(d); L = mx; }
  d.multiplyScalar(1 / (L || 1)); const c = (l1 * l1 + L * L - l2 * l2) / (2 * L || 1), h = Math.sqrt(Math.max(0, l1 * l1 - c * c));
  const p = V().copy(pole).addScaledVector(d, -pole.dot(d)).normalize();
  out.copy(a).addScaledVector(d, c).addScaledVector(p, h); const j = out.clone(); aim(up, a, j, pole); aim(lo, j, b, pole); return b;
}
