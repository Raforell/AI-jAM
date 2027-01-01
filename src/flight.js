// The way to the next castle: a slingshot the size of a church. No words. He does not even move.
import * as THREE from 'three';
import { V, clamp, lerp, smooth, rr, rnd, UP } from './util.js';
import { Geo } from './geo.js';
import { inkMaterial, inkU } from './ink.js';
import { beam, castle } from './places.js';
import { THEMES } from './world.js';
import { Sound } from './audio.js';
import { ACTS } from './stages.js';

const T = { look: 2.3, still: 3.5, fly: 6.9, end: 7.9 }; // shot boundaries in seconds
const START = V(0, 9.2, 0), DIST = 560;

// fire, drawn: white heart, red body, black tongues
export function makeFire(scene) {
  const fg = new THREE.ConeGeometry(1, 1, 22, 14, true); fg.rotateX(Math.PI / 2); fg.translate(0, 0, .5); return [[1.75, 8.5, 2], [1.35, 7, 0], [.9, 4.6, 1]].map(([w, l, k]) => { const f = new THREE.Mesh(fg, new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { t: inkU.uTime, k: { value: k }, a: { value: 0 } }, vertexShader: 'varying vec3 p; uniform float t,a,k; void main(){ p=position; vec3 q=position; float z=q.z; float an=atan(q.y,q.x); q.xy*=1.+.28*sin(z*9.-t*26.+q.x*3.)*z+.16*sin(an*5.+t*19.)*sin(an*3.-t*13.+k)*(1.-z); q.x+=sin(z*6.-t*17.)*.16*z; q.y+=(cos(z*5.-t*21.)*.13+.35*z)*z; gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.); }',
      fragmentShader: `varying vec3 p; uniform float t,k,a; float h(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); } float n(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y); } void main(){ float an=atan(p.y,p.x); float q=n(vec2(an*2.2+3.,p.z*3.2-t*7.))*.6+n(vec2(an*5.,p.z*8.-t*13.))*.4; float e=q-p.z*1.02+.28; float lip=n(vec2(an*3.1+k*7.,t*9.))*.5+n(vec2(an*8.,t*15.))*.5; float z0=.02+.30*lip*lip+(k>1.5?.05:0.)+(1.-a); if(e<.06||p.z<z0) discard; vec3 c=mix(vec3(.03,.0,.01),vec3(.85,.0,.03),step(.16,e)*step(z0+.018,p.z)); if(k<1.5) c=mix(c,vec3(1.5,1.35,1.2),step(mix(.74,.56,k),e)*step(z0+.06,p.z)); gl_FragColor=vec4(c,1.); }` })); f.scale.set(w, w, l); f.visible = false; f.frustumCulled = false; scene.add(f); return f; });
}

export class Flight {
  constructor(G, act, done) {
    this.G = G; this.done = done; this.t = 0; this.act = act; G.state = 'play'; G.cut = true; G.input.enabled = true; G.ui.hudEl.classList.add('off'); G.ui.scr.className = 'scr off'; G.ui.fade(0, .5);
    const W = G.world, P = G.player; for (const e of G.enemies) e.remove(); G.enemies.length = 0; G.gore.clear(); G.blood.clear(); W.clear(); const th = THEMES[['cathedral', 'foundry', 'heaven'][act]]; this.night = act === 1;
    const sky = this.night ? 0x2a2a31 : 0xefece5; G.scene.background = new THREE.Color(sky); G.scene.fog = new THREE.Fog(sky, 60, 620); W.b = { type: 'circle', r: 1e4 }; W.open = false; W.wallH = 0; W.sd = V(-.45, .75, .5).normalize(); W.sun.intensity = 2.7; W.hemi.intensity = this.night ? 1.0 : 1.4; inkU.uSun.value.copy(W.sd); inkU.uArena.value = 64; inkU.uJoint.value = 0; inkU.uHero.value.w = 0;
    { const k = new Geo(), c = this.night ? 0xf4f1e9 : 0x0b0b0e; k.add(new THREE.CircleGeometry(250, 64), c, { p: [0, 215, -900] }); if (this.night) for (const [u, v, q] of [[-.35, .3, .17], [.4, .05, .22], [.05, -.4, .12], [.2, .55, .09]]) k.add(new THREE.CircleGeometry(250 * q, 24), 0xdcd8ce, { p: [u * 250, 215 + v * 250, -899] }); else for (let i = 0; i < 44; i++) { const a = i / 44 * 6.2832; k.spike([Math.sin(a) * 272, 215 + Math.cos(a) * 272, -900], [Math.sin(a), Math.cos(a), 0], i % 2 ? 8 : 13, i % 2 ? 130 : 260, 4, c); } const q = new THREE.Mesh(k.build(), new THREE.MeshBasicMaterial({ vertexColors: true, fog: false, side: THREE.DoubleSide })); q.frustumCulled = false; W.g.add(q); }
    const g = new Geo(), stone = this.night ? 0x8c8b90 : 0xdedbd3, dark = this.night ? 0x55545b : 0xa9a59b, wood = 0x5a5552;
    g.box(900, .2, 1500, this.night ? 0x8a8990 : 0xe9e6de, { p: [0, -.1, -500] });
    for (let i = 0; i < 26; i++) { const s = i % 2 ? 1 : -1, z = 30 - i * 30; g.ball(rr(26, 60), 1, this.night ? 0x77767d : 0xdcd8cf, { p: [s * rr(95, 210), -12, z], s: [1.6, .55, 1.2] }); }
    for (let i = 0; i < 260; i++) { const x = rr(-1, 1) * 70, z = 25 - rnd() * 560; if (Math.abs(x) < 4 && z > -14) continue; for (let k = 0; k < 3; k++) g.spike([x + rr(-.4, .4), 0, z + rr(-.4, .4)], [rr(-.5, .5), 1, rr(-.5, .5)], .05, rr(.5, 1.5), 3, 0x1a1a1e); }
    for (let i = 0; i < 34; i++) { const s = rnd() < .5 ? -1 : 1, x = s * rr(14, 62), z = -20 - rnd() * 480, h = rr(6, 13); beam(g, [x, 0, z], [x + rr(-1, 1), h * .6, z], .5, .6, 0x2b2a2d, 6); for (let k = 0; k < 5; k++) { const a = rnd() * 6.28, y = h * rr(.3, .6); beam(g, [x, y, z], [x + Math.cos(a) * h * .25, y + h * rr(.15, .4), z + Math.sin(a) * h * .25], .12, .2, 0x2b2a2d, 4); } }
    castle(g, 0, 0, -DIST, 13, this.night ? 0x1c1c21 : 0xd9d5cb, this.night ? 0x131317 : 0xb9b4a8, act + 3); for (const [x, z, s] of [[-210, -470, 7], [235, -540, 8], [-330, -640, 9]]) castle(g, x, 0, z, s, this.night ? 0x44434b : 0xe3e0d8, this.night ? 0x3a3941 : 0xcfcbc1, s);
    // the slingshot: one split trunk, iron bands, thigh-thick cords
    beam(g, [0, -1, -6], [0, 7, -6], 2.6, 3, wood, 9); for (const s of [-1, 1]) { beam(g, [0, 6.4, -6], [s * 3.6, 10.6, -6], 2, 2.2, wood, 8); beam(g, [s * 3.6, 10.2, -6], [s * 4.3, 16.6, -6], 1.5, 1.9, wood, 8); g.cyl(1.05, 1.05, .9, 9, 0x2a2a2f, { p: [s * 4.22, 15.5, -6] }); g.cyl(1.3, 1.3, .6, 9, 0x2a2a2f, { p: [s * 1.9, 8.7, -6], r: [0, 0, s * -.72] }); for (let k = 0; k < 3; k++) g.spike([s * 4.3, 16.4, -6], [s * (k - .6), 1.4, k - 1], .16, 1.5, 4, 0x2a2a2f); } g.cyl(1.9, 2.1, 1, 9, 0x2a2a2f, { p: [0, 3.2, -6] });
    for (let i = 0; i < 12; i++) { const a = i / 12 * 6.28; g.ball(rr(.9, 1.7), 0, dark, { p: [Math.cos(a) * 2.8, .2, -6 + Math.sin(a) * 2.8] }); }
    const m = new THREE.Mesh(g.build(), W.mat); m.receiveShadow = m.castShadow = true; m.frustumCulled = false; W.g.add(m);
    const cm = new THREE.MeshLambertMaterial({ color: 0x1b1a1d }); this.cords = [-1, 1].map(s => { const c = new THREE.Mesh(new THREE.CylinderGeometry(.2, .2, 1, 7), cm); c.castShadow = true; c.frustumCulled = false; W.g.add(c); return { c, a: V(s * 4.25, 15.5, -6), s }; }); this.pad = new THREE.Mesh(new Geo().box(1.7, .62, .2, 0x3a3436).build(), inkMaterial('body')); this.pad.castShadow = true; W.g.add(this.pad);
    this.fire = makeFire(G.scene);
    P.k.sword.visible = true; P.sword = null; P.fly.visible = P.chain.visible = false; P.sw = null; P.charge = -1; P.aura = false; P.brace = 1; P.yaw = P.face = 0; P.slide = P.slam = 0; P.ground = true; P.vel.set(0, 0, 0); P.cape.fresh = true; P.red = 0; P.place(0, 0, 0); this.pos(0);
    G.cam.c.far = 1400; Sound.music.stop(.8); G.amb?.stop(.5); G.amb = null; G.snd('column_crack', { gain: .5 }); this.creak = 0; this.bob = 0; G.cam.cine = (c, dt) => this.shoot(c, dt);
  }
  // knight position for time t
  pos(t) {
    const P = this.G.player; if (t < T.still) { const k = smooth(t / (T.look + .6)); P.pos.set(0, lerp(9.2, 7.2, k), lerp(-3, 9, k)); if (t > T.look) { const s = (t - T.look) * .02; P.pos.x += Math.sin(t * 90) * s; } }
    else { const u = (t - T.still) / (T.end - T.still), e = 1 - Math.pow(1 - u, 1.25); P.pos.set(0, 7.2 + Math.sin(clamp(u, 0, 1) * 2.5) * 62 * (1 - u * .25), 9 - e * (DIST - 20)); }
  }
  update(dt) {
    const G = this.G, P = G.player, o = this.t; this.t += dt; const t = this.t; const held = ['atk', 'jump', 'dash', 'throw', 'slide', 'wave', 'red'].some(k => G.input.held(k)); this.hold = held && t > .4 ? (this.hold || 0) + 1 / 60 : 0; G.ui.skip(this.hold / .8); if (this.hold > .8) return this.finish();
    const was = P.pos.clone(); this.pos(t); const flying = t > T.still; P.brace = flying ? 2 : 1; P.ground = true; P.face = P.yaw = 0; if (dt > 0) P.vel.subVectors(P.pos, was).multiplyScalar(1 / dt); const v = P.vel.clone();
    if (o < T.look && t >= T.look) { G.snd('charge_ready', { gain: .5 }); } this.creak -= dt; if (!flying && this.creak < 0) { this.creak = .42 - t * .07; G.snd('column_crack', { gain: .16 + t * .05, rate: .5 + t * .09 }); }
    if (o < T.still && flying) { G.freeze(.09); G.flash(1); G.cam.kick(1.1); G.snd('boss_slam'); G.snd('fullred_start'); G.snd('yank'); Sound.music.play(ACTS[this.act].music, { fade: .01 }); Sound.music.setIntensity(1); this.roar = G.sndLoop('slide_loop', { gain: .9, rate: .6 }); P.gore = .8; for (const f of this.fire) f.visible = true; }
    P.vel.set(0, 0, flying ? -16 : 0); P.animate(dt, V(), 0); P.vel.copy(v); const r = P.k.root;
    if (flying) { const u = (t - T.still) / (T.end - T.still), pitch = lerp(.35, -.55, u); r.rotation.set(pitch, 0, Math.sin(t * 2.2) * .05, 'YXZ'); r.updateMatrixWorld(true); P.cape.update(.0166, P.k.torso, P.pos, V(0, 0, 1), -99, V(Math.sin(t * 13) * 16, 10 + Math.sin(t * 19) * 9, 62)); P.cape.soak = 1; const d = v.clone().normalize(), c = P.center.addScaledVector(d, -.25); const q = new THREE.Quaternion().setFromUnitVectors(V(0, 0, 1), d.negate()); this.fire.forEach((f, i) => { f.position.copy(c).addScaledVector(d, i * .25); f.quaternion.copy(q); f.material.uniforms.a.value = clamp((t - T.still) * 5, 0, 1); }); if (dt > 0) for (let i = 0; i < 4; i++) G.blood.drop(c.x + rr(-1.3, 1.3), c.y + rr(-1.3, 1.3), c.z + rr(4, 7), v.x * .3, v.y * .3 + rr(-2, 2), v.z * .25, rr(.03, .09), 0); }
    const back = V(P.pos.x, P.pos.y + .72, P.pos.z + .34), rest = V(0, 14.6, -7.5), k = flying ? clamp((t - T.still) * 9, 0, 1) : 0, pd = back.clone().lerp(rest, k); if (flying) pd.y += Math.sin((t - T.still) * 38) * Math.exp(-(t - T.still) * 3) * 1.6; this.pad.position.copy(pd); this.pad.rotation.x = flying ? 0 : -.18; for (const q of this.cords) { const e = V(pd.x + q.s * .8, pd.y, pd.z), d = V().subVectors(e, q.a), L = d.length(); q.c.position.copy(q.a).addScaledVector(d, .5); q.c.scale.set(1, L, 1); q.c.quaternion.setFromUnitVectors(UP, d.multiplyScalar(1 / L)); }
    const S = G.world.sun; S.target.position.copy(P.pos); S.position.copy(P.pos).addScaledVector(G.world.sd, 42); if (t >= T.end) this.finish();
  }
  shoot(c) {
    const t = this.t, P = this.G.player, p = P.pos, sh = (a) => { c.position.x += rr(-a, a); c.position.y += rr(-a, a); }; c.up.set(0, 1, 0);
    if (t < T.look) { const k = smooth(t / T.look); c.position.set(lerp(-6.2, -5.4, k), lerp(7.2, 5.6, k), lerp(5.5, 14, k)); c.lookAt(lerp(1.5, .5, k), lerp(15.5, 15, k), -30); c.fov = 60; } // his back, the fork, and where he is going
    else if (t < T.still) { const k = (t - T.look) / (T.still - T.look); c.position.set(p.x + .55 - k * .2, p.y + 1.62, p.z - 2.9 + k * .75); c.lookAt(p.x, p.y + 1.72, p.z); c.fov = 38; sh(k * .008); } // the helm. nothing moves
    else if (t < T.still + .55) { c.position.set(15, 11, -7); c.lookAt(p.x, p.y + 1, Math.max(p.z, -60)); c.fov = 70; sh(.16); }
    else if (t < T.fly) { const u = (t - T.still - .55) / (T.fly - T.still - .55), a = lerp(-.55, .75, smooth(u)), R = lerp(5.2, 3.5, u); c.position.set(p.x + Math.sin(a) * R, p.y + lerp(-.3, 1.5, u), p.z - Math.cos(a) * R); c.lookAt(p.x, p.y + 1.15, p.z); c.fov = lerp(64, 50, u); sh(.02); } // the pose
    else { const u = (t - T.fly) / (T.end - T.fly); c.position.set(p.x + 2.6, p.y + 2.6, p.z + 5.2); c.lookAt(0, p.y * (1 - u * .4) + 1, p.z - 40); c.fov = lerp(64, 96, u); sh(.03 + u * .1); } // and the wall arrives
    c.updateProjectionMatrix(); this.G.post.fin.uniforms.speed.value = t > T.still ? .85 : 0;
  }
  cancel() { this.done = () => { }; this.finish(); this.G.cam.cine = null; this.G.cut = false; }
  finish() { if (this.over) return; this.over = true; const G = this.G; G.ui.skip(0); this.roar?.stop(.1); for (const f of this.fire) { G.scene.remove(f); f.material.dispose(); } G.player.brace = 0; G.cam.c.far = 220; G.player.k.root.rotation.set(0, 0, 0); G.flash(1); G.snd('column_fall'); G.input.end(); this.done(); }
}
