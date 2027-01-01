// Every enemy part with the same geometry goes out in one draw call. The parts stay normal meshes (so they can be sliced),
// they are just never rendered one by one.
import * as THREE from 'three';
import { inkMaterial } from './ink.js';

export class Batch {
  constructor(scene) { this.scene = scene; this.mat = inkMaterial('body', { inst: true }); this.map = new Map(); }
  slot(geo) {
    let s = this.map.get(geo); if (!s) this.map.set(geo, s = { cap: 0, n: 0, mesh: null, geo }); return s;
  }
  grow(s) {
    const cap = Math.max(16, s.cap * 2), g = new THREE.BufferGeometry(); for (const k in s.geo.attributes) g.setAttribute(k, s.geo.attributes[k]);
    const A = new THREE.InstancedBufferAttribute(new Float32Array(cap * 4), 4), G = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3); A.setUsage(THREE.DynamicDrawUsage); G.setUsage(THREE.DynamicDrawUsage); g.setAttribute('iA', A); g.setAttribute('iG', G);
    const m = new THREE.InstancedMesh(g, this.mat, cap); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = true;
    if (s.mesh) { m.instanceMatrix.array.set(s.mesh.instanceMatrix.array); A.array.set(s.A.array); G.array.set(s.G.array); this.scene.remove(s.mesh); s.mesh.dispose(); }
    s.mesh = m; s.A = A; s.G = G; s.cap = cap; this.scene.add(m);
  }
  update(enemies) {
    for (const s of this.map.values()) s.n = 0;
    for (const e of enemies) {
      if (e.dead) continue; e.root.updateMatrixWorld(true);
      for (const p of e.parts) {
        const m = p.mesh; if (p.gone || !m.visible) continue; const s = this.slot(m.geometry); if (s.n >= s.cap) this.grow(s); const i = s.n++, u = m.material.userData.u, g = u.uGlow.value, a = i * 4, b = i * 3;
        s.mesh.instanceMatrix.array.set(m.matrixWorld.elements, i * 16); s.A.array[a] = u.uBlood.value; s.A.array[a + 1] = u.uFlash.value; s.A.array[a + 2] = u.uDissolve.value; s.A.array[a + 3] = u.uHs.value; s.G.array[b] = g.r; s.G.array[b + 1] = g.g; s.G.array[b + 2] = g.b;
      }
    }
    for (const s of this.map.values()) if (s.mesh) { s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (s.n) for (const q of [s.mesh.instanceMatrix, s.A, s.G]) { q.clearUpdateRanges(); q.addUpdateRange(0, s.n * q.itemSize); q.needsUpdate = true; } }
  }
}
