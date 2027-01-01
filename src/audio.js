// All sound for DYE KNIGHT. Samples are embedded (no fetch), so this works from file://.
// Graph:  voice -> gain -> pan -> sfxIn -> tanh -> compressor -> sfxVol ----\
//         loops -> loopLP -> sfxIn;  sends -> predelay -> IR -> sfxVol -------> master -> soft clip -> out
//         music -> (clean + drive) -> musicLP -> duck -> musicVol ----------/
// tools/audio/mixdown.py re-renders the same graph offline from Sound.log; keep the constants in sync.
import { BANK } from './audio_bank.js';

// Seconds in the decoded file, a hair before a downbeat. Everything before `start` is an intro that plays once.
export const MUSIC_LOOPS = {
  act1: { bpm: 170, loopStart: 12.5571, loopEnd: 119.8511, gain: 1 }, // 76 bars
  act2: { bpm: 185, loopStart: 13.836, loopEnd: 87.7823, gain: 1 }, //   57 bars
  act3: { bpm: 160, loopStart: 18.163, loopEnd: 108.163, gain: 1 }, //   60 bars
};

// [reverb send, max voices, priority 0-3, music duck amount, duck seconds, loudness reach x]
const DEF = [0.1, 5, 1, 0, 0, 1];
const FX = {
  swing_light: [0.07, 4, 2], swing_heavy: [0.1, 3, 2], charge_loop: [0.05, 1, 3], charge_ready: [0.2, 1, 3],
  slice_flesh: [0.1, 6, 3, 0.16, 0.18], slice_bone: [0.12, 6, 3, 0.18, 0.2], slice_final: [0.2, 4, 3, 0.45, 0.5], slice_stone: [0.22, 4, 3, 0.2, 0.25], limb_off: [0.18, 3, 3, 0.35, 0.45],
  reslice: [0.08, 6, 3, 0.1, 0.12], splat_small: [0.06, 6, 0], splat_big: [0.1, 5, 1], gib_land: [0.07, 5, 0], blood_rain: [0.12, 2, 1],
  clang_parry: [0.34, 3, 3, 0.65, 0.75], deflect: [0.22, 3, 3, 0.2, 0.25], doorman_block: [0.24, 3, 2, 0.15, 0.25],
  sword_throw: [0.12, 2, 3], sword_spin_loop: [0.08, 2, 2], sword_stick_flesh: [0.12, 2, 3], sword_stick_stone: [0.26, 2, 3], yank: [0.1, 2, 3], recall_catch: [0.14, 2, 3],
  dash: [0.06, 2, 2], jump: [0.05, 2, 1], doublejump: [0.08, 2, 1], land: [0.1, 2, 1], slam_dive: [0.08, 1, 2], slam_impact: [0.26, 3, 3, 0.55, 0.6, 1.5],
  slide_loop: [0.04, 1, 2], slide_start: [0.06, 2, 1], footstep: [0.09, 3, 0], footstep_wet: [0.08, 3, 0], cape_soak_full: [0.2, 1, 3], wave_fire: [0.24, 3, 3, 0.35, 0.5],
  fullred_start: [0.34, 1, 3, 0.8, 1.5, 3], fullred_end: [0.24, 1, 3], hurt: [0.1, 2, 3, 0.3, 0.3], death: [0.35, 1, 3, 0.85, 2.5, 3], heal_tick: [0.04, 3, 0], lowhp_loop: [0, 1, 3],
  chorister_charge: [0.3, 3, 1], chorister_shoot: [0.24, 4, 1], husk_die: [0.14, 4, 1], doorman_step: [0.14, 3, 1, 0, 0, 1.4], wineskin_burst: [0.24, 3, 3, 0.55, 0.6, 1.8],
  scrubber_scrub_loop: [0.08, 3, 1, 0, 0, 1.5], scrubber_die: [0.16, 3, 3, 0.3, 0.35], paladin_ready: [0.26, 2, 2, 0, 0, 1.5], paladin_swing: [0.14, 3, 2], spawn: [0.18, 5, 1],
  boss_intro: [0.36, 1, 3, 0.8, 1.6, 5], boss_roar: [0.34, 2, 3, 0.65, 1.6, 5], boss_hit: [0.16, 4, 3, 0.25, 0.3, 3], boss_phase: [0.34, 1, 3, 0.7, 1.4, 5], boss_die: [0.38, 1, 3, 0.9, 3, 5],
  boss_step: [0.22, 2, 2, 0.12, 0.3, 4], boss_slam: [0.34, 2, 3, 0.65, 0.9, 4], column_crack: [0.26, 3, 2, 0, 0, 1.5], column_fall: [0.32, 3, 2, 0.25, 0.6, 2],
  stage_clear: [0.3, 1, 3, 0.75, 2.2], rank_up: [0.18, 1, 3, 0.25, 0.4], ui_hover: [0, 2, 1], ui_click: [0.06, 2, 3], ui_pick: [0.2, 1, 3, 0.4, 0.6], ui_error: [0.04, 1, 2],
  amb_cathedral: [0, 1, 3], amb_foundry: [0, 1, 3], amb_heaven: [0, 1, 3],
};
const fx = (name) => { const f = FX[name]; return f ? f.concat(DEF.slice(f.length)) : DEF; };

const MAX_VOICES = 40, MERGE = 0.015, REF = 7, ROLL = 0.9, MUSIC_TRIM = 0.55, SFX_TRIM = 0.62, IR_SEC = 1.9, PREDELAY = 0.014, XFADE = 0.025;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const num = (v, d) => (Number.isFinite(v) ? v : d);

let ctx = null, N = null, inited = false, readyResolve = null;
const bufs = {}; //                    name -> [{ buffer, off }]
const last = {}, voices = [], loops = new Map();
let uid = 0, log = null, woke = -1e9; // woke: resume() is async, so let the very click that unlocks audio be heard
const L = { x: 0, y: 0, z: 0, rx: 1, ry: 0, rz: 0 };
const vol = { master: 0.9, sfx: 1, music: 1 };
let slow = 0, intensity = 1;
const duckState = { amount: 0, t: -9, sec: 0 };

const guard = (fn) => (...a) => { try { return fn(...a); } catch (e) { if (!guard.told) { guard.told = true; console.warn('[sound]', e); } return undefined; } };
const emit = (type, o) => { if (log) log.push(Object.assign({ t: Sound.clock(), type }, o)); };
const r4 = (v) => Math.round(v * 1e4) / 1e4;

function mulberry(a) {
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
/** Stone nave: a handful of early slaps, then noise whose top end dies first. Unit energy per channel. */
function makeIR(sr) {
  const n = Math.floor(IR_SEC * sr), b = ctx.createBuffer(2, n, sr);
  for (let c = 0; c < 2; c++) {
    const d = b.getChannelData(c), rnd = mulberry(1234 + c); let lp = 0, hp = 0, e = 0;
    for (let i = 0; i < n; i++) {
      const t = i / sr, k = 1 - Math.exp((-2 * Math.PI * (900 + 7600 * Math.exp(-t / 0.28))) / sr);
      lp += k * (rnd() * 2 - 1 - lp); hp += 0.022 * (lp - hp); d[i] = (lp - hp) * Math.exp(-t / 0.3) * Math.min(1, 0.25 + t / 0.03);
    }
    for (const [ms, g] of [[0, 2.2], [11 + 3 * c, 1.6], [19 - 2 * c, -1.3], [31 + 4 * c, 1], [47 - 5 * c, -0.8]]) d[Math.floor((ms * sr) / 1000)] += g;
    for (let i = 0; i < n; i++) e += d[i] * d[i];
    e = 1 / Math.sqrt(e); for (let i = 0; i < n; i++) d[i] *= e;
  }
  return b;
}
function curve(fn, n = 4097) { const c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = fn((i / (n - 1)) * 2 - 1); return c; }
const satFn = (x) => Math.tanh(0.8 * x) / 0.8;
const clipFn = (x) => { const a = Math.abs(x), k = 0.78, c = 0.975; return a <= k ? x : Math.sign(x) * (k + (c - k) * Math.tanh((a - k) / (c - k))); };

function graph() {
  const g = (v) => { const n = ctx.createGain(); n.gain.value = v; return n; };
  const shaper = (fn) => { const a = g(0.25), w = ctx.createWaveShaper(); w.curve = curve((x) => fn(x * 4)); a.connect(w); return [a, w]; };
  const lowpass = (f) => { const b = ctx.createBiquadFilter(); b.type = 'lowpass'; b.frequency.value = f; b.Q.value = 0.5; return b; };
  N = {};
  N.master = g(vol.master); const [ci, co] = shaper(clipFn); N.master.connect(ci); co.connect(ctx.destination);
  N.sfxVol = g(vol.sfx); N.sfxVol.connect(N.master);
  const [si, so] = shaper(satFn); N.sfxIn = g(1); N.sfxIn.connect(si);
  const c = ctx.createDynamicsCompressor(); // slow-ish attack on purpose: the edge of each cut gets through, the mud behind it does not
  c.threshold.value = -12; c.knee.value = 8; c.ratio.value = 4; c.attack.value = 0.01; c.release.value = 0.14;
  so.connect(c); const trim = g(SFX_TRIM); c.connect(trim); trim.connect(N.sfxVol);
  N.loopLP = lowpass(20000); N.loopLP.connect(N.sfxIn);
  N.rev = g(1); const dl = ctx.createDelay(0.1); dl.delayTime.value = PREDELAY; const cv = ctx.createConvolver(); cv.normalize = false; cv.buffer = makeIR(ctx.sampleRate); N.rev.connect(dl); dl.connect(cv); const rg = g(0.9); cv.connect(rg); rg.connect(N.sfxVol);
  N.musicVol = g(vol.music * MUSIC_TRIM); N.musicVol.connect(N.master); N.duck = g(1); N.duck.connect(N.musicVol); N.musicLP = lowpass(20000); N.musicLP.connect(N.duck);
  N.musicIn = g(1); N.clean = g(1); N.musicIn.connect(N.clean); N.clean.connect(N.musicLP);
  const [di, dO] = shaper((x) => Math.tanh(2.2 * x) * 0.62); N.drive = g(0); N.musicIn.connect(di); dO.connect(N.drive); N.drive.connect(N.musicLP);
  tone(0);
}
const glide = (p, v, tc = 0.03) => { const t = ctx.currentTime; p.cancelScheduledValues(t); p.setTargetAtTime(v, t, tc); };
const slowRate = () => 1 - 0.5 * slow;
const musicTone = () => ({ f: Math.min(600 * Math.pow(20000 / 600, intensity), 20000 * Math.pow(380 / 20000, slow)), g: 0.5 + 0.5 * intensity, d: 0.28 * Math.max(0, intensity - 0.5) * 2 });
function tone(tc = 0.05) {
  if (!N) return; const m = musicTone();
  glide(N.musicLP.frequency, m.f, tc || 0.001); glide(N.clean.gain, m.g * (1 - m.d * 0.5), tc || 0.001); glide(N.drive.gain, m.g * m.d, tc || 0.001);
  glide(N.loopLP.frequency, 20000 * Math.pow(500 / 20000, slow), tc || 0.001);
}

// ------------------------------------------------------------------ decoding
let dec = null;
function decode(u8) {
  const ab = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  if (!dec) { const O = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext; try { dec = new O(1, 1, 44100); } catch { dec = ctx; } }
  return new Promise((res, rej) => { const p = dec.decodeAudioData(ab, res, rej); if (p && p.then) p.then(res, rej); });
}
/** Where the sound really begins: skips whatever encoder delay this browser left in. */
function onsetOf(b) {
  const d = b.getChannelData(0), m = Math.min(d.length, Math.floor(0.06 * b.sampleRate)); let pk = 0;
  for (let i = 0; i < d.length; i += 3) { const a = Math.abs(d[i]); if (a > pk) pk = a; }
  for (let i = 0; i < m; i++) if (Math.abs(d[i]) > 0.015 * pk) return Math.max(0, i / b.sampleRate - 0.0006);
  return d.length > m ? m / b.sampleRate : 0;
}
async function decodeAll() {
  const first = /^(ui_|swing|slice|reslice|splat|clang|foot|dash|amb_cathedral)/, jobs = [];
  for (const n of Object.keys(BANK)) { bufs[n] = []; BANK[n].src.forEach((u, i) => jobs.push([n, i, u])); }
  jobs.sort((a, b) => first.test(b[0]) - first.test(a[0]));
  const worker = async () => {
    for (let j; (j = jobs.shift()); ) {
      try { const b = await decode(j[2]); bufs[j[0]][j[1]] = { buffer: b, off: BANK[j[0]].loop ? 0 : onsetOf(b) }; for (const l of loops.values()) if (l.name === j[0]) startLoop(l); } catch { /* an undecodable variant stays silent */ }
    }
  };
  await Promise.all([1, 2, 3, 4, 5, 6].map(worker));
}

// ------------------------------------------------------------------ one-shots
function place(pos, reach = 1) {
  if (!pos) return { a: 1, pan: 0, d: 0 };
  const dx = num(pos.x, L.x) - L.x, dy = num(pos.y, L.y) - L.y, dz = num(pos.z, L.z) - L.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), ref = REF * reach;
  return { a: ref / (ref + ROLL * Math.max(0, d - ref)), pan: clamp(((dx * L.rx + dy * L.ry + dz * L.rz) / Math.max(d, 3)) * 0.75, -1, 1), d: d / reach };
}
function chain(src, gain, pan, send, lp, out) {
  const g = ctx.createGain(); g.gain.value = gain; src.connect(g); let n = g, p = null, s = null;
  if (lp) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = lp; f.Q.value = 0.3; n.connect(f); n = f; }
  if (ctx.createStereoPanner) { p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(p); n = p; }
  n.connect(out); if (send > 0) { s = ctx.createGain(); s.gain.value = send; n.connect(s); s.connect(N.rev); }
  return { g, p, kill() { try { n.disconnect(); if (s) s.disconnect(); } catch { /* already gone */ } } };
}
function cut(v) {
  const i = voices.indexOf(v); if (i >= 0) voices.splice(i, 1);
  emit('cut', { id: v.id });
  if (v.node) { const t = ctx.currentTime; v.node.g.gain.cancelScheduledValues(t); v.node.g.gain.setTargetAtTime(0, t, 0.008); try { v.src.stop(t + 0.06); } catch { /* not started */ } }
}
const play = guard((name, { gain = 1, rate = 1, pos = null, delay = 0, jitter = 0.06, variant = 0 } = {}) => {
  if (!BANK[name]) { const m = /^(.*)_(\d+)$/.exec(name); if (!m || !BANK[m[1]]) return; name = m[1]; variant = +m[2]; } // 'rank_up_3' picks that exact take
  const b = BANK[name];
  gain = Math.max(0, num(gain, 1)); rate = clamp(num(rate, 1), 0.1, 6); delay = Math.max(0, num(delay, 0));
  const now = Sound.clock(), f = fx(name), at = now + delay, pl = place(pos, f[5]); let lvl = gain * pl.a;
  if (lvl < 0.008) return;
  for (let i = voices.length - 1; i >= 0; i--) if (voices[i].end < now || voices[i].t > now + 30) voices.splice(i, 1);
  let same = 0, oldest = null;
  for (const v of voices) if (v.name === name) {
    if (Math.abs(v.t - at) < MERGE) { // stacked hits on one frame: one voice, slightly louder
      const up = Math.min(Math.max(v.lvl, lvl) * 1.08, Math.max(v.lvl, lvl, 1.35));
      if (up > v.lvl) { v.lvl = up; emit('gain', { id: v.id, gain: r4(up * v.g) }); if (v.node) v.node.g.gain.value = up * v.g; }
      return;
    }
    same++; if (!oldest || v.t < oldest.t) oldest = v;
  }
  if (same >= f[1]) cut(oldest);
  if (voices.length >= MAX_VOICES) {
    let w = null; for (const v of voices) if (!w || v.pri < w.pri || (v.pri === w.pri && v.t < w.t)) w = v;
    if (w.pri > f[2]) return; cut(w);
  }
  const k = b.src.length; let i = Math.floor(Math.random() * k); if (k > 1 && i === last[name]) i = (i + 1 + Math.floor(Math.random() * (k - 1))) % k; if (variant) i = clamp(variant - 1, 0, k - 1); last[name] = i;
  rate *= 1 + (Math.random() * 2 - 1) * num(jitter, 0);
  const lp = pl.d > 20 ? Math.max(1400, 20000 * Math.pow(0.5, (pl.d - 20) / 9)) : 0, v = { id: ++uid, name, t: at, end: at + b.dur[i] / rate, pri: f[2], lvl, g: b.g[i], node: null, src: null };
  voices.push(v); emit('play', { id: v.id, name, variant: i + 1, gain: r4(lvl * v.g), rate: r4(rate), pan: r4(pl.pan), send: f[0], lp: Math.round(lp), delay });
  if (f[3]) duck(f[3] * clamp(lvl, 0, 1), f[4], delay);
  const s = ctx && (ctx.state === 'running' || performance.now() - woke < 600) && bufs[name] && bufs[name][i]; if (!s) return;
  const src = ctx.createBufferSource(); src.buffer = s.buffer; src.playbackRate.value = rate; v.src = src; v.node = chain(src, lvl * v.g, pl.pan, f[0], lp, N.sfxIn);
  src.onended = () => { v.node.kill(); const q = voices.indexOf(v); if (q >= 0) voices.splice(q, 1); };
  src.start(ctx.currentTime + delay, s.off);
});

// ------------------------------------------------------------------ loops
function loopMix(l) { const p = place(l.pos, fx(l.name)[5]); return { gain: l.gain * p.a * BANK[l.name].g[0], pan: p.pan, rate: l.rate }; }
function startLoop(l) {
  const s = ctx && bufs[l.name] && bufs[l.name][0]; if (!s || l.src || l.dead) return;
  const m = loopMix(l), src = ctx.createBufferSource(), [a, b] = BANK[l.name].loop; src.buffer = s.buffer; src.loop = true; src.loopStart = a; src.loopEnd = b; src.playbackRate.value = m.rate * slowRate();
  l.src = src; l.node = chain(src, 0, m.pan, fx(l.name)[0], 0, N.loopLP); glide(l.node.g.gain, m.gain, 0.03); src.onended = () => l.node.kill(); src.start(0, a);
}
function pushLoop(l, force) {
  const m = loopMix(l), o = l.sent;
  if (!force && o && Math.abs(m.gain - o.gain) < 0.02 * Math.max(o.gain, 0.01) && Math.abs(m.pan - o.pan) < 0.02 && Math.abs(m.rate - o.rate) < 0.005) return;
  l.sent = m; emit('loop_set', { id: l.id, gain: r4(m.gain), rate: r4(m.rate), pan: r4(m.pan) });
  if (l.src) { glide(l.node.g.gain, m.gain, 0.025); glide(l.src.playbackRate, m.rate * slowRate(), 0.03); if (l.node.p) glide(l.node.p.pan, m.pan, 0.03); }
}
const DUD = { set() {}, stop() {} };
const loop = guard((name, { gain = 1, rate = 1, pos = null } = {}) => {
  if (!BANK[name] || !BANK[name].loop) return DUD;
  const l = { id: ++uid, name, gain: num(gain, 1), rate: clamp(num(rate, 1), 0.05, 6), pos, src: null, node: null, dead: false }; l.sent = loopMix(l); loops.set(l.id, l);
  emit('loop', { id: l.id, name, variant: 1, gain: r4(l.sent.gain), rate: r4(l.sent.rate), pan: r4(l.sent.pan), send: fx(name)[0] }); startLoop(l);
  return {
    set: guard((o = {}) => { if (l.dead) return; if (o.gain !== undefined) l.gain = Math.max(0, num(o.gain, l.gain)); if (o.rate !== undefined) l.rate = clamp(num(o.rate, l.rate), 0.05, 6); if (o.pos !== undefined) l.pos = o.pos; pushLoop(l); }),
    stop: guard((fade = 0.1) => {
      if (l.dead) return; l.dead = true; loops.delete(l.id); emit('loop_stop', { id: l.id, fade });
      if (l.src) { const t = ctx.currentTime; glide(l.node.g.gain, 0, Math.max(0.004, fade / 4)); l.src.stop(t + fade * 1.5 + 0.05); }
    }),
  };
});

// ------------------------------------------------------------------ ducking, slow-mo
/** Exponential dip: down in ~10 ms, held for a third of `seconds`, back over the rest. */
const duck = guard((amount, seconds = 0.4, delay = 0) => {
  const now = Sound.clock() + num(delay, 0); amount = clamp(num(amount, 0), 0, 1);
  const left = duckState.amount * Math.exp(-Math.max(0, now - duckState.t - duckState.sec * 0.35) / Math.max(0.02, duckState.sec * 0.22)); if (amount < left * 0.9) return;
  duckState.amount = amount; duckState.t = now; duckState.sec = seconds; emit('duck', { amount: r4(amount), seconds, delay });
  if (N) { const p = N.duck.gain, t = ctx.currentTime + delay; p.cancelScheduledValues(t); p.setTargetAtTime(1 - amount, t, 0.006); p.setTargetAtTime(1, t + seconds * 0.35, Math.max(0.02, seconds * 0.22)); }
});
const setSlow = guard((a) => {
  a = clamp(num(a, 0), 0, 1); if (Math.abs(a - slow) < 0.004 && a !== 0) return; if (a === slow) return;
  markMusic(); slow = a; emit('slow', { amount: r4(a) }); if (!ctx) return; tone(0.02);
  for (const l of loops.values()) if (l.src) glide(l.src.playbackRate, l.rate * slowRate(), 0.02);
  if (M.cur && M.cur.src) glide(M.cur.src.playbackRate, slowRate(), 0.02);
});

// ------------------------------------------------------------------ music
const M = { reg: {}, buf: {}, cur: null, pos: 0, mark: 0 };
function markMusic() { // keeps the song position in Sound.clock() time so a log attached mid-song still lines up
  const now = Sound.clock(); if (M.cur) { const r = M.reg[M.cur.id]; M.pos += (now - M.mark) * slowRate(); if (r && r.loopEnd) while (M.pos >= r.loopEnd) M.pos -= r.loopEnd - r.loopStart; } M.mark = now;
}
function bake(b, r) { // crossfade the jump into the samples so the native loop is seamless
  const s = b.sampleRate, e = Math.floor(r.loopEnd * s), a = Math.floor(r.loopStart * s), k = Math.floor(XFADE * s); if (e > b.length || a < k) return;
  for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < k; i++) { const u = (i + 1) / k; d[e - k + i] = d[e - k + i] * Math.cos((u * Math.PI) / 2) + d[a - k + i] * Math.sin((u * Math.PI) / 2); } }
}
function loadMusic(id) {
  const r = M.reg[id]; if (!r || !ctx) return Promise.resolve(null);
  return (M.buf[id] ||= decode(r.data).then((b) => { if (r.loopEnd) bake(b, r); return b; }).catch(() => null)); // ~50 MB decoded per track, so only what is needed stays
}
const fadeMusic = (c, fade) => { if (c && c.src) { glide(c.g.gain, 0, Math.max(0.01, fade / 3)); try { c.src.stop(ctx.currentTime + fade * 1.6 + 0.05); } catch { /* not started */ } } };
const music = {
  /** data: Uint8Array. Timing defaults come from MUSIC_LOOPS[id]. */
  register: guard((id, data, o = {}) => { M.reg[id] = { bpm: 120, loopStart: 0, loopEnd: 0, gain: 1, ...MUSIC_LOOPS[id], ...o, data }; delete M.buf[id]; }),
  /** Decode ahead of time (optional); play() does it on demand. */
  preload: guard((id) => loadMusic(id)),
  play: guard((id, { fade = 1 } = {}) => {
    const r = M.reg[id]; if (!r || (M.cur && M.cur.id === id)) return; markMusic();
    const old = M.cur, c = { id, src: null, g: null }; M.cur = c; M.pos = 0; M.mark = Sound.clock(); emit('music_play', { id, fade, offset: 0, gain: r.gain, loopStart: r.loopStart, loopEnd: r.loopEnd });
    for (const k of Object.keys(M.buf)) if (k !== id) delete M.buf[k];
    if (!ctx) return;
    loadMusic(id).then(guard((b) => {
      if (old) fadeMusic(old, fade); if (!b || M.cur !== c) return;
      c.g = ctx.createGain(); c.g.gain.value = 0; c.g.connect(N.musicIn); const s = ctx.createBufferSource(); s.buffer = b; if (r.loopEnd) { s.loop = true; s.loopStart = r.loopStart; s.loopEnd = r.loopEnd; }
      s.playbackRate.value = slowRate(); s.connect(c.g); c.src = s; glide(c.g.gain, r.gain, Math.max(0.005, fade / 3)); s.start();
    }));
  }),
  stop: guard((fade = 1) => { if (!M.cur) return; fadeMusic(M.cur, fade); M.cur = null; emit('music_stop', { fade }); }),
  /** 0 = far away behind a door, 1 = in the room and slightly driven. */
  setIntensity: guard((v) => { v = clamp(num(v, 1), 0, 1); if (Math.abs(v - intensity) < 0.005) return; intensity = v; emit('intensity', { amount: r4(v) }); if (ctx) tone(0.25); }),
  get current() { return M.cur && M.cur.id; },
};

export const Sound = {
  ready: new Promise((r) => { readyResolve = r; }),
  clock: () => performance.now() / 1000,
  init: guard(() => {
    if (inited) return Sound.ready; inited = true;
    try { const A = globalThis.AudioContext || globalThis.webkitAudioContext; ctx = new A({ latencyHint: 'interactive' }); graph(); } catch { ctx = null; N = null; }
    if (!ctx) { readyResolve(false); return Sound.ready; }
    decodeAll().then(() => readyResolve(true), () => readyResolve(false));
    const wake = () => { if (!document.hidden && woke > 0) Sound.unlock(); }; if (globalThis.document) document.addEventListener('visibilitychange', wake);
    return Sound.ready;
  }),
  /** Call from every user gesture; cheap once running. iOS can suspend again after a call or a tab switch. */
  unlock: guard(() => { if (!inited) Sound.init(); if (ctx && ctx.state !== 'running') { woke = performance.now(); const p = ctx.resume(); if (p && p.catch) p.catch(() => {}); } }),
  play, loop, duck: (a, s) => duck(a, s), setSlow, music,
  setListener: guard((p, r) => { if (p) { L.x = num(p.x, 0); L.y = num(p.y, 0); L.z = num(p.z, 0); } if (r) { L.rx = num(r.x, 1); L.ry = num(r.y, 0); L.rz = num(r.z, 0); } for (const l of loops.values()) if (l.pos) pushLoop(l); }),
  setVolumes: guard((v = {}) => {
    for (const k of ['master', 'sfx', 'music']) if (v[k] !== undefined) vol[k] = clamp(num(v[k], vol[k]), 0, 1.5); emit('volumes', { ...vol });
    if (N) { glide(N.master.gain, vol.master); glide(N.sfxVol.gain, vol.sfx); glide(N.musicVol.gain, vol.music * MUSIC_TRIM); }
  }),
  /** Stop every loop and one-shot (music untouched). */
  stopAll: guard((fade = 0.15) => { for (const l of [...loops.values()]) { l.dead = true; loops.delete(l.id); emit('loop_stop', { id: l.id, fade }); if (l.src) { glide(l.node.g.gain, 0, fade / 4); l.src.stop(ctx.currentTime + fade * 1.5 + 0.05); } } for (const v of [...voices]) cut(v); }),
  /** Assign [] to start recording; the current volumes, loops and song position are written first. */
  get log() { return log; },
  set log(a) {
    log = Array.isArray(a) ? a : null; if (!log) return; markMusic(); emit('volumes', { ...vol }); emit('slow', { amount: slow }); emit('intensity', { amount: intensity });
    for (const l of loops.values()) { const m = loopMix(l); emit('loop', { id: l.id, name: l.name, variant: 1, gain: r4(m.gain), rate: r4(m.rate), pan: r4(m.pan), send: fx(l.name)[0] }); }
    if (M.cur) { const r = M.reg[M.cur.id]; emit('music_play', { id: M.cur.id, fade: 0, offset: r4(M.pos), gain: r.gain, loopStart: r.loopStart, loopEnd: r.loopEnd }); }
  },
  names: Object.keys(BANK),
};
