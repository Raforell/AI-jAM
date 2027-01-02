import * as THREE from 'three';
import { Geo } from './geo.js';
import { inkMaterial } from './ink.js';
import { V } from './util.js';
import { aim, limb } from './rig.js';
const ST = 0x4b4f5a, DK = 0x23252c, LT = 0x9aa0ac, LE = 0x2b2422, BL = 0xdde1e8, MAIL = 0x33353c;

export function swordGeo() { // blade points +Y, origin at the guard
  const g = new Geo();
  g.plate([[-.14, .1], [.14, .1], [.155, .4], [.14, 1.7], [.135, 1.86], [0, 2.22], [-.135, 1.86], [-.14, 1.7], [-.155, .4]], .034, BL);
  g.plate([[-.16, .36], [.16, .36], [.27, .54], [.13, .47], [-.13, .47], [-.27, .54]], .04, LT); // parrying hooks
  g.box(.06, 1.25, .05, 0x70757f, { p: [0, 1.08, 0] }); g.box(.16, .3, .05, LE, { p: [0, .22, 0] });
  g.box(.62, .07, .085, ST, { p: [0, .05, 0] }); g.box(.07, .15, .1, LT, { p: [.31, .07, 0], r: [0, 0, -.35] }); g.box(.07, .15, .1, LT, { p: [-.31, .07, 0], r: [0, 0, .35] });
  g.cyl(.026, .03, .56, 7, LE, { p: [0, -.27, 0] }); for (let i = 0; i < 4; i++) g.cyl(.036, .036, .025, 7, DK, { p: [0, -.08 - i * .125, 0] });
  g.ball(.065, 0, LT, { p: [0, -.59, 0] }); return g.build();
}
const plates = { };
function parts() {
  if (plates.t) return plates; const G = f => { const g = new Geo(); f(g); return g.build(); };
  plates.hips = G(g => { g.box(.34, .2, .24, MAIL, { p: [0, 0, 0] }); g.box(.38, .07, .28, LE, { p: [0, .1, 0] }); g.box(.1, .08, .05, LT, { p: [0, .1, -.15] });
    for (const s of [-1, 1]) { g.box(.19, .26, .04, ST, { p: [s * .11, -.13, -.15], r: [.22, 0, s * .06] }); g.box(.04, .27, .22, ST, { p: [s * .21, -.12, 0], r: [0, 0, s * .22] }); g.box(.19, .24, .04, DK, { p: [s * .11, -.12, .15], r: [-.2, 0, 0] }); }
    g.box(.13, .5, .02, 0xe6e3dc, { p: [0, -.24, -.17], r: [.08, 0, 0] }); });
  plates.t = G(g => { g.box(.36, .2, .22, MAIL, { p: [0, .12, 0] }); g.box(.46, .4, .33, ST, { p: [0, .38, 0], tx: 1.22, tz: 1 }); g.box(.06, .34, .05, LT, { p: [0, .36, -.15] }); g.box(.46, .05, .31, LT, { p: [0, .2, 0] }); g.cyl(.15, .24, .12, 8, DK, { p: [0, .62, 0] }); });
  plates.head = G(g => { // great helm: flat crown, keeled face plate, cross of brass-less steel
    g.cyl(.165, .185, .16, 12, ST, { p: [0, .2, 0], s: [.95, 1, 1.08] }); g.cyl(.135, .165, .045, 12, LT, { p: [0, .3, 0], s: [.95, 1, 1.08] }); g.cyl(.185, .15, .2, 12, ST, { p: [0, .03, .005], s: [.95, 1, 1.05] });
    g.plate([[-.15, -.09], [0, -.15], [.15, -.09], [.165, .1], [-.165, .1]], .06, LT, { p: [0, .02, -.175], r: [.1, 0, 0] }); g.box(.34, .03, .12, 0x010102, { p: [0, .145, -.14] }); g.box(.035, .42, .05, 0xc9ced8, { p: [0, .09, -.2] }); g.box(.36, .026, .05, 0xc9ced8, { p: [0, .172, -.172] }); g.box(.36, .026, .05, 0xc9ced8, { p: [0, .116, -.178] });
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) for (let k = 0; k < 2; k++) g.box(.014, .02, .03, 0x010102, { p: [s * (.05 + k * .04), .05 - i * .032, -.202] }); });
  plates.paul = G(g => { g.ball(.215, 1, ST, { s: [1.05, .82, 1.1], p: [0, .02, 0] }); g.cyl(.2, .235, .06, 10, LT, { p: [0, -.02, 0] }); g.cyl(.17, .205, .09, 10, ST, { p: [0, -.1, 0] }); g.cyl(.15, .178, .08, 10, ST, { p: [0, -.17, 0] }); g.box(.035, .2, .34, LT, { p: [-.02, .14, 0] }); });
  plates.ua = G(g => { g.cyl(.072, .066, .3, 7, MAIL, { p: [0, -.15, 0] }); g.cyl(.085, .08, .12, 7, ST, { p: [0, -.16, 0] }); });
  plates.la = G(g => { g.ball(.082, 0, LT); g.cyl(.07, .085, .27, 7, ST, { p: [0, -.17, 0] }); g.cyl(.1, .085, .06, 7, LT, { p: [0, -.25, 0] }); g.box(.11, .12, .13, DK, { p: [0, -.34, 0] }); g.box(.12, .05, .14, LT, { p: [0, -.31, 0] }); });
  plates.ul = G(g => { g.cyl(.105, .085, .42, 7, MAIL, { p: [0, -.21, 0] }); g.box(.17, .3, .16, ST, { p: [0, -.19, -.02], tx: 1.15 }); });
  plates.ll = G(g => { g.ball(.1, 0, LT, { p: [0, 0, -.03] }); g.cyl(.095, .075, .38, 7, ST, { p: [0, -.22, 0] }); g.box(.03, .3, .05, LT, { p: [0, -.2, -.09] }); });
  plates.foot = G(g => { g.box(.12, .09, .28, ST, { p: [0, .045, -.06], tx: .8, tz: .75 }); g.box(.125, .035, .3, DK, { p: [0, .017, -.06] }); });
  return plates;
}
const L1 = .31, L2 = .36, T1 = .43, T2 = .43;

export class Knight { // pure visuals: give it a pose, it solves the limbs
  constructor(scene) {
    const P = parts(); this.root = new THREE.Group(); this.root.scale.setScalar(1.12); scene.add(this.root); this.mat = inkMaterial('body', { solid: true }); this.smat = inkMaterial('body', { solid: true });
    const mk = (g, par = this.root, m = this.mat) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    this.hips = mk(P.hips); this.torso = mk(P.t); this.head = mk(P.head, this.torso); this.head.position.set(0, .72, -.03);
    this.paul = [-1, 1].map(s => { const o = mk(P.paul, this.torso); o.position.set(s * .36, .52, 0); o.rotation.z = s * -.28; return o; });
    this.arms = [-1, 1].map(() => [mk(P.ua), mk(P.la)]); this.legs = [-1, 1].map(() => [mk(P.ul), mk(P.ll), mk(P.foot)]);
    this.sword = new THREE.Group(); this.root.add(this.sword); this.blade = mk(swordGeo(), this.sword, this.smat);
    this.grip = V(.25, 1.2, -.3); this.dir = V(.3, .8, .5).normalize(); this.edge = V(1, 0, 0);
    this.p = { y: .92, lean: 0, side: 0, twist: 0, hip: 0, pitch: 0, headYaw: 0, headPitch: 0 };
    this.feet = [V(-.14, 0, 0), V(.14, 0, 0)]; this.footPitch = [0, 0]; this.handsOnly = false;
  }
  solve() {
    const p = this.p; this.hips.position.set(0, p.y, 0); this.hips.rotation.set(-p.lean * .35, p.hip, p.side * .5);
    this.torso.position.set(0, p.y + .06, 0); this.torso.rotation.set(-p.lean, p.twist, p.side, 'YXZ'); this.head.rotation.set(p.lean * .75 + p.headPitch, -p.twist * .85 + p.headYaw, -p.side * .6, 'YXZ'); this.torso.updateMatrix(); this.hips.updateMatrix();
    const pole = V(), shp = [];
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, hp = V(s * .12, -.06, 0).applyMatrix4(this.hips.matrix), ft = this.feet[i], an = V(ft.x, ft.y + .09, ft.z), end = limb(this.legs[i][0], this.legs[i][1], hp, an, T1, T2, pole.set(s * .18, .1, -1)), f = this.legs[i][2]; f.position.copy(end); f.position.y -= .09; f.rotation.set(-this.footPitch[i], -s * .15, 0); const kn = this.legs[i][1].position; shp.push([hp.clone().lerp(kn, .55), .15], [kn.clone(), .15], [kn.clone().lerp(end, .55), .14]); }
    if (!this.handsOnly) { const B = (x, y, z, r) => shp.push([V(x, y, z).applyMatrix4(this.torso.matrix), r]); B(0, .14, 0, .23); B(0, .42, 0, .33); B(0, .84, -.03, .28); B(-.38, .52, 0, .29); B(.38, .52, 0, .29); shp.push([V(0, -.06, 0).applyMatrix4(this.hips.matrix), .25]); this.keepOut(shp); this.withinReach(); }
    for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, sh = V(s * .34, .48, 0).applyMatrix4(this.torso.matrix), hand = V(); if (this.handsOnly) hand.copy(this.empty?.[i] || V(s * .35, .95, -.15)); else hand.copy(this.grip).addScaledVector(this.dir, i ? -.1 : -.42); limb(this.arms[i][0], this.arms[i][1], sh, hand, L1, L2, pole.set(s * .9, -.7, .35)); }
    // sword: +Y along dir, flat normal perpendicular to the cut
    const y = this.dir, x = V().copy(this.edge).addScaledVector(y, -this.edge.dot(y)); if (x.lengthSq() < 1e-5) x.set(1, 0, 0); x.normalize(); const z = V().crossVectors(x, y);
    this.sword.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)); this.sword.position.copy(this.grip);
  }
  withinReach() { for (let n = 0; n < 3; n++) for (let i = 0; i < 2; i++) { const sh = V((i ? 1 : -1) * .34, .48, 0).applyMatrix4(this.torso.matrix), d = V().copy(this.grip).addScaledVector(this.dir, i ? -.1 : -.42).sub(sh), L = d.length(); if (L > .655) this.grip.addScaledVector(d, (.655 - L) / L); } } // the hilt stays within reach of both arms
  // armour is solid: a blade that would pass through it is turned aside, a guard that would sit inside it is moved out
  keepOut(shp) {
    const L = 2.2 * this.sword.scale.y, hw = .1 * this.sword.scale.x, q = V(), p = V(), n = V(); for (let it = 0; it < 9; it++) { let hit = false; for (const [c, r] of shp) { const t = Math.min(L, Math.max(.06, q.subVectors(c, this.grip).dot(this.dir))), R = r + hw; p.copy(this.grip).addScaledVector(this.dir, t); n.subVectors(p, c); const D = n.length(); if (D >= R) continue; hit = true; if (D < 1e-3) n.set(1, 0, 0); else n.multiplyScalar(1 / D); if (t > .28) this.dir.copy(p.addScaledVector(n, (R - D) * 1.02)).sub(this.grip).normalize(); else this.grip.addScaledVector(n, R - D); } if (!hit) break; }
  }
  set blood(v) { this.mat.userData.u.uBlood.value = v; }
  set swordBlood(v) { this.smat.userData.u.uBlood.value = v; }
}
