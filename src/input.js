const MAP = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right', Space: 'jump', ShiftLeft: 'dash', ShiftRight: 'dash', KeyC: 'slide', KeyE: 'wave', KeyQ: 'red', KeyF: 'red', KeyR: 'throw' };
const BTN = ['atk', 'wave', 'throw', 'slide', 'dash'];
export class Input {
  constructor(el) {
    this.el = el; this.down = new Set(); this.pressed = new Set(); this.dx = this.dy = 0; this.hist = []; this.sens = 1; this.enabled = false; this.locked = false; this.bot = null; this.invert = false; this.pad = null;
    addEventListener('keydown', e => { if (!this.enabled) return; const a = MAP[e.code]; if (a) { e.preventDefault(); if (!e.repeat) this.press(a); } });
    addEventListener('keyup', e => { const a = MAP[e.code]; if (a) this.release(a); });
    // embeds that refuse pointer lock still get a playable mouse: free cursor plus turning at the edges
    addEventListener('mousedown', e => { if (!this.enabled || !this.locked) return; e.preventDefault(); this.press(BTN[e.button] || 'atk'); });
    addEventListener('mouseup', e => this.release(BTN[e.button] || 'atk')); addEventListener('contextmenu', e => e.preventDefault());
    addEventListener('mousemove', e => { if (!this.locked || !this.enabled) return; const k = Math.abs(e.movementX) > 400 ? 0 : 1; this.move(e.movementX * k, e.movementY * k); }); addEventListener('blur', () => this.down.clear());
    document.addEventListener('pointerlockchange', () => { if (this.noLock) return; this.locked = document.pointerLockElement === el; if (!this.locked) { this.down.clear(); this.onUnlock?.(); } });
  }
  free() { if (this.noLock) return; this.noLock = this.locked = true; addEventListener('mousemove', e => { this.ex = e.clientX / innerWidth; }); }
  move(x, y) { this.dx += x * this.sens; this.dy += y * this.sens * (this.invert ? -1 : 1); this.hist.push([performance.now(), x, y]); if (this.hist.length > 60) this.hist.shift(); }
  async lock() { // raw input first, then plain lock, then the free-cursor fallback
    if (this.noLock || document.pointerLockElement) return; if (!this.el.requestPointerLock) return this.free();
    for (const o of [{ unadjustedMovement: true }, undefined]) { try { await this.el.requestPointerLock(o); return; } catch (e) { this.lockErr = e.name; } }
    if (this.lockErr === 'SecurityError' || this.lockErr === 'NotSupportedError') this.free(); // a cooldown refusal (Esc then click) just needs another click
  }
  press(a) { this.down.add(a); this.pressed.add(a); } release(a) { this.down.delete(a); }
  hit(a) { return this.pressed.has(a); } held(a) { return this.down.has(a) || !!this.pad?.[a]; }
  get x() { return (this.pad?.x || 0) + (this.down.has('right') ? 1 : 0) - (this.down.has('left') ? 1 : 0); } get z() { return (this.pad?.z || 0) + (this.down.has('up') ? 1 : 0) - (this.down.has('down') ? 1 : 0); }
  flick() { if (this.forceFlick) { const f = this.forceFlick; this.forceFlick = null; return f; } const now = performance.now(); let x = 0, y = 0; for (const h of this.hist) if (now - h[0] < 95) { x += h[1]; y += h[2]; } return { x, y, m: Math.hypot(x, y) }; }
  gamepad(dt) {
    if (this.noLock && this.enabled && this.ex !== undefined) this.dx += (this.ex < .06 ? -900 : this.ex > .94 ? 900 : 0) * dt;
    const g = [...(navigator.getGamepads?.() || [])].find(Boolean); if (!g) { this.pad = null; return; }
    { const b = i => !!g.buttons[i]?.pressed, now = { up: b(12) || g.axes[1] < -.6, down: b(13) || g.axes[1] > .6, left: b(14) || g.axes[0] < -.6, right: b(15) || g.axes[0] > .6, ok: b(0), back: b(1), start: b(9) }, was = this.mp || now; this.mp = now; for (const k in now) if (now[k] && !was[k]) this.onMenu?.(k); }
    if (!this.enabled) { this.pad = null; return; } this.noLock || (this.locked = true); const dz = v => Math.abs(v) < .16 ? 0 : v, b = i => g.buttons[i]?.pressed, n = { x: dz(g.axes[0]), z: -dz(g.axes[1]), atk: b(2) || b(7), throw: b(6) || b(3), jump: b(0), dash: b(1) || b(5), slide: b(4) || b(10), wave: b(3) && !b(6) ? 0 : b(13), red: b(11) };
    for (const k of ['atk', 'throw', 'jump', 'dash', 'slide', 'wave', 'red']) if (n[k] && !this.pad?.[k]) this.pressed.add(k); this.pad = n; const rx = dz(g.axes[2]), ry = dz(g.axes[3]); this.dx += rx * Math.abs(rx) * 1500 * dt; this.dy += ry * Math.abs(ry) * 1000 * dt;
  }
  end() { this.pressed.clear(); this.dx = this.dy = 0; }
}
