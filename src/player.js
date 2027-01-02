import * as THREE from 'three';
import { V, clamp, lerp, damp, dampAngle, smooth, wrap, fwd, yawOf, rnd, rr, UP } from './util.js';
import { Knight, swordGeo } from './knight.js';
import { Cape } from './cape.js';
import { inkU } from './ink.js';
import { cycle } from './moves.js';

const REACH = 3.5;
const easeSwing = t => t < .5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;

export class Player {
  constructor(G) {
    this.G = G; this.pos = V(); this.vel = V(); this.yaw = 0; this.r = .42; this.h = 1.85;
    this.k = new Knight(G.scene); this.cape = new Cape(G.scene);
    this.arcs = [0, 1, 2].map(() => this.mkArc()); this.ai = 0;
    this.fly = new THREE.Mesh(swordGeo(), this.k.smat); this.fly.castShadow = true; this.fly.visible = false; G.scene.add(this.fly);
    this.chain = new THREE.Mesh(new THREE.CylinderGeometry(.018, .018, 1, 5), new THREE.MeshBasicMaterial({ color: 0x0a0a0c })); this.chain.visible = false; G.scene.add(this.chain);
    this.base = { maxHp: 100, dmg: 1, reach: 1, speed: 1, soakMul: 1, healMul: 1, waveCost: 34, waves: 1, dashes: 2, throwBounce: 0, slamMul: 1, parryWin: .17, redTime: 8, resliceSoak: 1, bleed: 1, chargeMul: 1, airDmg: 1, lifesaver: 0, thorns: 0, explode: 0, spin: 0, magnet: 1, swordL: 1, swordW: 1, fell: 0, edge: 0, fan: 0, mill: 0, meteor: 0, step: 0, scythe: 0, capeK: 1, drink: 1, redKill: 0, jumps: 2, size: 1 }; this.fans = [0, 1].map(() => { const m = new THREE.Mesh(this.fly.geometry, this.k.smat); m.visible = false; G.scene.add(m); return m; });
    this.mkFlame(); this.reset();
  }
  // The blade burns while a skill is in it: FULL RED, a wave just thrown, a charge that is ready. Drawn like the fire of the slingshot
  mkFlame() {
    const N = 18, M = 6, g = new THREE.BufferGeometry(), p = [], ix = []; for (let k = 0; k < 3; k++) for (let i = 0; i <= N; i++) for (let j = 0; j <= M; j++) { p.push(k - 1, i / N, j / M); if (i < N && j < M) { const a = k * (N + 1) * (M + 1) + i * (M + 1) + j; ix.push(a, a + 1, a + M + 1, a + 1, a + M + 2, a + M + 1); } } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: inkU.uTime, a: { value: 0 }, W: { value: V(0, 1, 0) } }, vertexShader: `varying vec3 q; uniform float t,a; uniform vec3 W; void main(){ q=position; vec3 X=normalize(cross(vec3(0.,1.,0.),W)+vec3(1e-4)); float s=position.z, v=position.y; vec3 D=W+X*position.x*(.34+.2*length(W)); float len=(.55+.45*sin(v*3.1))*(.8+.2*sin(t*17.+v*9.+position.x*2.)); vec3 p=vec3(0.,mix(.12,2.34,v),0.)+D*((s*1.12-.12)*len*a)+X*sin(v*11.-t*21.+position.x*2.)*.05*s; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.); }`,
      fragmentShader: `varying vec3 q; uniform float t,a; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float s=q.z,v=q.y; float e=n(vec2(v*8.+q.x*5.,s*2.3-t*7.))*.62+n(vec2(v*19.+q.x*3.,s*5.-t*12.))*.38-s*1.02+.26; e-=smoothstep(.9,1.,v)*.5+smoothstep(.1,.0,v)*.5+(1.-a)*.25; if(e<.05) discard; vec3 c=mix(vec3(.03,.0,.01),vec3(.95,.0,.035),step(.13,e)); c=mix(c,vec3(1.5,1.3,1.15),step(.5,e)); gl_FragColor=vec4(c,1.); }` });
    this.fl = new THREE.Mesh(g, m); this.fl.frustumCulled = false; this.fl.visible = false; this.fl.matrixAutoUpdate = false; this.G.scene.add(this.fl); this.flA = 0; this.waveT = 0; this.flW = V(); this.flP = V();
  }
  burn(dt) {
    this.waveT = Math.max(0, this.waveT - dt); const want = this.dead ? 0 : this.isRed ? 1 : this.charge >= 1 ? .8 : this.waveT > 0 ? .85 : this.charge > .3 ? this.charge * .45 : 0; this.flA = damp(this.flA, want, want > this.flA ? 16 : 6, dt); const on = this.flA > .04 && !this.G.cam.cine || this.flA > .04 && this.brace === 9, o = this.armed ? this.k.blade : this.fly; this.fl.visible = on && (this.armed ? this.k.root.visible : this.fly.visible); if (!this.fl.visible) return;
    o.updateWorldMatrix(true, false); this.fl.matrix.copy(o.matrixWorld); this.fl.matrixWorldNeedsUpdate = true; const tip = V(0, 1.5, 0).applyMatrix4(o.matrixWorld); if (dt > 0) { const w = V().subVectors(this.flP, tip).multiplyScalar(.03 / dt).clampLength(0, .75); w.y += .42; this.flW.lerp(w, 1 - Math.exp(-22 * dt)); if (rnd() < dt * 26 * this.flA) { const q = V(0, rr(.5, 2.2), 0).applyMatrix4(o.matrixWorld); this.G.sparkL.push({ x: q.x, y: q.y, z: q.z, vx: this.flW.x * 7 + rr(-1, 1), vy: rr(2, 5), vz: this.flW.z * 7 + rr(-1, 1), t: rr(.15, .4) }); } } this.flP.copy(tip);
    const q = new THREE.Quaternion(); o.getWorldQuaternion(q); const l = this.flW.clone().applyQuaternion(q.invert()); l.y *= .35; if (l.lengthSq() < .01) l.set(.2, 0, .2); this.fl.material.uniforms.W.value.copy(l); this.fl.material.uniforms.a.value = this.flA;
  }
  reset() { this.s = { ...this.base }; this.hp = this.s.maxHp; this.soak = 0; this.red = 0; this.place(0, 0, 0); this.dead = false; this.gore = 0; }
  place(x, z, yaw = 0, y = 0) {
    this.pos.set(x, y, z); this.vel.set(0, 0, 0); this.yaw = this.face = yaw; this.ground = true; this.jumps = 0; this.dashes = this.s.dashes; this.dashT = 0; this.dashCd = 0; this.inv = 0; this.slide = 0; this.slam = 0; this.sw = null; this.edgeN = 0; this.cutT = 0; this.combo = 0; this.comboT = 0; this.charge = -1; this.clock ||= 0; this.hb = 12; this.lastSwing = -9; this.lockT = 0; this.lifts = 3; this.earned = 0; this.buf = 0; this.sword = null; this.yankT = 0; this.stepT = 0; this.ph = 0; this.air = 0; this.cape.fresh = true; this.hurtT = 0; this.coyote = 0; this.landT = 0; this.lastHurt = null; this.fly.visible = false; this.chain.visible = false; this.slideSnd?.stop(); this.slideSnd = null; this.chSnd?.stop(); this.chSnd = null;
  }
  mkArc() { // the crescent: analytic ribbon, rebuilt while the blade moves
    const n = 30, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3)); const uv = [], ix = []; for (let i = 0; i < n; i++) { uv.push(i / (n - 1), 0, i / (n - 1), 1); if (i < n - 1) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); } } g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix);
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { k: { value: 0 }, c: { value: new THREE.Color(1, 1, 1) }, uTime: inkU.uTime }, vertexShader: 'varying vec2 u; void main(){u=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 u; uniform float k; uniform vec3 c; void main(){ float body=smoothstep(.0,.9,u.x)*(1.-k); float w=mix(.96,.25,u.x*(1.-k*.7)); float a=step(w,u.y)*step(.04+k,u.x); float str=step(.55,fract(sin(floor(u.y*26.)*91.7)*437.5)+u.x*.6-k*1.3); a*=max(str,step(.9,u.y)); if(a*body<.03) discard; vec3 q=mix(c,vec3(.02),step(u.y,w+.07)); gl_FragColor=vec4(q,min(1.,a*body*2.2)); }` });
    const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.visible = false; this.G.scene.add(o); return { o, t: 9, n };
  }
  get center() { return V(this.pos.x, this.pos.y + 1.05, this.pos.z); }
  get armed() { return !this.sword; }
  get isRed() { return this.red > 0; }

  // ---------- actions
  startSwing(kind = 'light', phi = null, o = {}) {
    // a parry needs a breath before it: mashing never blocks. a clean CLANG resets the breath, so boss combos can be answered beat by beat
    const ready = this.clock - this.lastSwing >= .34; this.lastSwing = this.clock; const G = this.G, I = G.input, aimYaw = G.cam.yaw;
    const fl = I.flick(); if (phi === null) { if (fl.m > 26 && !o.noFlick) phi = Math.atan2(-fl.y, fl.x); else { const c = this.combo % 4; phi = !this.ground ? [-1.25, -2.0, 1.2, -1.57][c] : [Math.PI + .3, .28, -2.45, -1.2][c]; if (c === 1) phi = -.25; } }
    const heavy = kind !== 'light' || this.combo % 4 === 3; const sp = this.isRed ? 1.25 : 1;
    const S = this.sw = { kind, phi, t: 0, wind: (kind === 'spin' ? .05 : heavy ? .1 : .065) / sp, act: (kind === 'spin' ? .26 : heavy ? .13 : .105) / sp, rec: (kind === 'spin' ? .22 : heavy ? .2 : .13) / sp, a0: kind === 'spin' ? -3.6 : -2.25, a1: kind === 'spin' ? 3.6 : heavy ? 2.5 : 2.15, hit: new Set(), parry: ready || kind === 'yank', heavy, th: 0, pth: 0, n: 0, fired: false, reach: REACH * this.s.reach * (this.isRed ? 1.55 : 1) * (kind === 'spin' ? 1.35 + (o.power || 0) * .5 : kind === 'yank' ? 1.25 : 1), dmg: (kind === 'spin' ? 2.4 + (o.power || 0) * 2.2 : kind === 'yank' ? 3 : heavy ? 1.8 : 1) * this.s.dmg * (this.ground ? 1 : this.s.airDmg), power: o.power || 0, arc: this.arcs[this.ai++ % 3] };
    this.face = aimYaw; this.combo++; this.comboT = .75;
    // magnetism: the sword drags you to meat
    const t = G.bestTarget(this.pos, aimYaw, 7.5 * this.s.magnet); S.pitch = clamp(G.cam.pitch * .35, -.3, .5);
    if (t) { const dx = t.pos.x - this.pos.x, dz = t.pos.z - this.pos.z, d = Math.hypot(dx, dz); this.face = yawOf(dx, dz); const want = clamp((d - t.r - 1.5) / (S.wind + S.act * .6), 0, 26); if (kind !== 'spin' && want > 2) { this.vel.x = dx / d * want; this.vel.z = dz / d * want; this.lunge = S.wind + S.act * .6; } const dy = (t.pos.y + (t.h || 1.5) * .5) - (this.pos.y + 1.1); S.pitch = clamp(Math.atan2(dy, Math.max(d, 1)), -.9, 1.1); if (!this.ground && dy > -1.5 && d < 6 && this.lift(0)) this.vel.y = clamp(dy * 4, -4, 9); }
    else { const f = fwd(this.face); const k = this.ground ? (heavy ? 7 : 5) : 3; this.vel.addScaledVector(f, k); }
    S.hang = !this.ground && this.lift(1); if (S.hang) this.vel.y = Math.max(this.vel.y, 1.2);
    S.f = fwd(this.face).multiplyScalar(Math.cos(S.pitch)).setY(Math.sin(S.pitch)).normalize(); const R = V().crossVectors(S.f, UP).normalize(), U = V().crossVectors(R, S.f);
    S.d = V().addScaledVector(R, Math.cos(phi)).addScaledVector(U, Math.sin(phi)).normalize(); S.N = V().crossVectors(S.f, S.d).normalize();
    G.snd(heavy ? 'swing_heavy' : 'swing_light', { gain: heavy ? 1 : .8, rate: kind === 'spin' ? .85 : 1 }); S.arc.t = 0; S.arc.o.visible = true; S.reach *= kind === 'light' ? 1 : 1; if (this.s.edge && ++this.edgeN % 4 === 0) S.free = true; S.arc.o.material.uniforms.c.value.setRGB(...(this.isRed || this.soak > 85 ? [.85, 0, .03] : [1, 1, 1]));
    G.stat.swings++; G.cam.nudge(Math.cos(phi), Math.sin(phi), heavy ? .0045 : .0025); // the view leans into every cut
  }
  // three cuts of hang time per jump; hitting something earns one back, up to a cap
  lift(cost) { if (this.lifts < cost || this.lifts <= 0) return false; this.lifts -= cost; return true; }
  throwSword() {
    const G = this.G, d = G.aimDir(this.center); this.face = G.cam.yaw; const fl = G.input.flick(), phi = fl.m > 26 ? Math.atan2(-fl.y, fl.x) : 0;
    const R = V().crossVectors(d, UP).normalize(), U = V().crossVectors(R, d), sd = V().addScaledVector(R, Math.cos(phi)).addScaledVector(U, Math.sin(phi)).normalize();
    this.sword = { p: this.center.addScaledVector(d, .8), v: d.multiplyScalar(46), N: V().crossVectors(d, sd).normalize(), phi, st: 'out', t: 0, rot: 0, hit: new Set(), dist: 0, n: 0, loop: G.sndLoop('sword_spin_loop', { gain: .6, pos: this.pos }) };
    this.sw = null; this.fly.visible = true; G.snd('sword_throw'); G.cam.kick(.25); if (!this.ground) this.vel.y = Math.max(this.vel.y, 5);
  }
  recall() { const s = this.sword; if (!s || s.st === 'back') return; s.st = 'back'; s.hit.clear(); s.stuck = null; s.t = 0; this.G.snd('yank', { pos: s.p, gain: .6 }); s.loop ||= this.G.sndLoop('sword_spin_loop', { gain: .6, pos: s.p }); }
  yank() { const s = this.sword; if (!s) return; this.yankT = 1.2; this.slide = 0; this.slam = 0; this.ground = false; this.inv = Math.max(this.inv, .3); this.G.snd('yank'); this.G.cam.kick(.3); this.yankFrom = this.pos.clone(); }
  catchSword(quiet) { const s = this.sword; if (!s) return; for (const m of this.fans) m.visible = false; s.loop?.stop(.05); this.sword = null; this.fly.visible = false; this.chain.visible = false; if (!quiet) { this.G.snd('recall_catch'); this.G.cam.kick(.18); } }
  addSoak(v) { const o = this.soak; this.soak = clamp(this.soak + v * this.s.soakMul, 0, 100); if (o < 100 && this.soak >= 100) { this.G.snd('cape_soak_full'); this.G.ui.capeFull(); } }
  // blood heals from a small tank that refills slowly, and slower against a king: you cannot out-drink him
  drinkHeal(v) { const q = Math.min(v, this.hb); this.hb -= q; this.heal(q); }
  heal(v) { if (this.dead) return; this.hp = Math.min(this.s.maxHp, this.hp + v * this.s.healMul); }
  wave(free) {
    const G = this.G; if (!free) { if (this.soak < this.s.waveCost) { G.snd('ui_error', { gain: .5 }); G.ui.capeEmpty(); return; } this.soak -= this.s.waveCost; if (this.armed) this.startSwing('light', Math.PI + .15, { noFlick: true }); }
    const d = G.aimDir(this.center), n = this.s.waves, cast = { boss: 0 }; for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * .3, q = d.clone().applyAxisAngle(UP, a); const S = this.sw; G.spawnWave(this.center, q, S ? S.phi : 0, free ? 2.6 : 4.2, free ? 2 : 3.5, cast); }
    this.waveT = Math.max(this.waveT, free ? .55 : 1.5); G.snd('wave_fire', { gain: free ? .5 : 1 }); if (!free) { G.cam.kick(.5); G.blood.burst(this.center, d, 40, 14, .5, .07); G.wrung++; }
  }
  fullRed() { const G = this.G; if (this.soak < 100 || this.isRed) { G.snd('ui_error', { gain: .5 }); G.ui.capeEmpty(); return; } this.red = this.s.redTime; this.heal(60); this.inv = 1; G.snd('fullred_start'); G.freeze(.12); G.slowmo(.25, .7); G.flash(.8); G.cam.kick(1); G.ui.banner('FULL RED', 1.2); G.shock(this.pos, 8, 3, 13); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283; G.blood.drop(this.pos.x, this.pos.y + 1, this.pos.z, Math.cos(a) * rr(6, 15), rr(2, 9), Math.sin(a) * rr(6, 15), rr(.05, .14)); } }

  // returns 'parry' | 'hit' | null
  takeHit(dmg, from, attacker, o = {}) {
    const G = this.G; if (this.dead || this.inv > 0 || G.god) return null; const S = this.sw;
    if (!o.unblockable && S && S.parry && S.t < S.wind + this.s.parryWin) { this.parry(attacker, from); return 'parry'; }
    if (this.yankT > 0) return null;
    dmg *= (G.boss && G.diff.dmg > 1 ? 1 + (G.diff.dmg - 1) * .12 : G.diff.dmg) * (this.isRed ? .35 : 1); this.hp -= dmg; this.inv = .55; this.hurtT = 1; G.ui.hurtFrom(from); G.lastHit = attacker?.name || o.name || 'the Pale'; G.snd('hurt'); G.cam.kick(.55); G.freeze(.06); G.style.hurt(); G.stat.taken += dmg;
    const d = V(this.pos.x - from.x, 0, this.pos.z - from.z).normalize(); this.vel.addScaledVector(d, o.knock ?? 7); G.blood.burst(this.center, d, 14, 6, .6, .05);
    if (this.hp <= 0) { if (this.s.lifesaver > 0) { this.s.lifesaver--; this.hp = 40; this.soak = 100; this.inv = 2; this.fullRed(); G.ui.banner('NOT DRY YET', 1.4); } else { this.hp = 0; this.dead = true; this.catchSword(true); G.onDeath(); } } return 'hit';
  }
  // Light cuts ring off iron. The swing dies, the sword is useless for a moment: that is the price of not looking.
  bounce(e, at) { const G = this.G, S = this.sw; if (S) { S.done = true; S.t = Math.max(S.t, S.wind + S.act); S.rec = .36; } this.lockT = .34; this.buf = 0; this.combo = 0; this.lunge = 0; const d = V(this.pos.x - e.pos.x, 0, this.pos.z - e.pos.z).normalize(); this.vel.addScaledVector(d, 7); G.snd('doorman_block', { pos: at }); G.sparks(at, 16); G.freeze(.05); G.cam.kick(.3); }
  parry(attacker, from) {
    const G = this.G, p = this.center.lerp(from, .4); this.inv = .35; this.lastSwing = -9; G.snd('clang_parry'); G.freeze(.15); G.slowmo(.3, .45); G.flash(.5); G.cam.kick(.7); G.sparks(p, 26); this.addSoak(10); G.style.add(140, 'CLANG'); G.stat.parries++; attacker?.stagger?.(1.6); this.dashes = this.s.dashes;
    if (this.s.thorns) G.shock(this.pos, 5, 2 * this.s.thorns, 9);
  }

  update(dt) {
    const G = this.G, I = G.input, s = this.s, w = G.world, ctl = !this.dead && !G.cut; const dead = this.dead;
    for (const k of ['inv', 'lockT', 'hurtT', 'dashCd', 'comboT', 'landT']) this[k] = Math.max(0, this[k] - dt * (k === 'hurtT' ? 2.5 : 1)); if (!this.comboT && !this.sw) this.combo = 0;
    if (this.red > 0) { this.red -= dt; this.soak = Math.max(0, this.red / s.redTime * 100); if (this.red <= 0) { this.red = 0; this.soak = 0; G.snd('fullred_end'); } }
    this.clock += dt; { const B = !!G.boss; this.hb = Math.min(B ? 12 : 26, this.hb + dt * (B ? 2.8 : 7)); } const mx = ctl ? I.x : 0, mz = ctl ? I.z : 0, cy = G.cam.yaw, mag = Math.min(1, Math.hypot(mx, mz)); const wish = V(mx * Math.cos(cy) - -mz * -Math.sin(cy) * -1, 0, 0);
    { const f = fwd(cy), r = V(-f.z, 0, f.x); wish.set(0, 0, 0).addScaledVector(f, mz).addScaledVector(r, mx); if (mag > 0) wish.normalize(); }
    const wet = this.ground ? G.blood.wetAt(this.pos.x, this.pos.z) : 0; this.onWet = wet;

    if (ctl) {
      if (I.hit('jump')) { if (this.ground || this.coyote > 0) { this.vel.y = 11.2; if (this.slide) { this.vel.x *= 1.12; this.vel.z *= 1.12; } this.ground = false; this.coyote = 0; this.jumps = 1; this.slide = 0; G.snd('jump'); } else if (this.jumps < s.jumps) { this.vel.y = 10.4; this.jumps++; this.lifts = Math.max(this.lifts, 1); this.slam = 0; if (mag) { const v = Math.max(9, Math.hypot(this.vel.x, this.vel.z)); this.vel.x = wish.x * v; this.vel.z = wish.z * v; } G.snd('doublejump'); this.flip = .42; } }
      if (I.hit('dash') && this.dashes > 0 && this.dashT <= 0) { this.dashes--; this.dashCd = .75; this.dashT = .17; this.inv = Math.max(this.inv, .24); const d = mag ? wish : fwd(cy); this.vel.set(d.x * 27, this.ground ? 0 : 1.5, d.z * 27); this.slam = 0; this.sw = this.sw && this.sw.t < this.sw.wind ? null : this.sw; G.snd('dash'); G.cam.kick(.12); if (wet > .2) this.addSoak(3); }
      if (I.hit('slide')) { if (!this.ground && this.pos.y - w.ground(this.pos.x, this.pos.z, this.pos.y + .3) > 1.3) { this.slam = 1; this.slamY = this.pos.y; this.sw = null; this.vel.set(this.vel.x * .3, -46, this.vel.z * .3); G.snd('slam_dive'); } else this.wantSlide = .2; }
      this.wantSlide = Math.max(0, (this.wantSlide || 0) - dt);
      if ((this.wantSlide > 0 || I.held('slide')) && this.ground && !this.slide && !this.slam) { const d = mag ? wish : fwd(this.face), v = Math.max(14.5, Math.hypot(this.vel.x, this.vel.z)); this.slide = .001; this.sdir = d.clone(); this.vel.x = d.x * v; this.vel.z = d.z * v; this.wantSlide = 0; G.snd('slide_start'); }
      if (I.hit('wave') && !this.slam) this.wave();
      if (I.hit('red')) this.fullRed();
      if (I.hit('throw')) { if (!this.sword) { if (!this.slam) this.throwSword(); } else if (this.yankT <= 0) this.yank(); }
      // attack: tap = swing, hold = charge
      if (I.hit('atk')) { if (this.sword) this.recall(); else { this.buf = .22; this.holdT = 0; } }
      this.buf = Math.max(0, this.buf - dt); const free = !(this.lockT > 0) && (!this.sw || this.sw.t > this.sw.wind + this.sw.act);
      if (this.buf > 0 && free && !this.slam && this.armed && this.yankT <= 0 && this.charge < 0) { this.buf = 0; this.startSwing(); }
      if (I.held('atk') && this.armed && this.yankT <= 0 && !this.slam) { this.holdT = (this.holdT || 0) + dt; if (this.holdT > .26 && free && this.charge < 0) { this.charge = 0; this.sw = null; this.chSnd = G.sndLoop('charge_loop', { gain: .5 }); } }
      if (this.charge >= 0) { const o = this.charge; this.charge = Math.min(1, this.charge + dt * 1.9 * s.chargeMul); if (o < 1 && this.charge >= 1) { G.snd('charge_ready'); G.sparks(this.center.add(V(0, .9, 0)), 8); } this.chSnd?.set({ rate: .8 + this.charge * .6 }); this.face = dampAngle(this.face, cy, 12, dt);
        if (!I.held('atk') || !this.armed || this.slam || s.mill && this.charge >= 1) { const c = this.charge; this.charge = -1; this.chSnd?.stop(); this.chSnd = null; this.holdT = 0; if (this.armed && !this.slam) this.startSwing('spin', this.ground ? Math.PI + .12 : Math.PI, { power: c, noFlick: true }); } }
    }
    if (this.dashes < s.dashes && this.dashCd <= 0) { this.dashes++; this.dashCd = .55; }

    // ---------- locomotion
    const spd = 9.4 * s.speed * (this.isRed ? 1.25 : 1) * (this.charge >= 0 ? .55 : 1); const hv = Math.hypot(this.vel.x, this.vel.z); this.lunge = Math.max(0, (this.lunge || 0) - dt);
    if (this.yankT > 0) { this.yankT -= dt; const t = this.sword; if (!t) this.yankT = 0; else { const d = V().subVectors(t.p, this.center), L = d.length(); if (L < 2.2 || this.yankT <= 0) { this.yankT = 0; d.normalize(); const foe = t.stuck; this.catchSword(); this.vel.copy(d).multiplyScalar(13); this.vel.y = Math.max(this.vel.y, 5.5); this.jumps = 1; this.inv = Math.max(this.inv, .3); this.startSwing('yank', -1.35, { noFlick: true }); } else { d.multiplyScalar(1 / L); this.vel.copy(d).multiplyScalar(44); this.face = yawOf(d.x, d.z); } } }
    else if (this.slam) { this.vel.y = -46; this.vel.x = damp(this.vel.x, wish.x * 7, 5, dt); this.vel.z = damp(this.vel.z, wish.z * 7, 5, dt); }
    else if (this.dashT > 0) { this.dashT -= dt; if (s.step) this.bodyCut(dt, 2, 2, 'BLOODSTEP', null, 1.1); if (this.dashT <= 0) { const k = Math.min(1, 15 / (hv || 1)); this.vel.x *= k; this.vel.z *= k; } }
    else if (this.slide) {
      this.slide += dt; const boost = wet > .2, target = boost ? 23 : 13.5; let v = hv; v = damp(v, target, boost ? 5 : 1.1, dt); if (!boost) v -= dt * 3;
      if (mag) { const a = dampAngle(yawOf(this.vel.x, this.vel.z), yawOf(wish.x, wish.z), 3.6, dt); this.sdir = fwd(a); } else this.sdir = V(this.vel.x, 0, this.vel.z).normalize(); this.vel.x = this.sdir.x * v; this.vel.z = this.sdir.z * v;
      const got = G.blood.dry(this.pos.x, this.pos.z, .95 * s.drink, dt * 4.5); if (s.scythe) this.bodyCut(dt, 1.9, 1.3, 'LEG DAY', V(0, 1, 0), .35); if (got > 0) { this.addSoak(got * .42); this.drinkHeal(got * .34); this.gore = Math.min(1, this.gore + got * .004); G.stat.drunk += got; this.healT = (this.healT || 0) + got; if (this.healT > 9) { this.healT = 0; if (this.hp < s.maxHp) G.snd('heal_tick', { gain: .35 }); } }
      if (boost) { for (let i = 0; i < 2; i++) { const sd = rnd() < .5 ? -1 : 1, r = V(-this.sdir.z, 0, this.sdir.x); G.blood.drop(this.pos.x + r.x * sd * .3, this.pos.y + .1, this.pos.z + r.z * sd * .3, r.x * sd * rr(2, 6) + this.vel.x * .35, rr(1.5, 5), r.z * sd * rr(2, 6) + this.vel.z * .35, rr(.03, .09), rnd() < .25 ? 1 : 0); } }
      this.slideSnd ||= G.sndLoop('slide_loop', { gain: .1 }); this.slideSnd?.set({ gain: boost ? .8 : .25, rate: .7 + v / 30 });
      if (!I.held('slide') && this.slide > .22 || v < 7 || !this.ground || !ctl) { this.slide = 0; this.slideSnd?.stop(.12); this.slideSnd = null; }
    } else if (this.ground) { const busy = this.sw && (this.sw.mill || this.sw.t < this.sw.wind + this.sw.act); if (this.lunge <= 0) { const t = this.sw?.mill ? .38 : busy ? .45 : 1, acc = busy ? 7 : hv > spd * 1.15 ? 4.5 : 15; this.vel.x = damp(this.vel.x, wish.x * spd * mag * t, acc, dt); this.vel.z = damp(this.vel.z, wish.z * spd * mag * t, acc, dt); } }
    else if (this.lunge <= 0) { const k = 4.2; if (mag) { const v = Math.max(spd, hv); this.vel.x = damp(this.vel.x, wish.x * v, k, dt); this.vel.z = damp(this.vel.z, wish.z * v, k, dt); } else { this.vel.x *= 1 - dt * .6; this.vel.z *= 1 - dt * .6; } }
    if (this.slideSnd && !this.slide) { this.slideSnd.stop(.12); this.slideSnd = null; }
    if (dead) { this.vel.x *= 1 - dt * 5; this.vel.z *= 1 - dt * 5; }
    const hang = this.sw && !this.ground && this.sw.hang ? .38 : 1; if (this.yankT <= 0 && !this.slam && this.dashT <= 0) this.vel.y -= (this.vel.y > 0 ? 26 : 31) * hang * dt;
    this.pos.addScaledVector(this.vel, dt); const hit = w.collide(this.pos, this.r, this.h); if (hit && this.yankT > 0 && this.yankT < 1.05) { this.yankT = .0001; }
    const gy = w.ground(this.pos.x, this.pos.z, this.pos.y + (this.ground ? .45 : .2) + Math.max(0, -this.vel.y * dt)); const was = this.ground;
    if (this.pos.y <= gy && this.vel.y <= 0 || was && this.vel.y <= 0 && this.pos.y - gy < .35) {
      this.pos.y = gy; if (!was) { const v = -this.vel.y; if (this.slam) this.doSlam(); else if (v > 5) { G.snd('land', { gain: clamp(v / 22, .3, 1) }); this.landT = .18; G.cam.kick(clamp(v / 90, 0, .25)); if (wet > .2) G.blood.burst(this.pos, UP, 10, 4, .9, .05); } }
      this.ground = true; this.vel.y = 0; this.jumps = 0; this.lifts = 3; this.earned = 0; this.coyote = .1; this.slam = 0;
    } else { this.ground = false; this.coyote -= dt; }

    this.updateSwing(dt); this.updateSword(dt); this.animate(dt, wish, mag);
  }
  doSlam() { const G = this.G, H = clamp(this.slamY - this.pos.y, 1, 12), R = (3.6 + H * .32) * this.s.slamMul; G.snd('slam_impact'); G.cam.kick(.55 + H * .05); G.freeze(.07); G.shock(this.pos, R, 1.1 * this.s.slamMul + H * .14, 11 + H * .5, true); if (this.s.meteor) { const p = this.pos.clone(); G.after(.28, () => { G.shock(p, R * 1.5, 1.6, 12, true); G.snd('wineskin_burst', { pos: p }); G.cam.kick(.4); for (let i = 0; i < 90; i++) { const a = i / 90 * 6.283, q = R * 1.1; G.blood.drop(p.x + Math.cos(a) * q, p.y + .2, p.z + Math.sin(a) * q, Math.cos(a) * 3, rr(8, 16), Math.sin(a) * 3, rr(.05, .13), 1); } }); } this.landT = .3; this.inv = Math.max(this.inv, .2); if (this.onWet > .15 || G.blood.wetAt(this.pos.x, this.pos.z) > .15) { const g = G.blood.dry(this.pos.x, this.pos.z, R * .5, .5); this.addSoak(Math.min(12, g * .14)); this.drinkHeal(Math.min(10, g * .15)); for (let i = 0; i < 50; i++) { const a = rnd() * 6.283; G.blood.drop(this.pos.x + Math.cos(a), this.pos.y + .1, this.pos.z + Math.sin(a), Math.cos(a) * rr(3, 10), rr(4, 12), Math.sin(a) * rr(3, 10), rr(.05, .13), 0); } } }

  // dash and slide as a blade: each pass hits a given enemy once
  bodyCut(dt, r, dmg, label, n, h) { const G = this.G; if (this.clock - (this.bcT || -9) > .25) this.bcHit = new Set(); this.bcT = this.clock; const f = V(this.vel.x, 0, this.vel.z).normalize(), N = n || V(-f.z, .35, f.x).normalize(); for (const e of G.enemies.slice()) { const v = e.vol(this.pos); if (this.bcHit.has(e) || e.st === 'spawn' || Math.hypot(v.p.x - this.pos.x, v.p.z - this.pos.z) > r + v.r || Math.abs(v.p.y - v.h * .5 - this.pos.y) > 1.8) continue; this.bcHit.add(e); const at = v.p.clone(); at.y = Math.min(at.y, this.pos.y + h * (e.scale || 1)); e.hurt({ n: N.clone(), at, push: f, dmg: dmg * this.s.dmg, ang: 0, src: 'body' }) !== 'block' && G.landed(this, { hit: 0, dmg }, e, 0, at); if (e.dead) G.style.add(30, label); } }
  updateSwing(dt) {
    const S = this.sw, G = this.G; for (const a of this.arcs) { if (S && S.arc === a && S.t < S.wind + S.act) continue; a.t += dt; a.o.material.uniforms.k.value = clamp(a.t / .2, 0, 1); if (a.t > .2) a.o.visible = false; }
    if (!S) return; S.t += dt; const aT = clamp((S.t - S.wind) / S.act, 0, 1); S.pth = S.th; S.th = lerp(S.a0, S.a1, S.kind === 'spin' ? smooth(aT) : easeSwing(aT));
    if (aT > 0 && !S.done) {
      if (S.pth === 0 && aT < .9) S.pth = S.a0; if (aT >= 1) S.done = true;
      const c = this.center.add(V(0, .12, 0)); this.buildArc(S, c); G.cutSweep(this, S, c, S.pth, S.th);
      if ((S.free || this.isRed && S.heavy) && !S.fired && aT > .45) { S.fired = true; this.wave(true); }
    }
    if (S.kind === 'spin' && this.s.mill && S.power > .95 && S.done && G.input.held('atk') && this.armed && !this.slam && (this.isRed || this.soak >= 9)) { if (!this.isRed) this.soak -= 9; this.startSwing('spin', this.ground ? Math.PI + .12 : Math.PI, { power: 1, noFlick: true }); this.sw.wind = .001; this.sw.mill = true; this.sw.reach *= .62; this.sw.dmg *= .45; return; }
    if (S.t > S.wind + S.act + S.rec) this.sw = null;
  }
  buildArc(S, c) { const a = S.arc, P = a.o.geometry.attributes.position.array, st = Math.max(S.a0, S.th - (S.kind === 'spin' ? 3.9 : 2.7)); for (let i = 0; i < a.n; i++) { const th = lerp(st, S.th, i / (a.n - 1)), x = Math.cos(th), y = Math.sin(th), r0 = S.reach * .36, r1 = S.reach * 1.02; for (let k = 0; k < 2; k++) { const r = k ? r1 : r0, j = (i * 2 + k) * 3; P[j] = c.x + (S.f.x * x + S.d.x * y) * r; P[j + 1] = c.y + (S.f.y * x + S.d.y * y) * r; P[j + 2] = c.z + (S.f.z * x + S.d.z * y) * r; } } a.o.geometry.attributes.position.needsUpdate = true; a.t = 0; a.o.material.uniforms.k.value = 0; }

  updateSword(dt) {
    const s = this.sword, G = this.G; if (!s) return; s.t += dt; s.rot += dt * (s.st === 'stuck' ? 0 : 30); const prev = s.p.clone();
    if (s.st === 'out') { s.p.addScaledVector(s.v, dt); s.dist += s.v.length() * dt; G.cutPath(this, s, prev, s.p); const h = G.world.wallHit(s.p.x, s.p.y, s.p.z) || (s.p.y < G.world.ground(s.p.x, s.p.z, s.p.y + .5) + .1 && { floor: 1 }); if (s.st === 'out' && (h || s.dist > 30)) { if (h) { s.st = 'stuck'; if (h.floor) s.p.y += .25; s.fwd = s.v.clone().normalize(); G.snd('sword_stick_stone', { pos: s.p }); G.sparks(s.p, 14); G.cam.kick(.15); s.loop?.stop(.03); s.loop = null; } else if (this.s.throwBounce && !s.back) { s.back = 1; this.recall(); } else { s.st = 'hover'; s.hov = .8; } } }
    else if (s.st === 'hover') { s.hov -= dt; G.cutPath(this, s, prev, s.p); if (s.hov <= 0 && this.yankT <= 0) this.recall(); }
    else if (s.st === 'back') { const d = this.center.sub(s.p), L = d.length(); if (L < 1.5) { this.catchSword(); return; } s.v = d.multiplyScalar(Math.min(70, 34 + s.t * 60) / L); s.p.addScaledVector(s.v, dt); G.cutPath(this, s, prev, s.p); }
    else if (s.stuck) { if (s.stuck.dead) { s.stuck = null; s.st = 'hover'; s.hov = .5; } else s.p.copy(s.stuck.pos).add(s.off); }
    s.loop?.set({ pos: s.p });
    const f = this.fly; f.scale.set(this.s.swordW, this.s.swordL, 1); f.position.copy(s.p); const a = s.fwd || s.v.clone().normalize(), b = V().crossVectors(s.N, a).normalize(); const y = s.st === 'stuck' ? a : V().addScaledVector(a, Math.cos(s.rot)).addScaledVector(b, Math.sin(s.rot)), z = s.N, x = V().crossVectors(y, z).normalize(); f.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); if (s.st !== 'stuck') f.position.addScaledVector(y, -.7); else f.position.addScaledVector(y, -1.2);
    if (this.s.fan) { const v = s.v, l = Math.hypot(v.x, v.z) || 1, out = s.st === 'stuck' ? 0 : Math.min(3.4, .6 + s.t * 9); this.fans.forEach((m, i) => { const q = (i ? 1 : -1) * out, o = V(-v.z / l * q, 0, v.x / l * q); m.visible = out > 0; m.scale.copy(f.scale); m.quaternion.copy(f.quaternion); m.position.copy(f.position).add(o); if (out && dt > 0) { const A = prev.clone().add(o), B = s.p.clone().add(o), st = s.st; s.side = true; G.cutPath(this, s, A, B); s.side = false; } }); }
    const h = this.center, d = V().subVectors(s.p, h), L = d.length(); this.chain.visible = this.yankT > 0 || s.st === 'stuck' || s.st === 'back'; this.chain.position.copy(h).addScaledVector(d, .5); this.chain.scale.set(1, L, 1); this.chain.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / (L || 1)));
  }

  // ---------- pose
  // planted feet, in world space. A cut drives the far foot forward; otherwise a foot moves only when the body has left it behind
  stance(dt, S, sc, FP) {
    const c = Math.cos(this.yaw), s = Math.sin(this.yaw), W = (x, z) => V(this.pos.x + (c * x + s * z) * sc, this.pos.y, this.pos.z + (c * z - s * x) * sc), ft = this.ft ||= [0, 1].map(() => ({ p: V(), a: V(), u: 1, d: .1 }));
    if (!this.pl) { this.pl = true; this.k.feet.forEach((q, i) => { ft[i].p.copy(W(q.x, q.z)); ft[i].u = 1; }); }
    if (S && S !== this.lastS) { this.lead = Math.abs(S.d.x * c - S.d.z * s) > .3 ? (S.d.x * c - S.d.z * s < 0 ? 1 : 0) : 1 - (this.lead || 0); const q = ft[this.lead]; q.a.copy(q.p); q.u = 0; q.d = S.wind + S.act * .55; q.hit = 1; } this.lastS = S || this.lastS;
    const R = S ? 1 : clamp(this.ready / .5, 0, 1), G = this.G, D = [0, 1].map(i => { const L = i === (this.lead || 0); return [(i ? 1 : -1) * lerp(.17, .23, R), lerp(i ? -.12 : .1, L ? -.5 : .4, R)]; });
    for (let i = 0; i < 2; i++) { const q = ft[i], g = W(...D[i]), far = Math.hypot(g.x - q.p.x, g.z - q.p.z); if (q.u >= 1 && !S && ft[1 - i].u >= 1 && far > .2) { q.a.copy(q.p); q.u = 0; q.d = .15; q.hit = 0; } if (q.u < 1) { q.u = Math.min(1, q.u + dt / q.d); q.p.lerpVectors(q.a, g, smooth(q.u)); q.h = Math.sin(q.u * 3.1416) * (q.hit ? .13 : .07); FP[i] = q.h * 2.2; if (q.u >= 1) { q.h = 0; if (q.hit) { G.snd(this.onWet > .2 ? 'footstep_wet' : 'footstep', { gain: .4, rate: .85 }); if (this.onWet > .2) G.blood.burst(q.p, UP, 5, 3.5, 1, .045); } } }
      const dx = q.p.x - this.pos.x, dz = q.p.z - this.pos.z, L = Math.hypot(dx, dz), m = .78 * sc; if (L > m) { q.p.x = this.pos.x + dx / L * m; q.p.z = this.pos.z + dz / L * m; } // dragged along when the lunge is longer than the leg
    }
    return ft.map((q, i) => { const dx = (q.p.x - this.pos.x) / sc, dz = (q.p.z - this.pos.z) / sc, z = dx * s + dz * c; if (S && i !== this.lead && z > .25) FP[i] = .55; return V(dx * c - dz * s, q.h || 0, z); });
  }
  animate(dt, wish, mag) {
    const k = this.k, p = k.p, S = this.sw, hv = Math.hypot(this.vel.x, this.vel.z), G = this.G, cy = G.cam.yaw; const atk = S || this.charge >= 0 || this.brace || this.kneel, sc = 1.12 * this.s.size;
    if (!atk && this.yankT <= 0 && !this.dead) { if (this.slide || this.dashT > 0) this.face = dampAngle(this.face, yawOf(this.vel.x, this.vel.z), 20, dt); else if (mag) this.face = dampAngle(this.face, yawOf(wish.x, wish.z), 13, dt); }
    this.yaw = dampAngle(this.yaw, this.face, atk ? 38 : 20, dt); k.root.position.copy(this.pos); k.root.rotation.set(0, this.yaw, 0, 'YXZ');
    const loc = v => v.clone().applyAxisAngle(UP, -this.yaw), inv = loc(V(this.vel.x, 0, this.vel.z));
    // what the body feels: pushes, brakes and turns
    const A = this.acc ||= V(), pv = this.pv0 ||= V(); if (dt > 0) { const a = loc(V(this.vel.x - pv.x, 0, this.vel.z - pv.z)).multiplyScalar(1 / dt).clampLength(0, 110); A.lerp(a, 1 - Math.exp(-9 * dt)); this.yr = damp(this.yr || 0, clamp(wrap(this.yaw - (this.oy ?? this.yaw)) / dt, -9, 9), 9, dt); } pv.copy(this.vel); this.oy = this.yaw;
    const gr0 = this.ground && !this.slide && this.dashT <= 0 && !this.slam && this.yankT <= 0 && !this.brace && !this.aura && !this.kneel, skid = gr0 && !S && !mag && hv > 3.2 && this.charge < 0 && !this.dead, run = gr0 && !S && hv > 1 && !skid && !this.dead, stand = gr0 && !run && !skid && !this.dead && S?.kind !== 'spin';
    this.ready = S || this.charge >= 0 ? .8 : Math.max(0, (this.ready || 0) - dt * (run ? 4 : 1));
    let T = { y: .92, lean: 0, side: 0, twist: 0, hip: 0, headYaw: clamp(wrap(cy - this.yaw), -1, 1) * (atk ? .35 : .85), headPitch: 0 }, F = [V(-.17, 0, .1), V(.17, 0, -.12)], FP = [0, 0], w = 20, z = .72, direct = false;
    if (this.dead) { T = { ...T, y: .48, lean: .75, headPitch: -.5, headYaw: 0 }; F = [V(-.2, 0, .45), V(.2, 0, -.2)]; w = 7; }
    else if (this.slide) { T = { ...T, y: .5, lean: -.5, twist: .5, hip: .2, side: -.14 + clamp(this.yr * .04, -.2, .2) }; F = [V(-.2, .02, .1), V(.12, .1, -.85)]; FP = [.3, -.5]; w = 24; }
    else if (this.slam) { T = { ...T, y: .95, lean: .75 }; F = [V(-.25, .35, .3), V(.2, .55, .1)]; FP = [.8, .6]; w = 30; }
    else if (this.dashT > 0 || this.yankT > 0) { T = { ...T, y: .74, lean: .85, twist: .25, hip: -.2 }; F = [V(-.15, .1, .8), V(.15, .34, .3)]; FP = [1.0, .8]; w = 40; z = .8; }
    else if (!this.ground) { const u = clamp(this.vel.y / 10, -1, 1); T = { ...T, y: .95, lean: .22 + u * .12 + clamp(-A.z * .003, -.15, .15), side: clamp(inv.x * .02, -.2, .2) }; F = [V(-.17, .22 + u * .12, .28 + u * .12), V(.17, .46 - u * .14, -.28)]; FP = [.7, .15]; if (this.flip > 0 && !S) { T.y = .8; T.lean = 1.0; F = [V(-.14, .42, -.12), V(.14, .5, -.2)]; } }
    else if (run) { // a captured run, driven by the ground we actually cover
      const ol = this.ph; this.ph += hv * dt * 1.12; const q = clamp(hv / 9.4, .3, 1.2), m = cycle('run', this.ph / 6.2832), lx = inv.x / hv, lz = inv.z / hv;
      F = [0, 1].map(i => { const a = (-m.f[i].z + .12) * (.55 + .75 * q), b = i ? .11 : -.11; FP[i] = -m.toe[i] * Math.min(1, q * 1.1); return V(b + lx * a, m.f[i].y * (.5 + .75 * q), lz * a); });
      T = { ...T, y: .88 + (m.y - .9) * 1.15 * q, lean: (.1 + .24 * q) * clamp(-lz, -.5, 1) + clamp(-A.z * .006, -.3, .35), side: clamp(-this.yr * .055, -.3, .3) - lx * .2 + clamp(A.x * .004, -.15, .15), twist: m.twist * 1.5 * q - .1, hip: -m.twist * 1.3 * q }; w = 30; z = .78;
      if (Math.floor(ol / Math.PI) !== Math.floor(this.ph / Math.PI)) { G.snd(this.onWet > .2 ? 'footstep_wet' : 'footstep', { gain: .35 }); if (this.onWet > .2) { G.blood.burst(this.pos, UP, 4, 3, 1, .04); this.trackT = 8; } else if (this.trackT > 0) { this.trackT--; const r = V(Math.cos(this.yaw), 0, -Math.sin(this.yaw)); G.blood.stamp(this.pos.x + r.x * .14 * (this.trackT % 2 ? 1 : -1), this.pos.z + r.z * .14 * (this.trackT % 2 ? 1 : -1), .5, { wet: .1, stain: .5, cell: -1, stretch: 1.6, rot: -this.yaw + 1.57 }); } }
    } else if (skid) { const q = clamp(hv / 9, 0, 1), sd = this.ph % 6.2832 > 3.14 ? 1 : 0; T = { ...T, y: .9 - .12 * q, lean: -.34 * q, hip: sd ? .35 : -.35, twist: sd ? -.1 : .1 }; F = [V(-.2, 0, sd ? .22 : -.46), V(.2, 0, sd ? -.46 : .22)]; FP = [sd ? .5 : -.28, sd ? -.28 : .5]; w = 30; if (rnd() < dt * 60 * q) G.sparkL.push({ x: this.pos.x + rr(-.2, .2), y: this.pos.y + .06, z: this.pos.z + rr(-.2, .2), vx: this.vel.x * .7 + rr(-2, 2), vy: rr(.5, 3), vz: this.vel.z * .7 + rr(-2, 2), t: rr(.1, .25) }); }
    else if (S?.kind === 'spin') { F = [V(-.26, 0, .24), V(.26, 0, -.24)]; }
    else { const b = Math.sin(G.time * 1.9), R = clamp(this.ready / .5, 0, 1); T.y = lerp(.925, .84, R) + b * .009; T.lean = lerp(.04, .2, R) + b * .012; T.twist = lerp(-.16, (this.sdx || 0) * -.35, R); T.hip = T.twist * .4; T.side = Math.sin(G.time * .8) * .02; w = lerp(11, 17, R); }
    if (this.brace) { T = { y: .93, lean: this.brace === 2 ? .5 : .02, side: 0, twist: 0, hip: 0, headYaw: 0, headPitch: this.brace === 2 ? .2 : 0 }; F = this.brace === 2 ? [V(-.12, .0, .42), V(.13, .1, .3)] : [V(-.2, 0, .06), V(.2, 0, -.06)]; FP = this.brace === 2 ? [.9, .7] : [0, 0]; w = 11; z = 1; }
    if (this.brace === 3) { // back against the strap, heels first
      T = { y: .8, lean: -.36, side: 0, twist: 0, hip: 0, headYaw: 0, headPitch: .05 }; F = [0, 1].map(i => { const a = ((this.pull || 0) + i * .5) % 1, x = i ? .2 : -.2; if (a < .62) { FP[i] = -.15; return V(x, 0, lerp(.16, -.62, a / .62)); } const u = (a - .62) / .38; FP[i] = .3; return V(x, Math.sin(u * 3.14) * .17, lerp(-.62, .16, u)); }); w = 26; }
    if (this.aura) { T = { y: .93, lean: .06, side: 0, twist: .1, hip: .02, headYaw: 0, headPitch: -.12 }; F = [V(-.24, 0, .12), V(.26, 0, -.16)]; FP = [0, 0]; }
    if (this.kneel) { T = { y: .52, lean: .42, side: 0, twist: .12, hip: 0, headYaw: 0, headPitch: -.3 }; F = [V(-.2, 0, .5), V(.22, 0, -.3)]; FP = [.8, 0]; w = 40; z = .9; }
    if (this.landT > 0) T.y -= this.landT * 1.5;
    // the sword, in the knight's own space
    this.idleT = stand && !S && !this.ready && hv < .5 ? (this.idleT || 0) + dt : 0;
    const gr = V(.52, .94, -.16), dr = V(.42, .84, .34).normalize(), ed = V(1, 0, 0); let sr = 8;
    if (S) {
      const f = loc(S.f), d = loc(S.d), wT = clamp(S.t / S.wind, 0, 1), r = clamp((S.t - S.wind - S.act) / S.rec, 0, 1); let th; if (S.t < S.wind) { th = S.a0 * smooth(wT); sr = 60; } else { th = S.th + .4 * (1 - (1 - r) ** 3); sr = 400; } this.sdx = d.x; this.sdy = d.y;
      const place = a => { const g = clamp(a, -2.2, 2.2) * .62; gr.set(0, 1.22, -.06).addScaledVector(f, Math.cos(g) * .46).addScaledVector(d, Math.sin(g) * .46); gr.y = Math.max(gr.y, .62); dr.copy(f).multiplyScalar(Math.cos(a)).addScaledVector(d, Math.sin(a)).normalize(); }; place(th);
      if (this.ground && d.y < -.25 && th > 0) { let n = 0; const L = 2.2 * k.sword.scale.y; while (gr.y + dr.y * L < .04 && th > -.4 && n++ < 40) { th -= .07; place(th); } if (n && !S.floor && d.y < -.6 && S.t > S.wind) { S.floor = 1; const t = k.root.localToWorld(gr.clone().addScaledVector(dr, L)); t.y = this.pos.y + .05; G.sparks(t, S.heavy ? 16 : 7); G.snd('slice_stone', { pos: t, gain: S.heavy ? .4 : .2 }); } } // a downward cut bites the floor instead of passing through it
      ed.crossVectors(loc(S.N), dr);
      // hips first, then the chest, and the blade last
      const c = clamp(th, -1.9, 1.9), lead = clamp(th + .75, -1.7, 1.7); T.hip = -Math.sin(lead) * d.x * .7; T.twist = -Math.sin(c) * d.x * 1.25; T.lean = .3 - d.y * Math.sin(clamp(th, -1.6, 1.6)) * .62 + (S.heavy ? .08 : 0); T.side = -d.x * (.06 + .12 * Math.sin(clamp(th, -1.5, 1.5))); T.headYaw *= .6; w = 44; z = .6;
      if (this.ground && !this.slide) { const u = clamp((th - S.a0) / (S.a1 - S.a0), 0, 1); T.y = lerp(.89, S.heavy ? .7 : .77, smooth(clamp(u * 1.5, 0, 1))) + r * .05; }
      if (S.kind === 'spin') { this.spinY = th; T.twist = -.35; T.hip = 0; T.lean = .22; T.y = .78; T.side = 0; k.root.rotation.y = this.yaw - th; gr.set(0, 1.05, -.5); dr.set(0, .05, -1).normalize(); ed.set(1, 0, 0); }
    } else if (this.charge >= 0) { const c = this.charge, sh = Math.sin(G.time * 70) * .012 * c; gr.set(.44 + sh, .96 + sh, .1); dr.set(.72, .16, .68).normalize(); ed.set(0, 1, 0); T.twist = -1.0 - .12 * c; T.hip = -.5; T.lean = .24 + .1 * c; T.y = .78 - .08 * c; sr = 18; w = 20; }
    else if (this.slam) { gr.set(0, .95, -.42); dr.set(0, -1, -.12).normalize(); sr = 40; } else if (this.slide) { gr.set(.52, .72, .06); dr.set(.88, .26, .4).normalize(); ed.set(0, 1, 0); sr = 16; } else if (this.yankT > 0) { }
    else if ((run || skid) && hv > 4) { const bob = Math.sin(this.ph * 2) * .035, sway = Math.sin(this.ph) * .07; gr.set(.42 + sway * .3, .84 + bob, .06); dr.set(.46 + sway, -.24 + bob * .6, .88).normalize(); ed.set(0, 1, 0); sr = 13; }
    else if (!this.ground) { gr.set(.42, 1.0, -.1); dr.set(.72, .3, .6).normalize(); sr = 12; }
    else if (this.ready > .12) { const sx = Math.abs(this.sdx || 0) > .35 ? Math.sign(this.sdx) : 0; if (sx) { gr.set(.27 * sx, .96, -.04); dr.set(.62 * sx, -.2, .72).normalize(); } else { gr.set(.1, .84, -.42); dr.set(.1, -.3, -.95).normalize(); } ed.set(0, 1, 0); sr = 11; } // stays where the cut left it, ready to go back the other way
    else if (this.idleT > 2.6) { gr.set(.1, .97, -.4); dr.set(-.3, -.43, -.85).normalize(); ed.set(0, 1, 0); sr = 4; } // nothing left to kill: the point rests on the floor
    if (this.brace) { gr.set(.42, this.brace === 2 ? 1.12 : 1.05, .02); dr.set(.28, this.brace === 2 ? -.05 : -.43, this.brace === 2 ? .95 : .86).normalize(); ed.set(0, 1, 0); sr = 9; }
    if (this.aura) { gr.set(.37, 1.1, -.2); dr.set(.7, -.5, -.36).normalize(); ed.set(0, .5, 1); sr = 60; } if (this.kneel) { gr.set(.3, .98, -.42); dr.set(.03, -1, -.1).normalize(); ed.set(0, 0, 1); sr = 60; }
    // feet: on the ground they belong to the ground. Every cut is a step into it
    if (stand) { F = this.stance(dt, S, sc, FP); direct = true; } else this.pl = false;
    const pvl = this.sv ||= {}, n = Math.max(1, Math.ceil(dt / .007)), h = dt / n; for (let i = 0; i < n && dt > 0; i++) for (const q in T) { const v = pvl[q] || 0; pvl[q] = v + ((T[q] - p[q]) * w * w - 2 * z * w * v) * h; p[q] += pvl[q] * h; } p.y = clamp(p.y, .36, 1.04);
    for (let i = 0; i < 2; i++) { if (direct) k.feet[i].copy(F[i]); else k.feet[i].lerp(F[i], 1 - Math.exp(-(run ? 45 : 22) * dt)); k.footPitch[i] = damp(k.footPitch[i], FP[i], run ? 40 : 18, dt); }
    k.grip.lerp(gr, 1 - Math.exp(-sr * dt)); k.dir.lerp(dr, 1 - Math.exp(-sr * dt)).normalize(); if (!Number.isFinite(k.dir.x)) k.dir.copy(dr); k.edge.lerp(ed, 1 - Math.exp(-sr * dt));
    k.handsOnly = !this.armed; if (k.handsOnly) { const sw = run ? Math.sin(this.ph) * .34 : 0; k.empty = [V(-.34, 1 + Math.abs(sw) * .3, -.1 + sw), this.yankT > 0 || this.sword?.t < .2 ? V(.2, 1.45, -.62) : V(.34, 1 + Math.abs(sw) * .3, -.1 - sw)]; } k.sword.visible = this.armed;
    const bl = damp(k.sword.scale.y, (this.isRed ? 1.4 : 1) * this.s.swordL, 8, dt), bw = damp(k.sword.scale.x, (this.isRed ? 1.4 : 1) * this.s.swordW, 8, dt); k.sword.scale.set(bw, bl, Math.min(bw, 1.6)); k.root.scale.setScalar(1.12 * this.s.size); this.cape.scaleK = this.s.capeK * this.s.size;
    if (this.flip > 0) { this.flip = S || this.ground || this.slam ? 0 : this.flip - dt; if (this.flip > 0) { const u = 1 - this.flip / .42, a = -6.2832 * (u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2); k.root.rotation.set(a, this.yaw, 0, 'YXZ'); k.root.position.sub(V(0, 1.15, 0).applyEuler(k.root.rotation)).y += 1.15; } } // the second jump is a somersault
    k.solve(); k.root.updateMatrixWorld(true);
    k.blood = this.gore * .34; this.gore = Math.max(0, this.gore - dt * .004); this.bladeB = Math.max(.12, (this.bladeB || 0) - dt * .05); k.swordBlood = this.isRed ? 1 : this.bladeB * .6; this.k.smat.userData.u.uGlow.value.setRGB(this.charge >= 1 ? .5 + .2 * Math.sin(G.time * 30) : this.isRed ? .35 : 0, 0, 0);
    this.burn(dt); const back = fwd(k.root.rotation.y).multiplyScalar(-1), gust = V(-this.vel.x, -this.vel.y * .6, -this.vel.z).multiplyScalar(1.15); if (this.isRed) gust.y += 7; if (this.aura) gust.set(back.z * 9 + back.x * 5, 6 + Math.sin(G.time * 9) * 2, -back.x * 9 + back.z * 5); this.cape.grow = damp(this.cape.grow, this.isRed ? 1.55 : 1, 5, dt); this.cape.update(this.aura || this.brace ? .0166 : Math.min(dt, .033), k.torso, this.pos, back, this.ground ? this.pos.y : this.pos.y - 5, gust); this.cape.soak = this.soak / 100; this.cape.glow = this.isRed ? .5 + .2 * Math.sin(G.time * 9) : this.soak >= 100 ? .16 + .1 * Math.sin(G.time * 6) : 0;
    if (this.soak > 15 && rnd() < dt * this.soak * .35) { const h = this.cape.hem(); G.blood.drop(h.x, h.y, h.z, rr(-.5, .5), 0, rr(-.5, .5), rr(.02, .045), 1); }
  }
}
