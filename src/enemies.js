// The Pale. Every one is a rig of closed meshes, so any cut plane splits them for real.
import * as THREE from 'three';
import { V, clamp, lerp, damp, dampAngle, rnd, rr, yawOf, fwd, UP, smooth, pick } from './util.js';
import { Geo } from './geo.js';
import { inkMaterial } from './ink.js';
import { limb, aim } from './rig.js';
import { keyed, pose as moPose, cycle } from './moves.js';

const PALE = [0xf3f0ea, 0xd9d4ca], DARK = [0x44454d, 0x2b2c32], ASH = [0x9a989a, 0x77767a]; // husks are bone. anything that needs a plan is not
const W = 0xf3f0ea, W2 = 0xd9d4ca, BK = 0x0b0b0e, BN = 0xe9dfca, IR = 0x3c3e46, IR2 = 0x777b86;
const cache = {}; const geo = (k, f) => cache[k] ||= (() => { const g = new Geo(); f(g); return g.build(); })();
const t1 = V(), t2 = V();

export class Enemy {
  constructor(G, x, z, o) {
    Object.assign(this, { name: 'Pale', hp: 20, r: .5, h: 1.9, speed: 4, dmg: 12, mass: 1, score: 60, blood: 1, scale: 1, fly: false, rangeAtk: 1.9 }, o); this.maxHp = this.hp = this.hp * G.diff.hp * (this.boss ? 1 : this.name === 'a Husk' ? [1, 1.5, 2.2][G.act] : [1, 1.7, 2.7][G.act]); if (!this.boss) this.dmg *= [1, 1.3, 1.6][G.act] * (G.edge || 1); else this.maxHp = this.hp = this.hp / G.diff.hp * (G.diff.hp > 1 ? 1 + (G.diff.hp - 1) * .35 : G.diff.hp);
    this.G = G; this.pos = V(x, 0, z); this.vel = V(); this.yaw = rnd() * 6.28; this.root = new THREE.Group(); this.root.scale.setScalar(this.scale); this.root.position.copy(this.pos); /* drawn by Batch */
    this.mat = inkMaterial('body'); this.mat.userData.u.uHs.value = this.scale; this.parts = []; this.st = 'spawn'; this.t = 0; this.ph = rnd() * 6; this.stag = 0; this.cd = rr(.1, .8); this.flash = 0; this.ground = true; this.dead = false; this.cutAt = 0; this.bl = 0; this.air = 0; this.strafe = rnd() < .5 ? -1 : 1; this.hitCd = 0; this.build(); this.mat.userData.u.uDissolve.value = 1;
  }
  part(g, parent = null, joint = null, o = {}) { const m = new THREE.Mesh(g, o.mat || this.mat); m.castShadow = m.receiveShadow = true; this.root.add(m); const p = { mesh: m, parent, jl: joint, joint: V(), sev: !!o.sev, iron: !!o.iron }; this.parts.push(p); return this.parts.length - 1; }
  m(i) { return this.parts[i].mesh; }
  joints() { this.root.updateMatrixWorld(true); for (const p of this.parts) p.joint.copy(p.mesh.getWorldPosition(t1)); }
  get center() { return V(this.pos.x, this.pos.y + this.h * .55, this.pos.z); }
  vol() { return { p: this.center, r: this.r, h: this.h }; } // closest hittable volume
  to(p) { return t2.set(p.x - this.pos.x, 0, p.z - this.pos.z); }
  stagger(t) { this.stag = Math.max(this.stag, t); this.st = 'idle'; this.t = 0; this.token(false); this.cd = Math.max(this.cd, .4); this.onStagger?.(); }
  token(v) { const S = this.G.tokens; if (v) { if (S.size >= this.G.diff.tokens + this.G.act && !S.has(this)) return false; S.add(this); return true; } S.delete(this); return true; }
  // hit by the blade. cut: {n, at, push, dmg, src}
  hurt(c) {
    if (this.dead) return; const G = this.G; this.hp -= c.dmg * 10; this.flash = 1; this.bl = Math.min(.9, this.bl + .22); this.joints();
    if (this.hp <= 0) {
      if (!(this.rage > G.time) || this.boss || c.dmg > 50) return this.die(c);
      // the banner still stands: he is cut through, and does not know it yet
      if (!this.owed) { G.style.add(20, 'DOES NOT KNOW YET'); this.owedT = rr(.05, .5); } this.hp = .01; this.owed = { n: c.n.clone(), push: c.push.clone(), ang: c.ang, dmg: 3, src: c.src }; this.bl = .9; this.vel.addScaledVector(c.push, 6); G.blood.burst(c.at, c.push, 26, 10, .7, .08); G.blood.puff(c.at, 2.4, c.ang, .12, 2.4); this.voice('hurt'); return;
    }
    if (this.rage > G.time && c.dmg < 4) { this.vel.x += c.push.x * 2; this.vel.z += c.push.z * 2; G.blood.burst(c.at, c.push, 14, 9, .7, .06); this.voice('hurt'); return; } // enraged by a banner: does not flinch
    const kb = clamp(c.dmg * 3.4 / this.mass, .5, 13); this.vel.x += c.push.x * kb; this.vel.z += c.push.z * kb; if (c.launch && this.mass < 3) { this.vel.y = c.launch; this.ground = false; }
    if (this.mass < 2.5 || c.dmg > 2) this.stagger(.35 / this.mass + .1);
    G.blood.burst(c.at, c.push, 20 * this.blood, 10, .7, .075); G.blood.puff(c.at, 2.0, c.ang, .13, 2.2); this.voice('hurt');
    const sv = this.parts.filter(p => p.sev && !p.gone); if (sv.length && this.hp / this.maxHp < .6 * sv.length / 2) { const p = pick(sv); this.loseLimb(p, c); }
  }
  loseLimb(p, c) { const G = this.G; G.snd('limb_off', { pos: p.joint }); G.blood.burst(p.joint, c.push.clone().add(V(0, .6, 0)), 30, 9, .6, .08); for (const q of this.parts) if (q.parent === this.parts.indexOf(p) && !q.gone) G.gore.sever(q, V(c.push.x * 6, 6, c.push.z * 6)); G.gore.sever(p, V(c.push.x * 6 + rr(-2, 2), rr(5, 9), c.push.z * 6 + rr(-2, 2))); G.style.add(40, 'AMPUTATION'); }
  die(c) {
    if (this.dead) return; const G = this.G; this.dead = true; this.token(false); if (this.boss) return this.bossDie(c); const o = G.gore.dismember(this.parts, c.n, c.at, V(c.push.x, 0, c.push.z).multiplyScalar(clamp(c.dmg * 2.4, 2, 9)).add(V(0, c.launch || rr(1, 3), 0)), {});
    this.bodies = o.bodies; const at = o.center ? V(...o.center) : c.at; const n = this.blood * G.player.s.bleed;
    G.blood.burst(at, c.n, 34 * n, 11, .55, .085); G.blood.burst(at, c.n.clone().negate(), 34 * n, 11, .55, .085); G.blood.burst(at, UP, 16 * n, 9, .5, .09);
    G.blood.puff(at, 3.2 * Math.sqrt(this.blood) * this.scale, c.ang, .17, 2.1); G.blood.puff(at, 2.3 * this.scale, undefined, .22);
    for (let i = 0; i < 2 * n; i++) G.blood.stamp(this.pos.x + rr(-.8, .8), this.pos.z + rr(-.8, .8), rr(1.7, 3) * Math.sqrt(this.blood), { wet: .8 }); const yaw = Math.atan2(c.push.z, c.push.x); G.blood.stamp(this.pos.x + c.push.x * 2, this.pos.z + c.push.z * 1.6, 4 * Math.sqrt(this.blood), { cell: 10 + Math.floor(rnd() * 6), rot: yaw, stretch: 1.4 });
    this.voice('die'); this.onDie?.(c); this.remove(); G.onKill(this, c);
  }
  // the money shot: a clean cut, halves slide along the plane, blood comes only after you have seen it
  bossDie(c) {
    if (this.heavy) { this.yaw = Math.PI + .1; this.roll = 0; this.stag = 0; this.st = 'idle'; if (this.bl2) { this.op = .6; this.ov = 0; this.wide = 1; this.stag = .1; } this.root.position.copy(this.pos); this.root.rotation.set(0, this.yaw, 0); this.pose(.0001); this.root.updateMatrixWorld(true); } // he dies facing the camera
    const G = this.G, n = c.n.clone(); if (n.y < 0) n.negate(); if (n.y > .8) { n.y = .6; n.x += .5; } n.x = (n.x < 0 ? -1 : 1) * Math.hypot(n.x, n.z); n.z = 0; n.normalize(); const q = this.vol(c.at), at = q.p.clone(), dn = V(n.x, 0, n.z); if (dn.lengthSq() < .01) dn.set(1, 0, 0); dn.normalize();
    const o = G.gore.dismember(this.parts, n, at, V(), { force: 0, calm: .12, bleed: 2.2 }); for (const b of o.bodies) { const up = n.dot(V().subVectors(b.mesh.position, at)) > 0; const v = n.y < .5 ? (up ? 5.2 : -5.2) : up ? 6 : -1.4; b.v.set(dn.x * v, n.y < .5 ? 1.6 : up ? 1.6 : .2, dn.z * v); b.w.set(dn.z, 0, -dn.x).multiplyScalar(n.y < .5 ? v * .16 : up ? 1.1 : -.3); } this.cutDir = dn.clone();
    const s = V().crossVectors(n, UP).normalize(); for (let i = 0; i < 60; i++) { const u = rr(-1, 1) * q.r; G.blood.drop(at.x + s.x * u, at.y + rr(-.1, .1), at.z + s.z * u, n.x * rr(-2, 2) + s.x * u * 4, rr(-1, 4), n.z * rr(-2, 2) + s.z * u * 4, rr(.02, .06)); }
    G.snd('slice_final', { pos: at }); G.snd('limb_off', { pos: at }); this.remove(); G.onKill(this, c);
  }
  voice(k) { this.G.snd(`${this.vox || 'husk'}_${k}`, { pos: this.pos, rate: this.pitch || 1 }); }
  remove() { this.dead = true;  this.token(false); this.loop?.stop(.1); this.loop = null; }
  move(dt, wx, wz, sp, acc = 8) { this.vel.x = damp(this.vel.x, wx * sp, acc, dt); this.vel.z = damp(this.vel.z, wz * sp, acc, dt); }
  face(x, z, k, dt) { this.yaw = dampAngle(this.yaw, yawOf(x, z), k, dt); }
  strike(range, arc, dmg, o) { const P = this.G.player, d = this.to(P.pos), L = d.length(); if (L > range + P.r || Math.abs(P.pos.y - this.pos.y) > (o?.vy || 2)) return null; const f = fwd(this.yaw, t1); if (L > .8 && (d.x * f.x + d.z * f.z) / L < arc) return null; return P.takeHit(dmg, this.center, this, o); }
  warn(y = 1.9, s = 1, black = false) { this.G.glint(this, y, s, black); } // red: CLANG it. black: get out
  // walls and boxes do not keep you safe: anything on foot jumps up after you
  hop(P) { const dy = P.pos.y - this.pos.y; if (!this.ground || this.fly || this.boss || dy < .9 || this.hopCd > this.G.time) return; const d = this.to(P.pos), L = d.length() || 1; if (L > 11) return; const h = this.G.world.ground(this.pos.x + d.x / L * 2.2, this.pos.z + d.z / L * 2.2, P.pos.y + .6) - this.pos.y; if (h < .6) return; this.hopCd = this.G.time + 1.1; this.vel.y = Math.sqrt(52 * (h + .9)); this.ground = false; this.airX = d.x / L * 6.5; this.airZ = d.z / L * 6.5; }
  update(dt) {
    const G = this.G, P = G.player; if (this.rage > G.time) dt *= 1.3; this.t += dt; this.cd -= dt; this.hitCd -= dt; this.flash = Math.max(0, this.flash - dt * 9); const u = this.mat.userData.u; u.uFlash.value = this.flash > .5 ? (this.boss ? .3 : 1) : 0; u.uBlood.value = this.bl; if (this.rageGlow) { const r = this.rage > G.time; u.uGlow.value.setRGB(r ? .22 + .12 * Math.sin(G.time * 14 + this.ph) : 0, 0, 0); this.rageGlow = r; }
    if (this.owed && this.rage <= G.time && (this.owedT -= dt) <= 0) { const c = this.owed; c.at = this.center; G.snd('slice_final', { pos: this.pos, gain: .7 }); return this.die(c); }
    if (this.st === 'spawn') { const k = clamp(this.t / (this.spawnT || .55), 0, 1); u.uDissolve.value = 1 - k; if (k >= 1) { u.uDissolve.value = 0; this.st = 'idle'; this.t = 0; } }
    else if (this.show > 0) { this.show -= dt; this.move(dt, 0, 0, 0); this.onShow?.(dt); }
    else if (this.stag > 0) { this.stag -= dt; if (this.ground) this.move(dt, 0, 0, 0, 5); } else this.ai(dt, P, G);
    if (!this.fly) { this.vel.y -= 26 * dt; } this.pos.addScaledVector(this.vel, dt); G.world.collide(this.pos, this.r, this.h); const gy = G.world.ground(this.pos.x, this.pos.z, this.pos.y + .5); if (!this.fly) { if (this.pos.y <= gy) { if (!this.ground && this.vel.y < -9) G.snd('gib_land', { pos: this.pos, gain: .5 }); this.pos.y = gy; this.vel.y = 0; this.ground = true; } else this.ground = this.pos.y - gy < .05; }
    this.root.position.copy(this.pos); this.root.rotation.y = this.yaw; this.pose(dt);
  }
  // crowd spacing and a walk target around the player
  seek(dt, P, sp, ring = 0) { const d = this.to(P.pos), L = d.length() || 1; let x = d.x / L, z = d.z / L; if (ring && L < ring) { const s = this.strafe; const a = x, k = (ring - L) / ring; x = -z * s * .8 - a * k; z = a * s * .8 - d.z / L * k; } for (const e of this.G.enemies) if (e !== this) { const ex = this.pos.x - e.pos.x, ez = this.pos.z - e.pos.z, q = ex * ex + ez * ez, m = this.r + e.r + .5; if (q < m * m) { const l = Math.sqrt(q) || .1; x += ex / l * (m - l) * 1.6; z += ez / l * (m - l) * 1.6; } } for (const c of this.G.world.cols) { const ex = this.pos.x - c.x, ez = this.pos.z - c.z, l = Math.hypot(ex, ez), m = c.r + this.r + .9; if (l < m && c.h > 1) { x += (ex / l + -ez / l * this.strafe) * (m - l) * 1.4; z += (ez / l + ex / l * this.strafe) * (m - l) * 1.4; } } const n = Math.hypot(x, z); if (n > 1) { x /= n; z /= n; } this.hop(P); if (!this.ground && this.airX !== undefined) { this.vel.x = this.airX; this.vel.z = this.airZ; } else { this.airX = undefined; this.move(dt, x, z, sp); } this.face(d.x, d.z, this.tk || 7, dt); return L; }
  front(c, k = -.15) { const f = fwd(this.yaw); return f.x * c.push.x + f.z * c.push.z < k; }
  // enough to go through iron: a charged cleave, a flying kick, a wave, a dash or slide that cuts, a blast
  strong(c) { return c.dmg >= 2.3 && c.src !== 'throw' || ['yank', 'wave', 'orb', 'body'].includes(c.src) || c.src === 'shock' && c.dmg >= 1; }
  pose() { }
}

// ---- humanoid base: gaunt, faceless, too-long arms
function humanGeo(k, b, [W, W2] = PALE) {
  return {
    hips: geo(k + 'h', g => { g.box(.34 * b, .2, .22 * b, W2, { tx: .9 }); g.box(.2 * b, .14, .2 * b, W, { p: [0, -.12, 0], tx: 1.3 }); }),
    torso: geo(k + 't', g => { g.box(.28 * b, .26, .19 * b, W, { p: [0, .13, 0], tx: 1.1 }); g.box(.48 * b, .36, .28 * b, W, { p: [0, .42, 0], tx: 1.12, tz: .85 }); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.box(.19 * b, .028, .05, W2, { p: [s * .115 * b, .31 + i * .09, -.135 * b], r: [0, 0, s * .22] }); g.box(.05, .42, .07, W2, { p: [0, .33, .13 * b] }); g.cyl(.065, .09, .16, 6, W2, { p: [0, .66, -.03], r: [.25, 0, 0] }); }),
    head: geo(k + 'd', g => { g.ball(.155, 1, W, { s: [.9, 1.25, 1.02], p: [0, .15, 0] }); g.box(.2, .035, .06, BK, { p: [0, .045, -.135], r: [0, 0, .06] }); for (let i = -3; i <= 3; i++) g.cone(.011, .045, 3, BN, { p: [i * .027, .058, -.16], r: [3.14, 0, 0] }); }),
    ua: geo(k + 'ua', g => { g.ball(.085 * b, 0, W); g.cyl(.06 * b, .045 * b, .42, 6, W, { p: [0, -.21, 0] }); }),
    la: geo(k + 'la', g => { g.ball(.06 * b, 0, W2); g.cyl(.05 * b, .036 * b, .44, 6, W, { p: [0, -.22, 0] }); g.box(.1, .11, .07, W2, { p: [0, -.48, 0] }); for (let i = -1; i <= 1; i++) g.cone(.02, .21, 4, BK, { p: [i * .036, -.62, -.01], r: [Math.PI, 0, i * .12] }); }),
    ul: geo(k + 'ul', g => { g.cyl(.095 * b, .066 * b, .46, 6, W, { p: [0, -.23, 0] }); }),
    ll: geo(k + 'll', g => { g.ball(.073 * b, 0, W2); g.cyl(.062 * b, .042 * b, .44, 6, W, { p: [0, -.22, 0] }); g.box(.1 * b, .07, .24, W2, { p: [0, -.45, -.06] }); }),
  };
}
export class Human extends Enemy {
  build() {
    const g = this.skin?.() || humanGeo(this.gk || 'a', this.bulk || 1, this.pal); this.hips = this.part(g.hips); this.torso = this.part(g.torso, this.hips); this.head = this.part(g.head, this.torso);
    this.ua = [0, 1].map(() => this.part(g.ua, this.torso, null, { sev: true })); this.la = [0, 1].map(i => this.part(g.la, this.ua[i])); this.ul = [0, 1].map(() => this.part(g.ul, this.hips)); this.ll = [0, 1].map(i => this.part(g.ll, this.ul[i]));
    this.q = { y: .93, lean: .25, twist: 0, head: 0, sway: 0 }; this.hand = [V(-.35, .7, -.2), V(.35, .7, -.2)]; this.foot = [V(-.13, 0, 0), V(.13, 0, 0)]; this.dress?.();
  }
  pose(dt) {
    const q = this.q, T = { y: .92, lean: .28, twist: 0, head: -.2, sway: 0 }, sp = Math.hypot(this.vel.x, this.vel.z), lx = (this.vel.x * Math.cos(this.yaw) - this.vel.z * Math.sin(this.yaw)) / (sp || 1), lz = (this.vel.x * Math.sin(this.yaw) + this.vel.z * Math.cos(this.yaw)) / (sp || 1); this.ph += sp * dt * 1.5 / this.scale + dt * .6; const st = clamp(sp / 5, 0, 1) * .42, c = Math.cos(this.ph), s = Math.sin(this.ph);
    const F = [V(-.14 + lx * c * st, Math.max(0, -s) * .22 * clamp(sp / 3, 0, 1), lz * c * st), V(.14 - lx * c * st, Math.max(0, s) * .22 * clamp(sp / 3, 0, 1), -lz * c * st)];
    const H = [V(-.36, .78 + s * .05, -.28 - c * st * .6), V(.36, .78 - s * .05, -.28 + c * st * .6)]; T.sway = s * .07; if (!this.ground) { F[0].set(-.2, .2, .3); F[1].set(.2, .35, -.1); H[0].set(-.6, 1.5, .1); H[1].set(.6, 1.6, 0); T.lean = -.3; } if (this.stag > 0) { T.lean = -.4; T.head = .5; H[0].set(-.6, 1.2, .25); H[1].set(.6, 1.3, .2); }
    this.elOn = false; if (this.heavy) this.gait(dt, T, F, sp); this.fo = null; this.act?.(T, H, F); const k = this.snap || 14; if (this.heavy) this.spring(dt, T, H, F, k); else { for (const i in T) q[i] = damp(q[i], T[i], k, dt); for (let i = 0; i < 2; i++) { this.hand[i].lerp(H[i], 1 - Math.exp(-k * 1.3 * dt)); this.foot[i].lerp(F[i], 1 - Math.exp(-25 * dt)); } }
    const hp = this.m(this.hips), to = this.m(this.torso), hd = this.m(this.head); hp.position.set(0, q.y, 0); hp.rotation.set(q.lean * .3, q.twist * .3, 0); to.position.set(0, q.y + .08, 0); to.rotation.set(-q.lean, q.twist, q.sway, 'YXZ'); to.updateMatrix(); hd.position.set(0, .7, -.05).applyMatrix4(to.matrix); hd.rotation.set(-q.head - q.lean * .3, q.twist * .4, q.sway * 2, 'YXZ');
    const p = V(); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1; limb(this.m(this.ul[i]), this.m(this.ll[i]), V(s * .11, q.y - .06, 0), V(this.foot[i].x, this.foot[i].y + .06, this.foot[i].z), .45, .44, p.set(s * .15, 0, -1)); const ak = this.armK || 1; this.reach?.(i, s, to); const sh = V(s * (this.shX || .27 * (this.bulk || 1)), .54, 0).applyMatrix4(to.matrix); if (this.elOn) p.copy(this.el[i]).sub(sh.clone().add(this.hand[i]).multiplyScalar(.5)).addScaledVector(V(s, -.2, .2), .08); limb(this.m(this.ua[i]), this.m(this.la[i]), sh, this.hand[i], .42 * ak, .5 * ak, this.elOn ? p : this.pole ? p.copy(this.pole).setX(s * this.pole.x) : p.set(s, -.5, .7)); if (ak !== 1) { this.m(this.ua[i]).scale.setScalar(ak); this.m(this.la[i]).scale.setScalar(ak); } } this.posed?.(dt);
  }
}

// Kings have mass: everything overshoots and settles, and a foot stays where it was put until the body has left it behind.
Object.assign(Human.prototype, {
  spring(dt, T, H, F, k) {
    const q = this.q, v = this.qv ||= {}, h = this.hv ||= [V(), V()], w = Math.min(36, k * 1.15), z = 2 * .58 * w, n = Math.max(1, Math.ceil(dt / .009)), d = dt / n; if (!dt) return;
    for (let s = 0; s < n; s++) { for (const i in T) { v[i] = (v[i] || 0) + ((T[i] - q[i]) * w * w - (v[i] || 0) * z) * d; q[i] += v[i] * d; } for (let i = 0; i < 2; i++) for (const a of ['x', 'y', 'z']) { h[i][a] += ((H[i][a] - this.hand[i][a]) * w * w * 1.2 - h[i][a] * z) * d; this.hand[i][a] += h[i][a] * d; } }
    for (let i = 0; i < 2; i++) this.foot[i].copy(F[i]); q.y = clamp(q.y, .45, 1.05);
  },
  gait(dt, T, F, sp) {
    const S = this.scale, c = Math.cos(this.yaw), s = Math.sin(this.yaw), W = this.hipW || .17, G = this.G, t = this.ft ||= [-1, 1].map(k => ({ p: V(this.pos.x + c * k * W * S, 0, this.pos.z - s * k * W * S), a: V(), u: 1, k }));
    const dur = this.fo ? .17 : Math.min(clamp(.5 - sp * .03, .2, .5) * (this.stepK || 1), sp > .5 ? .72 * S / sp : 9), /* faster means quicker steps, never both feet at once */ lead = dur * .5; let lift = 0, lean = 0, next = null, best = S * (sp > 1 ? .3 : .1);
    for (const f of t) {
      const fo = this.fo?.[f.k > 0 ? 1 : 0], ox = fo ? fo.x * 1.15 : f.k * W, oz = fo ? fo.z * 1.1 : 0; f.gx = this.pos.x + (c * ox + s * oz) * S + this.vel.x * lead; f.gz = this.pos.z + (c * oz - s * ox) * S + this.vel.z * lead;
      const far = Math.hypot(f.gx - f.p.x, f.gz - f.p.z); if (f.u >= 1 && far > S * 1.9) { f.p.x = f.gx - this.vel.x * lead * f.k; f.p.z = f.gz - this.vel.z * lead * f.k; } else if (f.u >= 1) { const w = far * (f.k === this.lastF ? .6 : 1); if (w > best) { best = w; next = f; } }
    }
    if (next && this.ground && !t.some(f => f.u < 1)) { next.a.copy(next.p); next.u = 0; this.lastF = next.k; } // one foot at a time, the one left furthest behind
    for (const f of t) { const gx = f.gx, gz = f.gz;
      if (f.u < 1) { f.u = Math.min(1, f.u + dt / dur); const e = smooth(f.u); f.p.x = lerp(f.a.x, gx, e); f.p.z = lerp(f.a.z, gz, e); f.h = Math.sin(f.u * 3.1416) * .24; lift += f.h; lean -= f.k * f.h; if (f.u >= 1) { f.h = 0; if (sp > .8) { G.snd('boss_step', { pos: this.pos, gain: clamp(sp / 5, .4, 1) }); this.onStep?.(f); } } }
      const dx = (f.p.x - this.pos.x) / S, dz = (f.p.z - this.pos.z) / S, i = f.k > 0 ? 1 : 0; if (this.ground) F[i].set(dx * c - dz * s, f.h || 0, dx * s + dz * c);
    }
    if (t[0].u >= 1 && t[1].u >= 1 && sp < .5) this.lastF = 0; if (!this.fo) { T.sway = lean * .55; T.y -= .05 - lift * .12; T.twist += lean * .5; }
    for (const f of t) if (f.u < 1) this.wp = (f.k > 0 ? 0 : .5) + f.u * .5; // where we are in the stride
  },
  // wear a captured pose. o: how much of each channel to take, so a giant can be slower and broader than the man was
  wear(T, H, m, o = {}) { const k = o.k ?? 1; T.y = lerp(T.y, m.y - .01, k) ; T.lean = lerp(T.lean, m.lean * (o.lean ?? 1.15) + (o.hunch || 0), k); T.twist = lerp(T.twist, m.twist * (o.twist ?? 1.15), k); T.sway = lerp(T.sway, m.sway * (o.sway ?? 1.2), k); for (let i = 0; i < 2; i++) { H[i].lerp(m.h[i], k); (this.el ||= [V(), V()])[i].copy(m.e[i]); } this.elOn = k > .5; if (o.feet) this.fo = (this.fo0 ||= [V(), V()]).map((v, i) => v.copy(m.f[i])); },
  // captured walk, played by our own feet: only the way the weight rolls over them
  stride(T, H, name, o) { const sp = Math.hypot(this.vel.x, this.vel.z), k = clamp(sp / 2, 0, 1); if (!k || this.wp === undefined) return; const m = cycle(name, this.wp); T.y += (m.y - .88) * o.y * k; T.lean += m.lean * o.lean * k; T.twist += m.twist * o.twist * k; T.sway += m.sway * o.sway * k; for (let i = 0; i < 2; i++) { H[i].z += m.h[i].z * o.arm * k; H[i].y += (m.h[i].y - .75) * o.arm * .6 * k; } },
});
export class Husk extends Human {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Husk', hp: 9, speed: rr(5.4, 7.6), dmg: 12, scale: rr(.96, 1.12), vox: 'husk', ...o }); this.pitch = rr(.85, 1.15); this.rush = rnd() < .4; }
  ai(dt, P, G) {
    if (this.st === 'wind') { this.move(dt, 0, 0, 0); this.face(P.pos.x - this.pos.x, P.pos.z - this.pos.z, 9, dt); if (this.t > .36) { this.st = 'hit'; this.t = 0; const f = fwd(this.yaw); const v = this.rush ? 21 : 13; this.vel.x = f.x * v; this.vel.z = f.z * v; this.done = false; G.snd('husk_attack', { pos: this.pos, rate: this.pitch }); } }
    else if (this.st === 'hit') { if (!this.done && this.t > .04) { const r = this.strike(1.75, .2, this.dmg); if (r || this.t > .24) this.done = true; } this.move(dt, 0, 0, 0, 5); if (this.t > .5) { this.st = 'idle'; this.cd = rr(.4, 1.1); this.token(false); } }
    else { const has = G.tokens.has(this), L = this.seek(dt, P, this.speed * (this.rush ? 1.2 : 1), this.cd > 0 && !has ? 4.2 : 0); if (this.cd <= 0 && L < (this.rush ? 5.2 : 3) && this.ground && this.token(true)) { this.st = 'wind'; this.t = 0; this.warn(1.95); } else if (this.cd <= 0 && L > 2.9) { /* keep closing in */ } }
  }
  act(T, H) { if (this.st === 'wind') { T.lean = -.25; T.twist = .5; H[0].set(-.55, 1.75, .15); H[1].set(.55, 1.95, .2); } else if (this.st === 'hit') { T.lean = .75; T.twist = -.3; H[0].set(-.15, .7, -.95); H[1].set(.1, .6, -1); } this.snap = this.st === 'hit' ? 34 : 14; }
}
export class Wineskin extends Human {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Wineskin', hp: 14, speed: 2.5, dmg: 24, r: .95, h: 2.3, mass: 2.2, blood: 2.6, score: 110, scale: 1.22, vox: 'wineskin', gk: 'w', bulk: 1.15, ...o }); this.fuse = -1; }
  dress() { const g = geo('belly', g => { g.ball(.62, 2, W, { s: [1, 1.05, 1.02], p: [0, .2, -.16] }); for (let i = 0; i < 7; i++) { const a = i * .9; g.ball(.09, 0, W2, { p: [Math.cos(a) * .5, .2 + Math.sin(a * 1.7) * .4, -.16 - Math.abs(Math.sin(a)) * .5] }); } }); this.belly = this.part(g, this.torso); }
  ai(dt, P, G) { const L = this.lit ? 99 : this.seek(dt, P, this.speed * (this.fuse > 0 ? 1.9 : 1)); if (this.lit) { this.move(dt, 0, 0, 0, this.ground ? 3 : .3); if (G.time - this.litT > .09 && G.enemies.some(e => e !== this && !e.dead && e.st !== 'spawn' && e.pos.distanceTo(this.pos) < e.r + 1.3)) this.fuse = Math.min(this.fuse, .03); } if (this.fuse < 0 && L < 3) { this.fuse = 1.05; G.snd('wineskin_gurgle', { pos: this.pos }); this.warn(2.6, 1.4, true); } if (this.fuse > 0) { this.fuse -= dt; if (this.fuse <= 0) this.hurt({ n: V(rr(-1, 1), rr(-.4, .4), rr(-1, 1)).normalize(), at: this.center, push: V(0, .3, 0), dmg: 99, ang: 0, self: true }); } }
  // up close he does not pop, he swells: bat him into the others, then be somewhere else. From a distance he just bursts
  hurt(c) { const G = this.G; if (this.dead) return; if (c.self || c.dmg > 50 || ['throw', 'wave', 'orb', 'shock'].includes(c.src) || this.hp - c.dmg * 10 > 0) return super.hurt(c); this.flash = 1; this.hp = 1; if (!this.lit) { this.lit = 1; this.fuse = .62; this.warn(2.4, 2.4, true); G.snd('wineskin_gurgle', { pos: this.pos, rate: 1.6 }); } this.stag = 0; this.vel.x = c.push.x * 17; this.vel.z = c.push.z * 17; this.vel.y = 4.5; this.ground = false; this.litT = G.time; G.blood.burst(c.at, c.push, 18, 9, .6, .07); }
  act(T) { T.lean = -.12; }
  posed() { const b = this.m(this.belly), to = this.m(this.torso), s = 1 + Math.sin(this.G.time * 5 + this.ph) * .03 + (this.fuse > 0 ? (1.05 - this.fuse) * .5 + Math.sin(this.G.time * 50) * .04 : 0); b.position.copy(to.position); b.position.y += .05; b.rotation.copy(to.rotation); b.scale.setScalar(s); if (this.fuse > 0) this.mat.userData.u.uGlow.value.setRGB(.5 * (Math.sin(this.G.time * 40) > 0), 0, 0); }
  voice(k) { if (k === 'die') this.G.snd('wineskin_burst', { pos: this.pos }); else this.G.snd('wineskin_gurgle', { pos: this.pos }); }
  onDie(c) { const G = this.G, p = this.center; for (let i = 0; i < 130; i++) { const a = rnd() * 6.283, s = rr(3, 13); G.blood.drop(p.x, p.y, p.z, Math.cos(a) * s, rr(1, 12), Math.sin(a) * s, rr(.04, .11)); } for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; G.blood.stamp(p.x + Math.cos(a) * rr(1, 2.4), p.z + Math.sin(a) * rr(1, 2.4), rr(3.5, 6), { wet: 1, stain: 1 }); } G.blood.puff(p, 6.5, undefined, .25); G.cam.kick(.5); G.shock(this.pos, 4.8, this.lit ? 4 : 2.6, 10, false, this, this.lit ? 'BOWLED' : null); if (c.self) { const d = G.player.pos.distanceTo(this.pos); if (d < (this.lit ? 3.3 : 4)) G.player.takeHit(this.dmg, p, null, { knock: 15, name: 'a Wineskin', unblockable: true }); } }
}
export class Doorman extends Human {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Doorman', hp: 42, speed: 2.9, dmg: 20, r: .75, h: 2.6, mass: 3.4, blood: 1.7, score: 170, scale: 1.38, vox: 'husk', gk: 'd', bulk: 1.5, pal: DARK, ...o }); this.pitch = .55; this.door = 2.6; this.tk = 2; }
  dress() { this.smat = inkMaterial('body'); const g = geo('door', g => { g.box(1.15, 1.75, .13, IR); g.box(1.25, .12, .2, IR2, { p: [0, .84, 0] }); g.box(1.25, .12, .2, IR2, { p: [0, -.84, 0] }); for (const s of [-1, 1]) g.box(.12, 1.75, .2, IR2, { p: [s * .56, 0, 0] }); for (let y = -2; y <= 2; y++) for (const s of [-1, 1]) g.cone(.06, .16, 4, IR2, { p: [s * .25, y * .3, -.13], r: [-1.57, 0, 0] }); g.ring(.15, .03, 8, IR2, { p: [0, 0, -.12] }); }); this.sh = this.part(g, this.la0, null, { iron: true, mat: this.smat }); }
  blocks(c) { return !this.parts[this.sh].gone && !(this.stag > 0) && this.front(c) && !(c.air && c.src === 'light' && this.G.player.pos.y > this.pos.y + .9); } // over the top works
  hurt(c) {
    const G = this.G; if (this.dead) return; if (!this.blocks(c)) return super.hurt(c); const fell = G.player.s.fell;
    if (!this.strong(c)) { this.vel.addScaledVector(c.push, 2); G.sparks(c.at, 12); if (c.src === 'throw') { G.snd('sword_stick_stone', { pos: c.at }); return; } if (fell && (this.door -= c.dmg) <= 0) { /* heavy enough to hack it down */ } else { if (fell) { G.snd('doorman_block', { pos: c.at }); G.freeze(.04); } else G.player.bounce(this, c.at); return 'block'; } }
    this.joints(); G.gore.sever(this.parts[this.sh], V(c.push.x * 9, 8, c.push.z * 9), { stone: true }); G.snd('clang_parry', { pos: this.pos, gain: .7 }); G.sparks(c.at, 30); G.style.add(90, 'DOOR KICKED IN'); this.stagger(1.6); this.tk = 7; super.hurt(c);
  }
  onStagger() { const p = this.parts[this.sh]; if (this.G.player.lastSwing === -9 && !p.gone) { this.joints(); this.G.gore.sever(p, V(rr(-3, 3), 9, rr(-3, 3)), { stone: true }); this.tk = 7; } } // CLANG takes the door
  ai(dt, P, G) { if (this.st === 'wind') { this.move(dt, 0, 0, 0); this.face(P.pos.x - this.pos.x, P.pos.z - this.pos.z, 4, dt); if (this.t > .6) { this.st = 'hit'; this.t = 0; this.done = false; const f = fwd(this.yaw); this.vel.x = f.x * 17; this.vel.z = f.z * 17; G.snd('doorman_step', { pos: this.pos }); } } else if (this.st === 'hit') { if (!this.done && this.strike(1.9, .2, this.dmg, { knock: 16 })) this.done = true; this.vel.x *= 1 - dt * 2.5; this.vel.z *= 1 - dt * 2.5; if (this.t > .65) { this.st = 'idle'; this.cd = rr(1.3, 2.4); this.token(false); } } else { const L = this.seek(dt, P, this.speed); this.stepT = (this.stepT || 0) + dt; if (this.stepT > .7) { this.stepT = 0; G.snd('doorman_step', { pos: this.pos, gain: .5 }); } if (this.cd <= 0 && L < 6 && this.token(true)) { this.st = 'wind'; this.t = 0; this.warn(2.7, 1.3); } } }
  act(T, H) { T.lean = .1; if (!this.parts[this.sh].gone) { H[0].set(-.3, 1.05, -.62); H[1].set(.3, 1.05, -.62); } if (this.st === 'wind') { T.lean = -.15; H[0].z = H[1].z = -.35; } if (this.st === 'hit') { T.lean = .5; H[0].z = H[1].z = -.85; } }
  posed() { const s = this.parts[this.sh]; if (s.gone) return; s.mesh.position.set(0, .98, (this.hand[0].z + this.hand[1].z) / 2 - .12); s.mesh.rotation.set(this.st === 'hit' ? -.1 : .06, 0, 0); this.smat.userData.u.uBlood.value = this.bl * .7; }
  remove() { super.remove(); this.smat.dispose(); }
}
export class Paladin extends Human {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Paladin', hp: 70, speed: 6.4, dmg: 22, r: .6, h: 2.5, mass: 2.6, blood: 1.5, score: 260, scale: 1.3, vox: 'husk', gk: 'p', bulk: 1.28, pal: DARK, ...o }); this.pitch = .7; this.open = 0; }
  // he fences. Light cuts at his guard are turned, and answered: wait for the red glint and CLANG it, or break the guard
  get guarding() { return this.st === 'idle' && !(this.stag > 0) && !(this.open > 0) && !this.parts[this.sw].gone; }
  hurt(c) { const G = this.G; if (this.dead) return; if (!this.guarding || !this.front(c, -.05)) return super.hurt(c); if (this.strong(c) || G.player.s.fell) { G.snd('clang_parry', { pos: this.pos, gain: .6 }); G.sparks(c.at, 20); G.style.add(70, 'GUARD BROKEN'); super.hurt(c); if (!this.dead) this.stagger(1.3); return; } if (c.src === 'throw') { G.sparks(c.at, 14); G.snd('deflect', { pos: c.at }); G.player.recall(); return 'block'; } G.player.bounce(this, c.at); if (c.src === 'light') { this.token(true); G.tokens.add(this); this.st = 'wind'; this.t = 0; this.n = 2; this.wd = .5; this.warn(2.6, 1.6); G.snd('paladin_ready', { pos: this.pos, rate: 1.3 }); } return 'block'; }
  dress() {
    const sw = geo('pswd', g => { g.plate([[-.08, 0], [.08, 0], [.07, 1.35], [0, 1.6], [-.07, 1.35]], .03, 0xffffff); g.box(.44, .06, .08, IR2); g.cyl(.025, .025, .34, 6, BK, { p: [0, -.18, 0] }); }); this.sw = this.part(sw, this.la[1], null, { iron: true });
    const cr = geo('crown', g => { for (let i = 0; i < 9; i++) { const a = (i / 8 - .5) * 2.9; g.cone(.028, .42 + .2 * Math.cos(a), 4, 0xffffff, { p: [Math.sin(a) * .27, .22 + Math.cos(a) * .27, .05], r: [0, 0, -a] }); } g.cyl(.18, .16, .2, 8, IR2, { p: [0, .16, 0] }); g.box(.26, .03, .1, BK, { p: [0, .16, -.13] }); }); this.cr = this.part(cr, this.head);
    const pl = geo('pplate', g => { g.box(.62, .4, .4, 0xffffff, { p: [0, .42, 0], tx: 1.1 }); g.box(.07, .4, .07, IR2, { p: [0, .42, -.21] }); for (const s of [-1, 1]) { g.ball(.18, 1, 0xffffff, { p: [s * .4, .56, 0] }); g.cone(.07, .3, 5, IR2, { p: [s * .46, .76, 0], r: [0, 0, -s * .5] }); } }); this.pl = this.part(pl, this.torso); this.n = 0;
  }
  ai(dt, P, G) {
    const d = this.to(P.pos), L = d.length();
    if (this.st === 'wind') { this.move(dt, 0, 0, 0); this.face(d.x, d.z, 10, dt); if (this.t > (this.wd || (this.n ? .26 : .5))) { this.wd = 0; this.st = 'hit'; this.t = 0; this.done = false; const f = fwd(this.yaw), v = clamp(L * 4, 6, 20); this.vel.x = f.x * v; this.vel.z = f.z * v; G.snd('paladin_swing', { pos: this.pos }); } }
    else if (this.st === 'hit') { if (!this.done && this.t > .03) { const r = this.strike(2.7, .1, this.dmg); if (r || this.t > .18) this.done = true; if (r === 'parry') return; } this.move(dt, 0, 0, 0, 7); if (this.t > .34) { if (this.n < 2 && L < 6) { this.n++; this.st = 'wind'; this.t = 0; this.warn(2.6); } else { this.n = 0; this.st = 'idle'; this.cd = rr(1.5, 2.3); this.open = 1.1; this.token(false); } } }
    else { this.open -= dt; this.seek(dt, P, this.open > 0 ? 1.5 : this.speed, this.cd > 0 ? 4.5 : 0); if (this.cd <= 0 && L < 5.5 && this.token(true)) { this.st = 'wind'; this.t = 0; this.n = 0; G.snd('paladin_ready', { pos: this.pos }); this.warn(2.6, 1.3); } }
  }
  onStagger() { this.n = 0; this.wd = 0; this.open = 0; }
  act(T, H) { const o = this.n % 2; if (this.open > 0) { T.lean = .55; T.y = .84; H[1].set(.4, .55, -.3); H[0].set(-.2, .6, -.35); } else { H[1].set(.3, 1.12, -.5); H[0].set(-.12, 1.2, -.52); } this.md = null; if (this.st === 'wind' || this.st === 'hit') { const w = this.wd || (this.n ? .26 : .5), m = keyed(['diag', 'back', 'over'][this.n % 3], this.st === 'wind' ? smooth(Math.min(1, this.t / (w * .85))) : 1 + Math.min(1.6, this.t / .13)); this.wear(T, H, m, { lean: 1.3, twist: 1.2 }); this.md = (this.mdv ||= V()).copy(m.d); } this.snap = this.st === 'hit' ? 40 : 16; }
  posed() { const to = this.m(this.torso), hd = this.m(this.head); for (const [i, r] of [[this.cr, hd], [this.pl, to]]) { const m = this.m(i); m.position.copy(r.position); m.rotation.copy(r.rotation); } if (!this.parts[this.sw].gone) { const h = this.hand[1], e = this.m(this.la[1]), d = this.md ? this.md.clone() : this.open > 0 ? V(.2, -.75, -.6) : V(-.95, .5, -.12); this.sd = (this.sd || d.clone()).lerp(d, this.md ? .6 : .35).normalize(); const s = this.m(this.sw); s.position.set(0, -.5, 0).applyQuaternion(e.quaternion).add(e.position); s.quaternion.setFromUnitVectors(UP, this.sd); } if (this.parts[this.ua[1]].gone && !this.parts[this.sw].gone) this.G.gore.sever(this.parts[this.sw], V(0, 6, 0), { stone: true }); }
}
export class Louse extends Enemy {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Louse', hp: 9, speed: 8.5, dmg: 12, r: .6, h: .95, blood: .8, score: 70, vox: 'louse', scale: rr(.9, 1.15), ...o }); }
  build() { const b = geo('lb', g => { g.ball(.36, 1, W, { s: [.9, .62, 1.3], p: [0, 0, .12] }); g.ball(.24, 1, W2, { s: [1, .8, 1], p: [0, .02, -.42] }); for (let i = 0; i < 4; i++) g.cone(.05, .2, 4, BN, { p: [0, .2, -.15 + i * .18], r: [.5, 0, 0] }); for (const s of [-1, 1]) g.cone(.04, .34, 4, BK, { p: [s * .1, -.04, -.68], r: [-1.5, 0, s * -.3] }); }); this.body = this.part(b); this.lg = []; for (let i = 0; i < 6; i++) { const u = this.part(geo('lu', g => g.cyl(.045, .035, .5, 5, W, { p: [0, -.25, 0] })), this.body, null, { sev: i > 1 }); const l = this.part(geo('ll', g => g.cone(.038, .62, 5, W2, { p: [0, -.31, 0], r: [Math.PI, 0, 0] })), u); this.lg.push([u, l]); } }
  voice(k) { this.G.snd('louse_chitter', { pos: this.pos, rate: k === 'die' ? .8 : 1.2 }); }
  ai(dt, P, G) { const d = this.to(P.pos), L = d.length(); if (this.st === 'wind') { this.move(dt, 0, 0, 0); this.face(d.x, d.z, 12, dt); if (this.t > .36) { this.st = 'leap'; this.t = 0; this.done = false; const T = .55; this.vel.set(d.x / T, 7.4 + (P.pos.y - this.pos.y) * 1.5, d.z / T); const m = Math.hypot(this.vel.x, this.vel.z); if (m > 20) { this.vel.x *= 20 / m; this.vel.z *= 20 / m; } this.ground = false; G.snd('louse_leap', { pos: this.pos }); } } else if (this.st === 'leap') { if (!this.done && this.pos.distanceTo(P.pos) < 1.7) { if (P.takeHit(this.dmg, this.center, this)) this.done = true; } if (this.ground && this.t > .2) { this.st = 'idle'; this.cd = rr(.9, 2); this.token(false); } } else { this.seek(dt, P, this.speed, this.cd > 0 ? 7 : 0); if (rnd() < dt * .5) G.snd('louse_chitter', { pos: this.pos, gain: .4 }); if (this.cd <= 0 && L < 9 && this.token(true)) { this.st = 'wind'; this.t = 0; this.warn(1.2); } } }
  pose(dt) { const sp = Math.hypot(this.vel.x, this.vel.z); this.ph += sp * dt * 2.6 + dt; const b = this.m(this.body), crouch = this.st === 'wind' ? -.16 : 0; b.position.set(0, .48 + crouch + Math.sin(this.ph * 2) * .03, 0); b.rotation.set(this.st === 'leap' ? clamp(this.vel.y * .06, -.6, .6) : this.st === 'wind' ? .2 : 0, 0, Math.sin(this.ph) * .06); const p = V(); this.lg.forEach(([u, l], i) => { if (this.parts[u].gone) return; const s = i % 2 ? 1 : -1, r = i >> 1, a = this.ph + (r + i % 2) * Math.PI, z = -.45 + r * .42; const ft = this.st === 'leap' ? V(s * .5, .1, z - .25) : V(s * .78, Math.max(0, Math.sin(a)) * .2, z + Math.cos(a) * .2); limb(this.m(u), this.m(l), V(s * .22, b.position.y, z * .6), ft, .5, .62, p.set(s * .4, 1, 0)); }); }
}
export class Chorister extends Enemy {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Chorister', hp: 12, speed: 4, dmg: 12, r: .6, h: 1.7, blood: 1.1, score: 100, fly: true, scale: 1.1, vox: 'scrubber', ...o }); this.pos.y = this.hy = rr(2.4, 4); this.cd = rr(1, 2.5); }
  build() { this.body = this.part(geo('cb', g => { g.box(.42, .5, .26, W, { p: [0, .1, 0], tx: 1.25 }); g.cone(.24, .9, 7, W2, { p: [0, -.55, 0], r: [Math.PI, 0, 0] }); for (let i = 0; i < 4; i++) g.box(.3, .03, .05, W2, { p: [0, -.02 + i * .1, -.14] }); g.cyl(.07, .1, .2, 6, W2, { p: [0, .43, 0] }); })); this.hd = this.part(geo('ch', g => { g.ball(.2, 1, W, { s: [.9, 1.25, 1], p: [0, .16, 0] }); g.ball(.09, 1, BK, { s: [.9, 1.5, .6], p: [0, .06, -.15] }); g.box(.2, .03, .04, BK, { p: [0, .24, -.17] }); }), this.body); this.halo = this.part(geo('chl', g => { g.ring(.36, .035, 14, 0x15151a); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.283; g.cone(.03, .2, 4, 0x15151a, { p: [Math.cos(a) * .46, Math.sin(a) * .46, 0], r: [0, 0, a - 1.57] }); } }), this.hd); this.wg = [-1, 1].map(s => this.part(geo('cw' + s, g => { for (let i = 0; i < 5; i++) g.plate([[0, 0], [s * (.9 - i * .1), .32 - i * .2], [s * (.95 - i * .12), .2 - i * .22], [s * .1, -.12 - i * .03]], .025, i % 2 ? W2 : W, { p: [0, -i * .03, i * .015] }); }), this.body, null, { sev: true })); }
  voice(k) { this.G.snd(k === 'die' ? 'scrubber_die' : 'husk_hurt', { pos: this.pos, rate: 1.4 }); }
  ai(dt, P, G) { const d = this.to(P.pos), L = d.length() || 1; this.face(d.x, d.z, 6, dt); const k = L > 13 ? 1 : L < 8 ? -1 : 0, s = this.strafe; let x = d.x / L * k + -d.z / L * s * .6, z = d.z / L * k + d.x / L * s * .6; if (rnd() < dt * .3) this.strafe *= -1; if (this.st === 'wind') { x *= .2; z *= .2; if (this.t > .75) { this.st = 'idle'; this.cd = rr(1.5, 2.6); this.token(false); const c = this.center; G.snd('chorister_shoot', { pos: c }); const n = G.act > 1 ? 3 : 1; for (let i = 0; i < n; i++) { const v = P.center.sub(c).normalize().applyAxisAngle(UP, (i - (n - 1) / 2) * .22); G.orb(c, v.multiplyScalar(16), this.dmg, this); } } } else if (this.cd <= 0 && L < 24) { this.st = 'wind'; this.t = 0; G.snd('chorister_charge', { pos: this.pos }); this.warn(1.2); } this.move(dt, x, z, this.speed, 3); this.vel.y = damp(this.vel.y, (this.hy + Math.sin(G.time * 1.7 + this.ph) * .5 - this.pos.y) * 3, 6, dt); }
  pose(dt) { if (this.stag > 0) this.vel.y -= 8 * dt; if (this.pos.y < .9) { this.pos.y = .9; this.vel.y = Math.max(0, this.vel.y); } const t = this.G.time * 7 + this.ph, b = this.m(this.body), h = this.m(this.hd); b.position.set(0, .8, 0); b.rotation.set(.2, 0, Math.sin(t * .3) * .08); h.position.set(0, 1.28, -.05); h.rotation.set(this.st === 'wind' ? .5 : 0, 0, 0); const H = this.m(this.halo); H.position.set(0, 1.46, .2); H.rotation.z = this.G.time * (this.st === 'wind' ? 9 : 1); this.wg.forEach((w, i) => { const s = i ? 1 : -1, m = this.m(w); m.position.set(s * .2, 1.0, .12); m.rotation.set(0, s * (.25 + Math.sin(t) * .3), s * Math.sin(t) * .45); }); this.mat.userData.u.uGlow.value.setRGB(this.st === 'wind' ? this.t * .35 : 0, 0, 0); }
}
export class Leech extends Enemy {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Leech', hp: 16, speed: 5, dmg: 8, r: .6, h: 1, blood: .6, score: 120, vox: 'scrubber', mass: 1.4, ...o }); this.full = 0; }
  build() { this.seg = []; for (let i = 0; i < 6; i++) { const r = .34 - Math.abs(i - 2) * .05; this.seg.push(this.part(geo('lc' + i, g => { g.ball(r, 1, i % 2 ? W2 : W, { s: [1.1, .85, 1] }); if (!i) { g.ring(r * .8, .05, 9, BK, { p: [0, 0, -.2] }); for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; g.cone(.03, .16, 3, BN, { p: [Math.cos(a) * r * .7, Math.sin(a) * r * .7, -.27], r: [-1.57, 0, 0] }); } } else g.cone(.05, .2, 4, BK, { p: [0, r * .8, 0] }); }), i ? this.seg[i - 1] : null)); } this.tr = []; }
  voice(k) { if (k === 'die') this.G.snd('scrubber_die', { pos: this.pos, rate: 1.1 - this.full * .4 }); else this.G.snd('husk_hurt', { pos: this.pos, rate: 1.5 }); }
  ai(dt, P, G) {
    if (this.retarget === undefined || (this.retarget -= dt) < 0) { this.retarget = .6; let b = .25, t = null; for (let i = 0; i < 26; i++) { const a = rnd() * 6.283, d = rr(0, 14), x = this.pos.x + Math.cos(a) * d, z = this.pos.z + Math.sin(a) * d, w = G.world.inside(x, z, 1) ? G.blood.wetAt(x, z) - d * .02 : 0; if (w > b) { b = w; t = V(x, 0, z); } } this.goal = t; }
    const g = this.goal || P.pos, d = this.to(g), L = d.length(); this.move(dt, L > .3 ? d.x / L : 0, L > .3 ? d.z / L : 0, this.speed * (1 - this.full * .45), 5); if (L > .3) this.face(d.x, d.z, 6, dt); const got = G.blood.dry(this.pos.x, this.pos.z, 1.15, dt * 3, true); if (got > 0) { this.full = Math.min(1, this.full + got * .006); this.hp = Math.min(this.maxHp * (1 + this.full * 1.5), this.hp + got * .25); this.suck = .25; } this.suck = (this.suck || 0) - dt; if (this.suck > 0) this.loop ||= G.sndLoop('scrubber_scrub_loop', { gain: .5, pos: this.pos }); else if (this.loop) { this.loop.stop(.1); this.loop = null; } this.loop?.set({ pos: this.pos }); this.blood = .6 + this.full * 3; this.bl = this.full * .7; this.r = .6 + this.full * .5; if (this.cd <= 0 && this.pos.distanceTo(P.pos) < 1.5) { this.cd = 1.2; P.takeHit(this.dmg, this.center, this); }
  }
  onDie() { if (this.full > .5) { const G = this.G, p = this.center; G.snd('wineskin_burst', { pos: p }); G.style.add(120, 'POPPED'); for (let i = 0; i < 110; i++) { const a = rnd() * 6.283, s = rr(2, 11); G.blood.drop(p.x, p.y, p.z, Math.cos(a) * s, rr(2, 12), Math.sin(a) * s, rr(.03, .1)); } G.cam.kick(.35); } }
  pose(dt) { this.ph += dt * (4 + Math.hypot(this.vel.x, this.vel.z)); const s = 1 + this.full * 1.15; this.seg.forEach((q, i) => { const m = this.m(q); m.position.set(Math.sin(this.ph - i * .8) * .1 * (i ? 1 : .4), .28 * s + Math.max(0, Math.sin(this.ph - i * .9)) * .14, (i - 1.5) * .36 * s); m.scale.setScalar(s * (1 + Math.sin(this.ph * 2 - i) * .07)); m.rotation.y = Math.cos(this.ph - i * .8) * .25; }); }
}
// Act 2: kneels, paints you with a thread of ink, then puts a bolt through the room. CLANG it back.
export class Bolter extends Human {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Bolter', hp: 12, speed: 4.4, dmg: 18, score: 120, scale: 1.12, vox: 'husk', gk: 'b', pal: ASH, ...o }); this.pitch = 1.25; this.cd = rr(.8, 2.2); }
  dress() { this.bow = this.part(geo('xbow', g => { g.box(.09, .1, 1.1, IR, { p: [0, 0, -.25] }); for (const s of [-1, 1]) { g.box(.62, .07, .08, IR2, { p: [s * .3, .02, -.66], r: [0, s * -.35, 0] }); } g.cyl(.018, .018, .9, 5, W2, { p: [0, .08, -.4], r: [1.571, 0, 0] }); g.cone(.05, .2, 4, BK, { p: [0, .08, -.92], r: [-1.571, 0, 0] }); }), this.la[1], null, { iron: true }); this.hood = this.part(geo('kettle', g => { g.cyl(.33, .36, .035, 12, IR, { p: [0, .24, 0] }); g.ball(.185, 1, IR, { s: [1, .75, 1], p: [0, .26, 0] }); g.box(.035, .05, .36, IR2, { p: [0, .39, 0] }); g.box(.2, .07, .05, IR, { p: [0, .13, -.15] }); }), this.head); }
  ai(dt, P, G) {
    const d = this.to(P.pos), L = d.length();
    if (this.st === 'wind') { this.move(dt, 0, 0, 0); if (this.t < .85) { this.face(d.x, d.z, 9, dt); this.aimAt = P.center; } this.line ||= G.line(); G.setLine(this.line, this.muzzle(), this.aimAt, this.t); if (this.t > 1.05) { this.st = 'idle'; this.cd = rr(1.8, 3); this.token(false); this.unline(); const m = this.muzzle(); G.snd('sword_throw', { pos: m, rate: 1.4 }); G.orb(m, this.aimAt.clone().sub(m).normalize().multiplyScalar(44), this.dmg, this, true); this.kick = .25; } }
    else { const k = L < 7 ? -1 : 0; if (k) { this.move(dt, -d.x / L, -d.z / L, this.speed); this.face(d.x, d.z, 7, dt); } else this.seek(dt, P, this.speed, 15); if (this.cd <= 0 && L < 32 && L > 3 && this.token(true)) { this.st = 'wind'; this.t = 0; this.warn(1.95); G.snd('charge_ready', { pos: this.pos, gain: .6 }); } }
    this.kick = Math.max(0, (this.kick || 0) - dt);
  }
  muzzle() { const f = fwd(this.yaw); return V(this.pos.x + f.x * .9, this.pos.y + (this.st === 'wind' ? 1.05 : 1.35), this.pos.z + f.z * .9); }
  unline() { if (this.line) { this.G.scene.remove(this.line); this.line = null; } }
  onStagger() { this.unline(); } remove() { super.remove(); this.unline(); }
  act(T, H, F) { const a = this.st === 'wind'; H[1].set(.12, a ? 1.0 : 1.05, -.42); H[0].set(-.1, a ? 1.02 : 1.0, -.72); T.lean = a ? .12 : .2; if (a) { T.y = .66; F[0].set(-.16, 0, -.38); F[1].set(.2, 0, .42); } if (this.kick > 0) { T.lean = -.25; H[0].y += .25; } this.snap = 15; }
  posed() { const b = this.m(this.bow), h = this.hand[1], hd = this.m(this.head), c = this.m(this.hood); b.position.set(h.x, h.y + .06, h.z); b.rotation.set(this.kick > 0 ? .5 : 0, .18, 0); c.position.copy(hd.position); c.rotation.copy(hd.rotation); }
}
// Act 3: the king's banner. Everyone near it stops flinching. Cut the banner, and they all fall apart.
export class Banner extends Human {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Bannerman', hp: 34, speed: 3.6, dmg: 14, r: .6, h: 2.3, mass: 1.8, blood: 1.5, score: 240, scale: 1.25, vox: 'husk', gk: 'n', bulk: 1.1, pal: DARK, ...o }); this.pitch = .8; }
  dress() { this.fl = this.part(geo('flag', g => { g.cyl(.035, .035, 3.9, 6, IR, { p: [0, .9, 0] }); g.cone(.1, .4, 4, IR2, { p: [0, 3.0, 0] }); g.box(1.35, .07, .07, IR, { p: [0, 2.6, 0] }); g.plate([[-.6, 2.56], [.6, 2.56], [.6, 1.1], [.3, 1.4], [0, .95], [-.3, 1.4], [-.6, 1.1]], .03, W); g.plate([[-.22, 2.2], [-.1, 2.0], [0, 2.3], [.1, 2.0], [.22, 2.2], [.2, 1.75], [-.2, 1.75]], .05, BK); }), this.la[1], null, { iron: true }); }
  ai(dt, P, G) { this.seek(dt, P, this.speed, 11); this.pulse = (this.pulse || 0) - dt; if (this.pulse <= 0) { this.pulse = .5; let n = 0; for (const e of G.enemies) if (e !== this && !e.boss && e.st !== 'spawn' && e.pos.distanceTo(this.pos) < 11) { e.rage = G.time + .8; e.rageGlow = true; n++; } this.beat = ((this.beat || 0) + 1) % 4; if (n && !this.beat) G.ring(this.pos, 11, true); } }
  act(T, H) { H[1].set(.34, 1.15, -.32); H[0].set(.24, .8, -.3); T.lean = .05; }
  posed() { const f = this.m(this.fl), h = this.hand[1]; f.position.set(h.x, h.y - .2, h.z); f.rotation.set(Math.sin(this.G.time * 2 + this.ph) * .06, 0, Math.sin(this.G.time * 1.6) * .05); }
  onDie() { const G = this.G; G.style.add(160, 'NO KING, NO BANNER'); for (const e of G.enemies) if (e !== this && !e.boss && e.rage > G.time) { e.rage = 0; if (!e.owed) e.stagger(1.8); } G.ring(this.pos, 11, true); }
}
// A coffin that walks. Iron all over, except one red seam: cut along it and he comes apart whole.
export class Casket extends Enemy {
  constructor(G, x, z, o = {}) { super(G, x, z, { name: 'a Casket', hp: 46, speed: 3.4, dmg: 22, r: .72, h: 2.9, mass: 4.5, blood: 3, score: 240, scale: 1.16, vox: 'husk', ...o }); this.pitch = .45; this.tilt = 0; this.wob = 0; this.seam = pick(G.act ? [0, Math.PI / 2, Math.PI / 4, -Math.PI / 4] : [0, Math.PI / 2]); this.parts[this.sm].mesh.userData.a = this.seam; }
  build() {
    this.body = this.part(geo('cask', g => { const o = k => [[-.4, 0], [-.66, 1.62], [-.42, 2.3], [.42, 2.3], [.66, 1.62], [.4, 0]].map(([x, y]) => [x * k, 1.15 + (y - 1.15) * k]); g.plate(o(1), .62, 0x2b2c32); g.plate(o(.9), .74, 0x4b4c55); g.plate(o(.78), .8, 0x2f3036); for (const y of [.5, 1.75]) g.box(1.28 + (y - .5) * .1, .12, .78, IR2, { p: [0, y, 0] }); for (const [x, y] of [[-.5, .5], [.5, .5], [-.55, 1.75], [.55, 1.75]]) g.cone(.07, .16, 4, IR2, { p: [x, y, -.44], r: [-1.57, 0, 0] }); for (let i = 0; i < 5; i++) { const a = (i / 4 - .5) * 1.9; g.spike([Math.sin(a) * .42, 2.2 + Math.cos(a) * .08, 0], [Math.sin(a), Math.cos(a), 0], .055, .5 + .2 * Math.cos(a), 4, IR2); }
      g.ball(.2, 1, W, { s: [.85, 1.15, .6], p: [0, 2.02, -.38] }); for (const q of [-1, 1]) g.ball(.045, 0, BK, { p: [q * .07, 2.05, -.49] }); g.ball(.05, 0, BK, { s: [1, 1.7, 1], p: [0, 1.91, -.48] }); }), null, null, { iron: true });
    this.sm = this.part(geo('caskseam', g => { g.box(1.3, .085, .1, 0xd00018); }), this.body, null, { mat: this.smat = inkMaterial('body') });
    this.lg = [0, 1].map(i => this.part(geo('caskleg', g => { g.cyl(.1, .07, .5, 6, W, { p: [0, -.22, 0] }); g.box(.17, .09, .32, W2, { p: [0, -.46, -.07] }); }), this.body)); this.am = [0, 1].map(i => this.part(geo('caskarm', g => { g.cyl(.065, .05, 1.15, 6, W, { p: [0, -.55, 0] }); for (let k = -1; k <= 1; k++) g.cone(.03, .32, 4, BK, { p: [k * .05, -1.25, 0], r: [Math.PI, 0, k * .2] }); }), this.body, null, { sev: true }));
  }
  get down() { return this.st === 'down'; }
  get center() { const f = fwd(this.yaw), k = Math.sin(this.tilt); return V(this.pos.x + f.x * k * 1.4, this.pos.y + .5 + 1 * Math.cos(this.tilt), this.pos.z + f.z * k * 1.4); }
  hurt(c) {
    const G = this.G; if (this.dead) return; const along = Math.abs(Math.sin(c.ang - this.seam)) < .5 && c.src !== 'shock' && c.src !== 'body'; if (c.dmg > 50) return super.hurt(c);
    if (along || this.down) { if (along) { G.style.add(160, 'ALONG THE LINE'); G.nick(.1); c = { ...c, dmg: 12 }; } return super.hurt(c); }
    if (this.strong(c) || G.player.s.fell) { G.sparks(c.at, 14); G.snd('doorman_block', { pos: c.at }); return super.hurt({ ...c, dmg: Math.min(c.dmg * .45, 2) }); }
    if (c.src === 'light') G.player.bounce(this, c.at); else G.sparks(c.at, 12); return 'block';
  }
  ai(dt, P, G) {
    const d = this.to(P.pos), L = d.length();
    if (this.st === 'wind') { this.move(dt, 0, 0, 0); if (this.t < .5) this.face(d.x, d.z, 5, dt); this.tilt = -.22 * Math.min(1, this.t * 3); if (this.t > .8) { this.st = 'fall'; this.t = 0; G.snd('boss_step', { pos: this.pos }); } }
    else if (this.st === 'fall') { this.tilt = -.22 + Math.min(1, this.t / .24) ** 2 * 1.75; if (this.t > .24) { this.st = 'down'; this.t = 0; this.token(false); G.snd('slam_impact', { pos: this.pos, gain: .8 }); G.cam.kick(.45); const c = this.center; G.ring(c, 2.6); for (let i = 0; i < 24; i++) G.sparkL.push({ x: c.x, y: .2, z: c.z, vx: rr(-9, 9), vy: rr(1, 7), vz: rr(-9, 9), t: rr(.2, .4) }); this.strike(3.5, .5, this.dmg, { knock: 14, unblockable: true }); } }
    else if (this.st === 'down') { this.move(dt, 0, 0, 0); this.tilt = 1.53; if (this.t > 1.5) { this.st = 'rise'; this.t = 0; } }
    else if (this.st === 'rise') { this.tilt = 1.53 * (1 - smooth(Math.min(1, this.t / .5))); if (this.t > .5) { this.st = 'idle'; this.tilt = 0; this.cd = rr(1.2, 2.2); } }
    else { this.tilt = 0; this.seek(dt, P, this.speed); if (this.cd <= 0 && L < 3.9 && this.token(true)) { this.st = 'wind'; this.t = 0; this.warn(2.6, 1.8, true); } }
  }
  stagger(t) { if (this.st === 'fall' || this.st === 'down') return; this.wob = 1; if (this.hp > 0 && this.st === 'wind') return; super.stagger(Math.min(t, .25)); }
  pose(dt) {
    const sp = Math.hypot(this.vel.x, this.vel.z), ol = this.ph; this.ph += sp * dt * 2.1; if (sp > 1 && Math.floor(ol / Math.PI) !== Math.floor(this.ph / Math.PI)) this.G.snd('doorman_step', { pos: this.pos, gain: .45 }); this.wob = Math.max(0, this.wob - dt * 3); const w = Math.sin(this.ph) * .13 * clamp(sp / 3, 0, 1) + Math.sin(this.G.time * 40) * .05 * this.wob + (this.st === 'wind' ? Math.sin(this.t * 60) * .03 : 0), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-this.tilt, 0, w)), up = .42 * Math.cos(clamp(this.tilt, 0, 1.57)) + .38 * Math.sin(Math.max(0, this.tilt));
    const set = (i, x, y, z, e) => { const m = this.m(i); m.position.set(x, y, z).applyQuaternion(q); m.position.y += up; m.quaternion.copy(q); if (e) m.quaternion.multiply(e); }; set(this.body, 0, 0, 0); const T = THREE.Quaternion, E = THREE.Euler; set(this.sm, 0, 1.12, -.4, new T().setFromEuler(new E(0, 0, this.seam))); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, c = Math.sin(this.ph + i * Math.PI) * clamp(sp / 3, 0, 1); set(this.lg[i], s * .22, .06, 0, new T().setFromEuler(new E(c * .6, 0, 0))); if (!this.parts[this.am[i]].gone) set(this.am[i], s * .62, 1.55, -.1, new T().setFromEuler(new E(this.st === 'wind' || this.tilt > .3 ? 2.2 : .35 + c * .4, 0, s * .28))); }
    this.smat.userData.u.uGlow.value.setRGB(.55 + .3 * Math.sin(this.G.time * 6), 0, .02); this.smat.userData.u.uBlood.value = 0;
  }
  remove() { super.remove(); this.smat.dispose(); }
}
export const KINDS = { casket: Casket, bolter: Bolter, banner: Banner,  husk: Husk, wineskin: Wineskin, doorman: Doorman, paladin: Paladin, louse: Louse, chorister: Chorister, leech: Leech };
