// One rule per arena. Each comes out of the place itself, threatens everybody in it, and can be turned on the others.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, rnd, rr, UP, pick } from './util.js';
import { Geo, bufferGeo } from './geo.js';
import { inkMaterial } from './ink.js';
import { model } from './models.js';
import { sliceArrays, bake, toGeometry } from './slice.js';

const hatch = (move) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -5, uniforms: { k: { value: 0 }, t: { value: 0 }, s: { value: new THREE.Vector2(1, 1) }, m: { value: move ? 1 : 0 } }, vertexShader: 'varying vec2 u; uniform vec2 s; void main(){ u=(uv-.5)*s; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 u; uniform vec2 s; uniform float k,t,m; void main(){ vec2 e=abs(u)/(s*.5); float rim=max(step(1.-.28/s.x,e.x),step(1.-.28/s.y,e.y)); if(m<-.5){ float h=step(.45,fract((u.x+u.y)*.55-t*.9)); float p=.5+.5*sin(t*(7.+k*16.)); gl_FragColor=vec4(mix(vec3(.55,0.,.02),vec3(.95,.02,.05),p),max(rim,h)*(.55+.3*p)); return; } if(m>.5){ float c=fract((u.x-t+abs(u.y)*.55)/2.2); float a=step(.5,c)*step(c,.68); if(max(a*step(e.y,.86),step(.93,e.y))<.5) discard; gl_FragColor=vec4(vec3(.03),.55); return; } float on=step(1.-e.y*.0-k,1.-abs(u.x/s.x+.5)*1.); float h=step(.5,fract((u.x+u.y)*.9)); if(max(rim,h*on)<.5) discard; gl_FragColor=vec4(mix(vec3(.02),vec3(.75,0.,.03),step(.999,k)*.8),.85); }` }); // m: chevrons on a belt. else: the floor darkens from one end to the other, then it lands
export const mark = (G, x, z, w, l, yaw, move) => { const g = new THREE.PlaneGeometry(1, 1); g.rotateX(-Math.PI / 2); const m = new THREE.Mesh(g, hatch(move)); m.material.uniforms.s.value.set(l, w); m.scale.set(l, 1, w); m.position.set(x, .06, z); m.rotation.y = yaw; G.world.g.add(m); return m; };

class Rule {
  constructor(G) { this.G = G; this.t = 0; this.W = G.world; }
  add(geo, mat) { const m = new THREE.Mesh(geo, mat || this.W.mat); m.castShadow = m.receiveShadow = true; this.W.g.add(m); return m; }
  // everything standing in `test` gets it
  crush(test, dmg, label, push = () => V(0, .4, 0), n = () => V(rr(-.4, .4), 1, rr(-.4, .4)).normalize()) { const G = this.G; let k = 0; for (const e of G.enemies.slice()) if (!e.dead && e.st !== 'spawn' && test(e.pos, e)) { e.hurt({ n: n(e), at: e.center, push: push(e), dmg, ang: rnd() * 3, launch: 6, src: 'shock' }); if (e.dead) k++; } if (k) G.style.add(70 * k, label); return k; }
  hit(dmg, from, name, knock = 14, o = {}) { return this.G.player.takeHit(dmg, from, null, { knock, name, unblockable: true, ...o }); }
}

// ---------- 2. a censer the weight of a house, swinging down the aisle. Hit it
class Censer extends Rule {
  static card = ['THE CENSER', 'It flattens anyone. Hit it, and you choose who'];
  constructor(G) {
    super(G); this.L = 20.6; this.top = V(0, 23.4, 0); this.a = V(0, 0, .8); this.v = V(); this.seen = new Map(); this.mine = 0;
    const g = new Geo(); g.ball(1.55, 1, 0x3a3b42); g.ring(1.6, .17, 14, 0x777b86, { r: [1.571, 0, 0] }); g.ring(1.6, .17, 14, 0x777b86); for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283; g.spike([Math.cos(a) * 1.5, 0, Math.sin(a) * 1.5], [Math.cos(a), 0, Math.sin(a)], .2, .75, 4, 0x777b86); g.box(.14, .5, .1, 0x0b0b0e, { p: [Math.cos(a) * 1.2, .9, Math.sin(a) * 1.2], r: [0, -a + 1.571, 0] }); } g.cone(.7, 1.3, 7, 0x2b2c32, { p: [0, 1.9, 0] }); this.ball = this.add(g.build(), inkMaterial('body'));
    const c = new Geo(); for (let i = 0; i < 26; i++) c.box(i % 2 ? .34 : .12, .95, i % 2 ? .12 : .34, 0x2b2c32, { p: [0, -i * .78 - .4, 0] }); this.chain = this.add(c.build(), inkMaterial('body')); this.p = V(); this.pp = V(); this.place();
  }
  place() { const d = V(Math.sin(this.a.x), -Math.cos(this.a.x) * Math.cos(this.a.z), Math.sin(this.a.z)).normalize(); this.pp.copy(this.p); this.p.copy(this.top).addScaledVector(d, this.L); const q = new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d); this.ball.position.copy(this.p); this.ball.quaternion.copy(q); this.chain.position.copy(this.top); this.chain.quaternion.copy(q); }
  update(dt) {
    if (!dt) return; const G = this.G, P = G.player; this.t += dt; this.mine = Math.max(0, this.mine - dt); for (const k of ['x', 'z']) { this.v[k] -= Math.sin(this.a[k]) * 2.35 * dt; this.a[k] += this.v[k] * dt; } this.v.x *= 1 - dt * .5; const E = this.v.z ** 2 / 2 + 2.35 * (1 - Math.cos(this.a.z)), W = 2.35 * (1 - Math.cos(.74)); this.v.z *= 1 + clamp(W - E, -.5, .5) * dt * .5; this.a.x = clamp(this.a.x, -.42, .42); this.a.z = clamp(this.a.z, -1.15, 1.15); this.place();
    const vel = V().subVectors(this.p, this.pp).multiplyScalar(1 / dt), sp = Math.hypot(vel.x, vel.z); if (Math.sign(this.a.z) !== this.sg) { this.sg = Math.sign(this.a.z); if (sp > 6) G.snd('swing_heavy', { pos: this.p, rate: .42, gain: 1 }); } if (Math.sign(this.v.z) !== this.sv) { this.sv = Math.sign(this.v.z); G.snd('column_crack', { pos: this.p, gain: .25, rate: .6 }); }
    if (this.p.y > 5.5 || sp < 3) return; const d = vel.clone().setY(0).normalize(), near = (q, r, y) => Math.hypot(q.x - this.p.x, q.z - this.p.z) < r && Math.abs(q.y + 1 - this.p.y) < y;
    this.crush((q, e) => near(q, 2.1 + e.r, 3.4) && (this.seen.get(e) || 0) < this.t && this.seen.set(e, this.t + .6), this.mine ? 9 : 5, this.mine ? 'BATTER UP' : 'SWEPT', () => d.clone(), () => V(d.x * .3, 1, d.z * .3).normalize());
    if (!(this.mine > 1.2) && near(P.pos, 2.15, 2.6)) { const r = P.takeHit(18, this.p, null, { knock: 20, name: 'the censer' }); if (r === 'parry') this.smack(V(0, 0, -Math.sign(vel.z)), 1.3); }
    for (const c of this.W.cols) if (c.h > 2 && Math.hypot(c.x - this.p.x, c.z - this.p.z) < 1.7 + c.r) G.cutColumn(c, V(d.x * .4, .9, d.z * .4).normalize(), V(c.x, 1.7, c.z), d);
  }
  smack(f, k) { const G = this.G; this.mine = 2; this.v.z = clamp(f.z * 1.5 * k, -1.75, 1.75); this.v.x = clamp(f.x * .75 * k, -.75, .75); G.snd('clang_parry', { pos: this.p, rate: .6 }); G.snd('boss_slam', { pos: this.p, gain: .5 }); G.sparks(this.p, 26); G.freeze(.07); G.cam.kick(.55); G.style.add(50, 'RINGS LIKE A BELL'); }
  cut(test, S, P) { if (!S.hit.has(this) && this.p.y < 6 && test(this.p, 1.8, 3.4)) { S.hit.add(this); this.smack(S.f, S.heavy ? 1.3 : 1); } }
}

// ---------- 3. the crypt does not accept bodies in two pieces
class Twice extends Rule {
  static card = ['THE DEAD GET UP', 'Two halves find each other again. Cut every body twice'];
  constructor(G) { super(G); this.q = []; }
  killed(e, bodies) { if (e.risen || !bodies || bodies.length < 2 || e.name !== 'a Husk' || this.q.length > 7) return; this.q.push({ b: bodies, t: rr(6, 8) }); }
  update(dt) {
    const G = this.G; for (let i = this.q.length - 1; i >= 0; i--) { const q = this.q[i]; q.t -= dt; if (q.b.some(b => b.dead)) { this.q.splice(i, 1); continue; } const c = V(); q.b.forEach(b => c.add(b.mesh.position)); c.multiplyScalar(1 / q.b.length);
      if (q.t < 1.7) { if (!q.w) { q.w = 1; G.snd('husk_hurt', { pos: c, rate: .5 }); } for (const b of q.b) { b.rest = 0; b.v.addScaledVector(V().subVectors(c, b.mesh.position).setY(0), dt * 9); if (rnd() < dt * 9) { b.v.y += 2.2; b.w.set(rr(-5, 5), rr(-5, 5), rr(-5, 5)); } } if (rnd() < dt * 30) G.blood.drop(c.x + rr(-.6, .6), .2, c.z + rr(-.6, .6), 0, rr(2, 6), 0, rr(.03, .07)); }
      if (q.t <= 0) { this.q.splice(i, 1); if (G.enemies.length > 20 || !this.W.inside(c.x, c.z, 1)) continue; for (const b of q.b) { const j = G.gore.list.indexOf(b); if (j >= 0) G.gore.list.splice(j, 1); G.gore.kill(b); } const e = G.spawn('husk', V(c.x, 0, c.z), true); e.risen = true; e.bl = .85; e.stag = .7; e.pos.y = .3; e.vel.y = 5; e.ground = false; G.blood.burst(e.center, UP, 24, 8, .8, .07); G.snd('limb_off', { pos: c, rate: .7 }); }
    }
  }
}

// ---------- 5. belts that run into rollers
class Belts extends Rule {
  static card = ['THE FLOOR EATS', 'The belts never stop. Whatever reaches the end is minced'];
  constructor(G) {
    super(G); const X = this.X = this.W.b.hx - 1.5; this.b = [[5.4, 1], [-5.4, -1]].map(([z, d]) => { const m = mark(G, 0, z, 4.4, X * 2, d > 0 ? 0 : Math.PI, true); const g = new Geo(); g.cyl(.95, .95, 4.5, 12, 0x3a3b42, { r: [1.571, 0, 0] }); for (let i = 0; i < 9; i++) for (let k = -3; k <= 3; k++) { const a = (i + (k & 1) * .5) / 9 * 6.283; g.spike([Math.cos(a) * .9, Math.sin(a) * .9, k * .62], [Math.cos(a), Math.sin(a), 0], .17, .55, 4, 0x777b86); } const r = [.55, 2.35].map(y => { const o = this.add(g.build(), inkMaterial('body')); o.position.set(d * (X + .9), y, z); return o; }); const f = new Geo(); for (const s of [-1, 1]) f.box(1.9, 4, .5, 0x55545a, { p: [d * (X + .9), 2, z + s * 2.6] }); f.box(1.9, .6, 5.7, 0x77767b, { p: [d * (X + .9), 4.2, z] }); this.add(f.build()); return { z, d, m, r, loop: 0 }; });
  }
  on(p, b) { return Math.abs(p.z - b.z) < 2.2 && Math.abs(p.x) < this.X + 1 && p.y < .6; }
  update(dt) {
    const G = this.G, P = G.player; this.t += dt; const v = 6.2;
    for (const b of this.b) { b.m.material.uniforms.t.value = this.t * v; b.r[0].rotation.z = -b.d * this.t * 5; b.r[1].rotation.z = b.d * this.t * 5; const end = p => p.x * b.d > this.X - .6, at = V(b.d * this.X, 1.3, b.z), chew = (n = 1) => { G.snd('limb_off', { pos: at, rate: .7 }); G.snd('wineskin_burst', { pos: at, gain: .5 * n, rate: 1.2 }); for (let i = 0; i < 50 * n; i++) G.blood.drop(at.x, rr(.6, 2.6), at.z + rr(-2, 2), -b.d * rr(3, 15), rr(0, 9), rr(-4, 4), rr(.04, .11)); };
      if (P.ground && !P.dead && this.on(P.pos, b) && !P.slide) P.pos.x += b.d * v * dt * (P.dashT > 0 ? 0 : 1); if (this.on(P.pos, b) && P.pos.x * b.d > this.X - .9) { if (this.hit(15, at, 'the rollers', 22)) { chew(.4); P.vel.x = -b.d * 20; P.vel.y = 7; P.ground = false; } P.pos.x = b.d * (this.X - 1); }
      for (const e of G.enemies.slice()) if (!e.fly && e.st !== 'spawn' && this.on(e.pos, b)) { e.pos.x += b.d * v * dt; if (end(e.pos)) { e.hurt({ n: V(1, .2, 0).normalize(), at: e.center, push: V(-b.d * .4, .4, 0), dmg: 60, ang: 0, src: 'shock' }); G.style.add(80, 'MINCED'); chew(); } }
      for (let i = G.gore.list.length - 1; i >= 0; i--) { const q = G.gore.list[i], m = q.mesh.position; if (m.y > 1.2 || Math.abs(m.z - b.z) > 2.2 || Math.abs(m.x) > this.X + 1) continue; m.x += b.d * v * dt; if (end(m)) { G.gore.list.splice(i, 1); G.gore.kill(q); if (!q.stone) chew(.3); else G.sparks(at, 12); } } }
  }
}

// ---------- 6. the pit fills
class Tide extends Rule {
  static card = ['THE PIT FILLS', 'When it rumbles, blood comes up. Slide, and drink all of it'];
  constructor(G) { super(G); this.next = 13; this.r = 99; }
  update(dt) {
    const G = this.G; this.t += dt; if (G.cleared) return; if (this.t > this.next - 1.7 && !this.w) { this.w = 1; G.snd('boss_roar', { gain: .5, rate: .45 }); G.snd('column_crack', { gain: .7 }); } if (this.w === 1) { G.cam.kick(.2); if (rnd() < dt * 50) { const a = rnd() * 6.283, q = rr(0, 3); G.blood.drop(Math.sin(a) * q, .2, Math.cos(a) * q, 0, rr(5, 15), 0, rr(.05, .13)); } }
    if (this.t > this.next) { this.next = this.t + 23; this.w = 0; this.r = 0; G.snd('blood_rain', { gain: .9 }); G.snd('wineskin_burst', { gain: .8, rate: .6 }); G.ui.banner('DRINK', 1); for (let i = 0; i < 2 && G.enemies.length < 18; i++) G.spawn('leech', this.W.spot(G.player.pos, 6, 14)); }
    if (this.r < this.W.b.r - 2) { const o = this.r; this.r += dt * 11; if (Math.floor(o / 1.5) !== Math.floor(this.r / 1.5)) { const n = Math.ceil(3 + this.r * 1.1); for (let i = 0; i < n; i++) { const a = (i + rnd()) / n * 6.283; G.blood.stamp(Math.sin(a) * this.r, Math.cos(a) * this.r, rr(5, 8), { wet: 1, stain: .8 }); if (i % 2) G.blood.drop(Math.sin(a) * this.r, .2, Math.cos(a) * this.r, Math.sin(a) * 4, rr(4, 9), Math.cos(a) * 4, rr(.05, .12)); } } for (const e of G.enemies) { const d = Math.hypot(e.pos.x, e.pos.z); if (!e.fly && d > o && d <= this.r && e.name !== 'a Leech') e.stagger(.9); } }
  }
}

// ---------- 7. the bridge goes, from both ends
// A centipede the length of the bridge. It comes out of the dark, over the rail, and goes back down through the floor
class Wyrm {
  constructor(G, k, z, X) {
    this.G = G; this.dead = false; this.root = new THREE.Group(); this.mat = inkMaterial('body'); this.mat.userData.u.uHs.value = 1.7; this.parts = []; const P = g => { const m = new THREE.Mesh(g, this.mat); this.root.add(m); this.parts.push({ mesh: m }); return m; }; this.S = 1.75; const s = k > 0 ? 1 : -1;
    this.c = new THREE.CatmullRomCurve3([V(s * (X + 26), -58, z + 6 * k), V(s * (X + 15), -26, z + 4 * k), V(s * (X + 7), 3, z + 1), V(s * (X - 3), 15, z), V(s * 1.5, 13.5, z), V(-s * 2, 3, z), V(-s * 3, -9, z), V(-s * 2, -34, z - 3 * k), V(0, -72, z - 6 * k)]); this.L = this.c.getLength(); this.hit = 0; for (let i = 0; i <= 200; i++) if (this.c.getPointAt(i / 200).y < 1.5 && i > 90) { this.hit = i / 200 * this.L; break; }
    this.h = P(model('t_head')); this.pt = [0, 1, 2, 3, 4].map(() => P(model('t_petal'))); this.b = Array.from({ length: 15 }, () => [P(model('t_body')), P(model('t_al')), P(model('t_ar'))]); this.at(0, 0);
  }
  at(d, t) { // d: how far along the head is
    const S = this.S, up = V(), look = (m, p, f, k) => { const y = f, z0 = V(0, 0, 1).addScaledVector(y, -y.z); z0.normalize(); const x = V().crossVectors(y, z0); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z0)); m.position.copy(p); m.scale.setScalar(k); }, pt = q => this.c.getPointAt(clamp(q / this.L, 0, 1)), tn = q => this.c.getTangentAt(clamp(q / this.L, 0, 1));
    const p = pt(d), f = tn(d); this.h.position.copy(p); this.h.quaternion.setFromUnitVectors(V(0, 0, -1), f); this.h.scale.setScalar(S); this.pt.forEach((m, i) => { const R = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, 0, i / 5 * 6.283 + t * 2)); m.position.copy(V(0, .5, -.34).multiplyScalar(S).applyQuaternion(R).applyQuaternion(this.h.quaternion).add(p)); m.quaternion.copy(this.h.quaternion).multiply(R).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(d > this.hit - 9 ? -.3 : .95, 0, 0))); m.scale.setScalar(S); });
    this.b.forEach(([b, l, r], i) => { const q = d - (1.45 + i * .9) * S, k = S * (1 - Math.max(0, i - 8) * .07); look(b, pt(q), tn(q), k); [l, r].forEach((m, j) => { m.position.copy(b.position); m.scale.setScalar(k); m.quaternion.copy(b.quaternion).multiply(new THREE.Quaternion().setFromEuler(new THREE.Euler(-1.1 + Math.sin(t * 18 - i * .95 + j * 3.14) * .55, 0, (j ? 1 : -1) * .15))); }); });
  }
}

class Collapse extends Rule {
  static card = ['IT EATS THE BRIDGE', 'Floor turns red: run to the middle. Whoever stays goes down with it'];
  constructor(G) { super(G); this.cuts = [[1, 23], [4, 13.5]]; this.sec = []; this.fall = []; let out = this.W.b.hz + 1.2; for (const [w, z] of this.cuts) { this.sec.push({ w, z, out, m: this.take(z, out) }); out = z; }
    const g = new Geo(); for (const s of this.sec) for (const k of [-1, 1]) { let x = -this.W.b.hx, z = 0; while (x < this.W.b.hx) { const l = rr(.5, 1.3), q = rr(-.35, .35); const a = Math.atan2(q - z, l); g.box(Math.hypot(l, q - z) + .06, .03, rr(.1, .24), 0x0b0b0e, { p: [x + l / 2, .02, k * s.z + (z + q) / 2], r: [0, -a, 0] }); if (rnd() < .5) g.box(rr(.6, 1.6), .03, .07, 0x0b0b0e, { p: [x + l, .02, k * s.z + q + k * .5], r: [0, rr(.8, 2.2), 0] }); x += l; z = q; } } this.add(g.build()).castShadow = false; } // the floor says where it will break long before it does
  take(a, b) { // lift every triangle of this stretch out of the arena mesh, so it can fall
    const src = this.W.g.children.find(o => o.isMesh && o.material === this.W.mat && o.geometry.attributes.position.count > 3000), A = src.geometry.attributes, P = A.position.array, keep = [], go = []; for (let i = 0; i < P.length / 3; i += 3) { const z = Math.abs(P[i * 3 + 2] + P[i * 3 + 5] + P[i * 3 + 8]) / 3, y = (P[i * 3 + 1] + P[i * 3 + 4] + P[i * 3 + 7]) / 3, x = Math.abs(P[i * 3] + P[i * 3 + 3] + P[i * 3 + 6]) / 3; (z > a && z <= b && y > -9.6 && y < 8.5 && x < this.W.b.hx + 1.6 ? go : keep).push(i); }
    const mk = l => { const g = ['position', 'normal', 'color', 'meat'].map(n => { const w = A[n].itemSize, s = A[n].array, d = new Float32Array(l.length * 3 * w); l.forEach((i, k) => d.set(s.subarray(i * w, (i + 3) * w), k * 3 * w)); return d; }); return bufferGeo(...g); }; const g = mk(go), k = mk(keep); src.geometry.dispose(); src.geometry = k; return this.add(g);
  }
  update(dt) {
    const G = this.G, W = this.W, P = G.player, T = 3.1; this.t += dt; const s = this.sec[0];
    if (s && G.wi >= s.w && !this.w && !G.cleared && G.enemies.length > 2) { const z = (s.z + W.b.hz) / 2; this.w = { t: 0, s, m: [-1, 1].map(k => { const m = mark(G, 0, k * z, W.b.hz - s.z, W.b.hx * 2, 0); m.material.uniforms.m.value = -1; return m; }), y: [-1, 1].map(k => new Wyrm(G, k, k * z, W.b.hx)) }; G.extra = this.w.y; this.sec.shift(); G.ui.banner('RUN', 1); G.snd('boss_roar', { rate: .55 }); G.snd('chorister_charge', { gain: .8, rate: .5 }); }
    if (this.w) { const w = this.w, in_ = Math.abs(P.pos.z) > w.s.z - .3; w.t += dt; w.m.forEach(m => { m.material.uniforms.k.value = Math.min(1, w.t / T); m.material.uniforms.t.value = w.t; }); G.ui.runTo(!w.hit && in_ ? Math.atan2(-(0 - P.pos.x * .3), -(0 - P.pos.z)) - G.cam.yaw : null);
      const v = w.y[0].hit / (T - 1.15); w.y.forEach(y => y.at(Math.max(0, (w.t - 1.15) * v) , w.t)); if (!w.hit && Math.floor(w.t * 2.6) !== w.n) { w.n = Math.floor(w.t * 2.6); G.snd('column_crack', { gain: .9 }); G.cam.kick(.28); w.s.m.position.y = -w.n * .025; w.s.m.rotation.z = (w.n & 1 ? 1 : -1) * .004; for (let i = 0; i < 14; i++) G.sparkL.push({ x: rr(-W.b.hx, W.b.hx), y: .2, z: (rnd() < .5 ? -1 : 1) * rr(w.s.z, W.b.hz), vx: rr(-2, 2), vy: rr(2, 7), vz: rr(-2, 2), t: .5 }); }
      if (w.t > T && !w.hit) { w.hit = 1; w.m.forEach(m => W.g.remove(m)); const z = w.s.z; G.snd('boss_slam'); G.snd('column_fall'); G.flash(.5); G.cam.kick(.85); G.freeze(.06); this.fall.push({ m: w.s.m, v: 3, r: rr(-.1, .1) }); this.to = z; for (const c of W.cols.slice()) if (Math.abs(c.z) > z) { W.cols.splice(W.cols.indexOf(c), 1); this.fall.push({ m: c.mesh, v: 0, r: rr(-.5, .5) }); } for (let i = W.boxes.length - 1; i >= 0; i--) if (Math.abs(W.boxes[i].z0 + W.boxes[i].z1) / 2 > z) W.boxes.splice(i, 1);
        for (const k of [-1, 1]) for (let i = 0; i < 16; i++) { const q = rr(.4, 1.3), a = new Geo().box(q, q * rr(.4, .9), q, W.T.stone, { p: [rr(-5, 5), .5, k * (z + 4 + rr(-3, 3))], r: [rnd(), rnd(), 0] }).build().attributes; G.gore.spawn({ p: a.position.array, n: a.normal.array, c: a.color.array, m: a.meat.array }, V(rr(-9, 9), rr(6, 15), rr(-5, 5)), V(rr(-7, 7), rr(-7, 7), 0), { stone: true }); }
        this.crush(q => Math.abs(q.z) > z + .3, 99, 'MIND THE GAP', () => V(0, -.5, 0)); if (Math.abs(P.pos.z) > z) { const k = -Math.sign(P.pos.z); this.hit(14, V(P.pos.x, 0, P.pos.z - k), 'the long way down', 2); P.vel.set(0, 10, k * 25); P.ground = false; P.slide = 0; } for (const b of G.gore.list) if (Math.abs(b.mesh.position.z) > z) b.rest = 0; }
      if (w.t > T + 1.9) { this.w = null; G.extra = null; } }
    if (this.to && W.b.hz > this.to) { W.b.hz = Math.max(this.to, W.b.hz - dt * 26); } for (let i = this.fall.length - 1; i >= 0; i--) { const f = this.fall[i]; f.v += 24 * dt; f.m.position.y -= f.v * dt; f.m.rotation.x += f.r * dt * .4; if (f.m.position.y < -70) { W.g.remove(f.m); f.m.geometry.dispose(); this.fall.splice(i, 1); } }
  }
}

// ---------- 9. the palm belongs to somebody
class Hand extends Rule {
  static card = ['HE CLOSES HIS HAND', 'Fingers fall where the floor darkens. Cut them off while they are down'];
  constructor(G) {
    super(G); const S = this.W.T.stone, R = this.R = this.W.b.r - .5; this.next = 7; this.f = [[2.5, 19, 5], [2.95, 23, 5.4], [3.4, 22, 5.2], [3.84, 17, 4.5]].map(([a, h, w]) => { const g = new Geo(); let y = 0; for (let k = 0; k < 3; k++) { const H = h * [.46, .31, .23][k], t = 1 - k * .1; g.cyl(w * .5 * (t - .07), w * .52 * t, H, 9, S, { p: [0, y + H / 2, 0] }); y += H; g.ball(w * .53 * (t - .04), 1, S, { p: [0, y, 0], s: [1, k === 2 ? 1.15 : .8, 1] }); g.ring(w * .5 * (t - .05), .12, 9, this.W.T.dark, { p: [0, y - H * .15, 0], r: [1.571, 0, 0] }); } g.box(w * .55, w * .75, .5, this.W.T.dark, { p: [0, y - .4, -w * .42] }); const m = this.add(g.build(), inkMaterial('body')); m.rotation.order = 'YXZ'; const f = { m, a, h, w, s: 0, b: .24, p: V(Math.sin(a) * R, 0, Math.cos(a) * R), d: V(-Math.sin(a), 0, -Math.cos(a)) }; this.set(f, .2); return f; });
  }
  set(f, k) { f.k = k; f.m.position.set(f.p.x, lerp(-3, f.w * .36, smooth(clamp((k - .5) * 2, 0, 1))), f.p.z); f.m.rotation.y = f.a; f.m.rotation.x = -lerp(.02, 1.571, k); }
  update(dt) {
    const G = this.G, P = G.player; this.t += dt; if (this.t > this.next && !G.cleared) { const l = this.f.filter(f => !f.s && !f.cut); this.next = this.t + lerp(8, 4.5, clamp(this.t / 90, 0, 1)); if (l.length) { const c = P.pos; const f = l.sort((a, b) => this.off(a, c) - this.off(b, c))[rnd() < .65 ? 0 : Math.floor(rnd() * l.length)]; f.s = 1; f.t = 0; f.mk = mark(G, f.p.x + f.d.x * f.h * .5, f.p.z + f.d.z * f.h * .5, f.w + .6, f.h, Math.atan2(-f.d.z, f.d.x)); G.snd('column_crack', { gain: .8, rate: .6 }); } }
    for (const f of this.f) { if (!f.s) { this.set(f, .2 + Math.sin(this.t * .7 + f.a * 3) * .012); continue; } f.t += dt;
      if (f.s === 1) { const k = f.t / 1.35; f.mk.material.uniforms.k.value = Math.min(1, k); this.set(f, .2 - .07 * smooth(clamp(k * 1.5, 0, 1)) + .87 * Math.pow(clamp((k - .82) / .18, 0, 1), 2)); if (k >= 1) { f.s = 2; f.t = 0; this.W.g.remove(f.mk); this.set(f, 1); G.snd('boss_slam'); G.snd('column_fall', { gain: .7 }); G.cam.kick(.75); const on = q => this.off(f, q) < f.w * .55 + .5 && this.along(f, q) < f.h + 1; this.crush(on, 40, 'CRUSHED BY HAND', () => V(f.d.z * (rnd() < .5 ? 1 : -1), .3, -f.d.x)); if (on(P.pos) && P.pos.y < 3.5) { const s = Math.sign((P.pos.x - f.p.x) * f.d.z - (P.pos.z - f.p.z) * f.d.x) || 1; if (this.hit(24, V(P.pos.x - f.d.z * s, 0, P.pos.z + f.d.x * s), 'a finger', 24)) { } } for (let i = 0; i < 30; i++) { const q = rnd() * f.h; G.sparkL.push({ x: f.p.x + f.d.x * q, y: .3, z: f.p.z + f.d.z * q, vx: f.d.z * rr(-12, 12), vy: rr(1, 5), vz: -f.d.x * rr(-12, 12), t: .35 }); } for (const c of this.W.cols) if (c.h > 1.5 && on(V(c.x, 0, c.z))) G.cutColumn(c, V(.1, .95, .1).normalize(), V(c.x, 1.1, c.z), f.d); } }
      else if (f.s === 2) { this.set(f, 1); if (this.off(f, P.pos) < f.w * .5 && this.along(f, P.pos) < f.h && P.pos.y < f.w * .4) { const s = Math.sign((P.pos.x - f.p.x) * f.d.z - (P.pos.z - f.p.z) * f.d.x) || 1; P.pos.x += f.d.z * s * dt * 16; P.pos.z -= f.d.x * s * dt * 16; } if (f.t > 2.1) { f.s = 3; f.t = 0; } }
      else { this.set(f, lerp(1, f.cut ? -.35 : .2, smooth(clamp(f.t / .9, 0, 1)))); if (f.t > .9) { f.s = 0; if (f.cut) { f.s = 9; f.t = -1e9; } } } }
  }
  off(f, q) { return Math.abs((q.x - f.p.x) * f.d.z - (q.z - f.p.z) * f.d.x); } along(f, q) { return (q.x - f.p.x) * f.d.x + (q.z - f.p.z) * f.d.z; }
  cut(test, S, P) { // it is stone outside. it is not stone inside
    const G = this.G; for (const f of this.f) { if (f.s !== 2 || f.cut || S.hit.has(f)) continue; const u = clamp(this.along(f, P.pos), 2, f.h - 2), c = V(f.p.x + f.d.x * u, f.w * .36, f.p.z + f.d.z * u); if (Math.hypot(c.x - P.pos.x, c.z - P.pos.z) > S.reach + f.w * .5) continue; S.hit.add(f); f.hp = (f.hp ?? 4) - S.dmg; G.snd('slice_stone', { pos: c }); G.sparks(c, 18); G.cam.kick(.3); G.freeze(.05); G.blood.burst(c, UP, 30, 9, .6, .09); if (f.hp > 0) continue;
      f.cut = true; f.m.updateMatrixWorld(true); const n = f.d.clone().addScaledVector(UP, .15).normalize(), r = sliceArrays(bake(f.m), n.x, n.y, n.z, n.dot(c)); const inv = f.m.matrixWorld.clone().invert(), back = a => { const v = V(), N = new THREE.Matrix3().getNormalMatrix(inv); for (let i = 0; i < a.p.length; i += 3) { v.set(a.p[i], a.p[i + 1], a.p[i + 2]).applyMatrix4(inv); a.p.set([v.x, v.y, v.z], i); v.set(a.n[i], a.n[i + 1], a.n[i + 2]).applyMatrix3(N).normalize(); a.n.set([v.x, v.y, v.z], i); } return a; }; if (r.a.m.length && r.b.m.length) { const tip = { p: r.a.p.slice(), n: r.a.n, c: r.a.c, m: r.a.m }; G.gore.spawn(tip, V(f.d.x * 3, 6, f.d.z * 3), V(rr(-1, 1), rr(-2, 2), rr(-1, 1)), { bleed: 3, cap: [c.x, c.y, c.z], capN: n.clone().negate() }); const g = f.m.geometry; f.m.geometry = toGeometry(back({ p: r.b.p.slice(), n: r.b.n.slice(), c: r.b.c, m: r.b.m })); g.dispose(); }
      f.s = 3; f.t = -.35; G.snd('boss_roar', { rate: .5 }); G.snd('limb_off', { pos: c }); G.slowmo(.25, .7); G.flash(.5); G.cam.kick(.8); G.style.add(500, 'FINGER FOOD'); for (let i = 0; i < 160; i++) { const s = rr(4, 18); G.blood.drop(c.x, c.y + rr(-1, 1), c.z, f.d.x * s + rr(-4, 4), rr(2, 12), f.d.z * s + rr(-4, 4), rr(.05, .14)); } for (let i = 0; i < 10; i++) G.blood.stamp(c.x + rr(-4, 4), c.z + rr(-4, 4), rr(5, 8), { wet: 1 }); }
  }
}

// ---------- 10. the top step bleeds
class Altar extends Rule {
  static card = ['THE STAIRS BLEED', 'Stand on the top step and it fills your cape. They will climb'];
  constructor(G) { super(G); this.y = 4; this.dry = 0; const g = new Geo(); g.cyl(1.5, 1.7, .22, 10, 0x2b2c32, { p: [0, this.y + .11, 0] }); g.ring(1.25, .09, 18, 0xa80016, { p: [0, this.y + .23, 0], r: [1.571, 0, 0] }); this.m = this.add(g.build(), this.mt = inkMaterial('body')); this.st = 0; }
  update(dt) {
    const G = this.G, P = G.player; this.t += dt; this.dry = Math.max(0, this.dry - dt); const up = !P.dead && Math.abs(P.pos.x) < 2.1 && Math.abs(P.pos.z) < 2.1 && P.pos.y > this.y - .7 && P.pos.y < this.y + 2.5, on = up && !this.dry && !P.isRed && P.soak < 100; this.mt.userData.u.uGlow.value.setRGB(this.dry ? 0 : .28 + .2 * Math.sin(this.t * (on ? 16 : 3)), 0, 0);
    if (on) { P.soak = Math.min(100, P.soak + dt * 24); if (rnd() < dt * 40) { const a = rnd() * 6.283; G.blood.drop(Math.sin(a) * 1.4, this.y + .3, Math.cos(a) * 1.4, 0, rr(4, 9), 0, rr(.04, .1)); } if (P.soak >= 100) { this.dry = 14; G.ui.capeFull(); G.snd('cape_soak_full'); G.shock(V(0, this.y, 0), 7, 2.4, 11, true); } for (const e of G.enemies) if (!e.fly && e.cd > .5 && e.pos.distanceTo(P.pos) < 14) e.cd = .5; }
    this.st -= dt; if (this.st < 0) { this.st = .5; const a = Math.floor(rnd() * 4) * 1.5708, r = rr(1.5, 8); G.blood.stamp(Math.sin(a) * r + rr(-1, 1), Math.cos(a) * r + rr(-1, 1), rr(1.5, 3), { wet: .6, stretch: 1.6, rot: a + 1.571 }); }
  }
}

// ---------- 11. and the sky comes down
class Sky extends Rule {
  static card = ['THE SKY IS FALLING', 'Stand still to aim it. Then be somewhere else'];
  constructor(G) { super(G); this.next = 6; this.f = []; }
  update(dt) {
    const G = this.G, P = G.player; this.t += dt; if (this.t > this.next && !G.cleared) { this.next = this.t + lerp(5.5, 3, clamp(this.t / 80, 0, 1)); const o = P.pos, x = clamp(o.x + rr(-1, 1), -23, 23), z = clamp(o.z + rr(-1, 1), -23, 23), g = new Geo(), T = this.W.T; g.ball(1.9, 1, T.stone, { s: [1.1, .9, 1] }); g.box(2.6, 1.1, 2.2, T.dark, { p: [.3, .6, 0], r: [.3, .5, .2] }); g.box(1.4, 2.4, 1.2, T.stone, { p: [-.7, -.3, .5], r: [.2, .1, .6] }); const m = this.add(g.build(), inkMaterial('body')); m.position.set(x, 60, z); const k = mark(G, x, z, 6.2, 6.2, rnd() * 3); this.f.push({ m, k, t: 0, x, z }); G.snd('column_crack', { gain: .5, rate: .7 }); }
    for (let i = this.f.length - 1; i >= 0; i--) { const f = this.f[i]; f.t += dt; const u = f.t / 1.45; f.k.material.uniforms.k.value = Math.min(1, u); f.m.position.y = lerp(46, 1.2, clamp(u, 0, 1) ** 1.7); f.m.rotation.x += dt * 2; f.m.rotation.z += dt * 1.3; if (u < 1) continue; this.f.splice(i, 1); this.W.g.remove(f.k); this.W.g.remove(f.m); const q = V(f.x, 0, f.z); G.snd('boss_slam', { pos: q }); G.snd('column_fall', { pos: q }); G.cam.kick(.7); G.ring(q, 5); const on = p => Math.hypot(p.x - f.x, p.z - f.z) < 3.3; this.crush((p, e) => on(p) && !e.fly, 30, 'LOOK UP', e => V(e.pos.x - f.x, .5, e.pos.z - f.z).normalize()); if (on(P.pos) && P.pos.y < 3) this.hit(22, q, 'a piece of the sky', 18);
      for (let k = 0; k < 7; k++) { const s = k < 2 ? rr(1.1, 1.5) : rr(.35, .8), a = new Geo().box(s, s * .8, s * .9, this.W.T.stone, { p: [f.x + rr(-1.4, 1.4), 1 + rr(0, 1.2), f.z + rr(-1.4, 1.4)], r: [rnd(), rnd(), rnd()] }).build().attributes; const b = G.gore.spawn({ p: a.position.array, n: a.normal.array, c: a.color.array, m: a.meat.array }, V(rr(-7, 7), rr(3, 9), rr(-7, 7)), V(rr(-6, 6), rr(-6, 6), rr(-6, 6)), { stone: true }); if (b) b.t = 32; } }
  }
}
export const RULES = { nave: Censer, crypt: Twice, furnace: Belts, ribs: Tide, bridge: Collapse, palm: Hand, ziggurat: Altar, ruin: Sky };
