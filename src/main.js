import { Game, Sound } from './game.js';
import { UI, OPT } from './ui.js';
import { Input } from './input.js';
import { MUSIC } from './music.js';
import { seed } from './util.js';
import { DYES } from './stages.js';

const canvas = document.createElement('canvas'); document.body.append(canvas);
const ui = new UI(), input = new Input(canvas), G = new Game(canvas, ui, input); window.G = G; window.Sound = Sound; window.DY = DYES;
try { Sound.init(); for (const [k, v] of Object.entries(MUSIC)) Sound.music.register(k, v, {}); } catch (e) { console.warn('audio unavailable', e); }
ui.apply(); let paused = false, last = 0;
const menuScene = () => { G.state = 'menu'; seed(5); G.attract(); ui.title(); };
ui.onLock = () => input.lock();
ui.onStart = (d, o) => { Sound.unlock(); input.lock(); paused = false; ui.fade(1, .1, () => G.start(d, o)); };
ui.onQuit = () => { paused = false; Sound.music.play('act1', { fade: .5 }); Sound.music.setIntensity(.3); menuScene(); };
const resume = () => { paused = false; if (G.flight && !G.flight.walk) ui.scr.className = 'scr off'; else ui.hud(true); input.enabled = true; input.lock(); Sound.music.setIntensity(1); };
const pause = () => { if (paused || G.state !== 'play' || G.player.dead) return; paused = true; input.enabled = false; Sound.music.setIntensity(.25); document.exitPointerLock?.(); ui.pause(resume, ui.onQuit); };
input.onUnlock = () => { if (G.state === 'play' && !window.BOT) pause(); }; input.onMenu = k => { if (k === 'start') return paused ? resume() : pause(); if (paused || G.state !== 'play') ui.nav(k); };
addEventListener('keydown', e => { if (!paused && G.state === 'play') return; const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }[e.code]; if (k && ui.nav(k)) e.preventDefault(); });
let pausedAt = 0; addEventListener('keydown', e => { if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { if (!paused) { pause(); pausedAt = performance.now(); } else if (performance.now() - pausedAt > 250) resume(); } });
if (!/ Electron\//.test(navigator.userAgent)) addEventListener('beforeunload', e => { if (G.state === 'play' && !window.BOT) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('pointerdown', () => { Sound.unlock(); if (G.state === 'play' && !paused && !input.locked && !window.BOT) input.lock(); }); addEventListener('resize', () => G.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && !window.BOT) pause(); });
seed(5); G.attract(); try { G.warm(); } catch (e) { console.warn('warm-up skipped', e); } menuScene();
// Keeps the frame rate by trimming internal resolution in small steps, and only while the machine is struggling.
const gov = { sum: 0, n: 0, wait: 90, ok: 0, cap: 1 };
const govern = ms => {
  if (!OPT.auto) { if (G.auto !== 1) { G.auto = 1; G.tier(0); G.resize(); } return; } if (document.hidden || ms > 250) return; if (gov.wait-- > 0) return; gov.sum += ms; if (++gov.n < 40) return; const avg = gov.sum / gov.n; gov.sum = gov.n = 0; const now = G.auto || 1;
  if (avg > 19.5) { gov.ok = 0; gov.cap = now; if (now > .99) gov.first = avg; if (now > .62) { G.auto = Math.max(.6, now * (avg > 30 ? .78 : .88)); G.resize(); } else if (G.lvl < 2) G.tier(G.lvl + 1); else if (avg > gov.first * .93) { G.auto = 1; G.tier(0); G.resize(); gov.wait = 1e9; } /* lower resolution did not help, so it is not the problem: give the picture back */ else return; gov.wait = 30; }
  else if (avg < 17.6 && ++gov.ok > 20 && now < 1) { gov.ok = 0; const up = Math.min(1, now * 1.1); if (up < gov.cap || Math.random() < .25) { G.auto = up; G.resize(); gov.wait = 30; } }
}; window.gov = gov;
// Options > Show FPS: speed, real drawing resolution and which graphics card is doing the work.
const fpsEl = document.body.appendChild(Object.assign(document.createElement('div'), { className: 'fps' })), ft = { t: 0, n: 0, worst: 0 };
const fps = ms => { if (!OPT.fps) { if (fpsEl.textContent) fpsEl.textContent = ''; return; } ft.t += ms; ft.n++; ft.worst = Math.max(ft.worst, ms); if (ft.t < 500) return; const c = G.r.domElement; fpsEl.textContent = `${Math.round(ft.n * 1000 / ft.t)} FPS  worst ${Math.round(ft.worst)} ms  ${c.width}x${c.height}  ${G.gpu}`; ft.t = ft.n = ft.worst = 0; };
const loop = (t) => { if (!window.MANUAL) requestAnimationFrame(loop); if (last && !window.MANUAL) { govern(t - last); fps(t - last); } const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (!paused) G.step(dt); else input.gamepad(dt); G.draw(); };
if (!window.MANUAL) requestAnimationFrame(loop);
