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
const resume = () => { paused = false; if (G.flight) ui.scr.className = 'scr off'; else ui.hud(true); input.enabled = true; input.lock(); Sound.music.setIntensity(1); };
const pause = () => { if (paused || G.state !== 'play' || G.player.dead) return; paused = true; input.enabled = false; Sound.music.setIntensity(.25); document.exitPointerLock?.(); ui.pause(resume, ui.onQuit); };
input.onUnlock = () => { if (G.state === 'play' && !window.BOT) pause(); }; input.onMenu = k => { if (k === 'start') return paused ? resume() : pause(); if (paused || G.state !== 'play') ui.nav(k); };
addEventListener('keydown', e => { if (!paused && G.state === 'play') return; const k = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right', KeyW: 'up', KeyS: 'down', KeyA: 'left', KeyD: 'right' }[e.code]; if (k && ui.nav(k)) e.preventDefault(); });
let pausedAt = 0; addEventListener('keydown', e => { if ((e.code === 'KeyP' || e.code === 'Escape') && !e.repeat) { if (!paused) { pause(); pausedAt = performance.now(); } else if (performance.now() - pausedAt > 250) resume(); } });
addEventListener('beforeunload', e => { if (G.state === 'play' && !window.BOT) { e.preventDefault(); e.returnValue = ''; } });
addEventListener('pointerdown', () => { Sound.unlock(); if (G.state === 'play' && !paused && !input.locked && !window.BOT) input.lock(); }); addEventListener('resize', () => G.resize()); document.addEventListener('visibilitychange', () => { if (document.hidden && !window.BOT) pause(); });
menuScene();
const loop = (t) => { if (!window.MANUAL) requestAnimationFrame(loop); const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (!paused) G.step(dt); else input.gamepad(dt); G.draw(); };
if (!window.MANUAL) requestAnimationFrame(loop);
