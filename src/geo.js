// Every sliceable thing in the game is a closed, non-indexed mesh with position/normal/color/meat.
import * as THREE from 'three';
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), C = new THREE.Color();

export const bufferGeo = (pos, nor, col, meat) => {
  const g = new THREE.BufferGeometry(), F = a => a instanceof Float32Array ? a : new Float32Array(a);
  g.setAttribute('position', new THREE.BufferAttribute(F(pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(F(nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(F(col), 3));
  g.setAttribute('meat', new THREE.BufferAttribute(F(meat), 1));
  return g;
};

export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; this.m = []; }
  // o: {p:[x,y,z], r:[x,y,z], s:number|[x,y,z], jitter, smooth}
  add(src, color = 0xffffff, o = {}) {
    let g = src.index ? src.toNonIndexed() : src.clone();
    const s = o.s === undefined ? [1, 1, 1] : Array.isArray(o.s) ? o.s : [o.s, o.s, o.s];
    M.compose(new THREE.Vector3(...(o.p || [0, 0, 0])), Q.setFromEuler(E.set(...(o.r || [0, 0, 0]))), new THREE.Vector3(...s));
    g.applyMatrix4(M);
    if (!o.smooth) g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array;
    C.set(color);
    for (let i = 0; i < P.length; i += 3) {
      this.p.push(P[i], P[i + 1], P[i + 2]); this.n.push(N[i], N[i + 1], N[i + 2]);
      this.c.push(C.r, C.g, C.b); this.m.push(o.meat || 0);
    }
    return this;
  }
  box(w, h, d, color, o = {}) {
    const g = new THREE.BoxGeometry(w, h, d).toNonIndexed(), P = g.attributes.position;
    const tx = o.tx ?? 1, tz = o.tz ?? tx; // taper of the top face
    if (tx !== 1 || tz !== 1) for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) P.setXYZ(i, P.getX(i) * tx, P.getY(i), P.getZ(i) * tz);
    return this.add(g, color, o);
  }
  cyl(rt, rb, h, seg, color, o) { return this.add(new THREE.CylinderGeometry(rt, rb, h, seg), color, o); }
  cone(r, h, seg, color, o) { return this.add(new THREE.ConeGeometry(r, h, seg), color, o); }
  ball(r, detail, color, o) { return this.add(new THREE.IcosahedronGeometry(r, detail), color, o); }
  ring(r, t, seg, color, o) { return this.add(new THREE.TorusGeometry(r, t, 5, seg), color, o); }
  lathe(pts, seg, color, o) { return this.add(new THREE.LatheGeometry(pts.map(q => new THREE.Vector2(q[0], q[1])), seg), color, o); }
  // cone growing out of `base` along `dir`, sunk a little so it never floats
  spike(base, dir, r, h, seg, color) { const d = new THREE.Vector3(...dir).normalize(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)); return this.cone(r, h, seg, color, { p: [0, 1, 2].map(i => base[i] + d.getComponent(i) * h * .42), r: [e.x, e.y, e.z] }); }
  // flat plate extruded from a 2D outline
  plate(pts, depth, color, o) {
    const sh = new THREE.Shape(pts.map(q => new THREE.Vector2(q[0], q[1])));
    const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false }); g.translate(0, 0, -depth / 2);
    return this.add(g, color, o);
  }
  build() { return bufferGeo(this.p, this.n, this.c, this.m); }
}
