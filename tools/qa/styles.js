// Bad-habit players. mkStyle(name,{seed,turn}) -> fn called once per sim step. Aim is human-slow.
window.mkStyle = (name, o = {}) => {
  let s = o.seed || 1, t = 0, hold = 0, ph = 0; const R = () => (s = (s * 16807) % 2147483647) / 2147483647, I = G.input, tap = k => { press(k); rel(k); }; const turn = o.turn || .055;
  return () => {
    const P = G.player; t++; if (G.state !== 'play' || G.cut || P.dead) { ['up', 'left', 'right', 'slide', 'atk', 'down'].forEach(rel); hold = 0; return; }
    let best = null, bd = 1e9; for (const e of G.enemies) { if (e.st === 'spawn') continue; const v = e.vol(P.pos), d = Math.hypot(v.p.x - P.pos.x, v.p.z - P.pos.z) - v.r + Math.max(0, v.p.y - 4) * .5; if (d < bd) { bd = d; best = v; } }
    if (name === 'idle') return;
    if (name === 'statuebeat') { if (t % 23 === 0) tap('atk'); return; } if (name === 'statuehold') { if (!hold) { press('atk'); hold = 1; } return; }
    if (name === 'statue') { if (t % 9 === 0) tap('atk'); return; } // never moves mouse or feet
    if (best) { const want = Math.atan2(-(best.p.x - P.pos.x), -(best.p.z - P.pos.z)), dy = Math.atan2(Math.sin(want - G.cam.yaw), Math.cos(want - G.cam.yaw)); I.dx -= dy * turn / .0022; const pw = Math.max(-.3, Math.min(.4, Math.atan2(best.p.y - P.pos.y - 2.2, bd + 4))) - .1; I.dy -= (pw - G.cam.pitch) * .1 / .0022; }
    if (bd > 1.6) press('up'); else rel('up');
    if (name === 'mash' || name === 'mash6' || name === 'mash4') { if (t % (name === 'mash' ? 7 : name === 'mash6' ? 10 : 15) === 0) tap('atk'); if (!P.armed) tap('atk'); return; }
    if (name === 'beat' || name === 'beat3') { if (t % (name === 'beat' ? 23 : 27) === 0) tap('atk'); return; } // one slow click at a time, never looks at tells
    if (name === 'hold') { if (!hold) { press('atk'); hold = 1; } if (!P.sw && P.charge < 0 && !I.held('atk')) press('atk'); return; } // LMB never released
    if (name === 'dashm') { if (t % 12 === 0) tap('dash'); else if (t % 7 === 0) tap('atk'); return; }
    if (name === 'slide') { press('slide'); if (bd > 9 && t % 40 === 0) tap('dash'); return; } // C never released
    if (name === 'wave') { if (P.soak >= P.s.waveCost && t % 15 === 0) tap('wave'); else if (t % 7 === 0) tap('atk'); if (P.ground && P.onWet > .2 && P.soak < 60 && hold <= 0 && t % 40 === 0) { press('slide'); hold = 24; } if (hold > 0 && !--hold) rel('slide'); return; }
    if (name === 'airm') { if (P.ground && t % 5 === 0) tap('jump'); else if (!P.ground && t % 9 === 0) tap(P.jumps < P.s.jumps && P.vel.y < 0 ? 'jump' : 'atk'); return; }
    if (name === 'spin') { if (hold > 0) { if (!--hold) rel('atk'); } else if (t % 3 === 0) { press('atk'); hold = 50; } return; }
    if (name === 'throw') { if (t % 12) return; if (P.armed) tap('throw'); else if (P.sword.t > .25) tap('throw'); return; }
    if (name === 'slam') { if (P.ground && t % 6 === 0) { tap('jump'); ph = t; } else if (!P.ground && !P.slam && t - ph === 14) tap('jump'); else if (!P.ground && !P.slam && t - ph > 26) tap('slide'); return; }
    if (name === 'red') { if (P.soak >= 100) tap('red'); if (t % 7 === 0) tap('atk'); if (P.ground && P.onWet > .25 && P.soak < 100 && !P.isRed) { if (hold <= 0 && t % 50 === 0) { press('slide'); hold = 24; } } if (hold > 0 && !--hold) rel('slide'); return; }
  };
};
window.hookQA = () => { // who hit me, was it on screen, was there a warning, who killed
  const q = window.qa = { hits: [], res: {}, kills: {}, vis: [0, 0, 0], far: 0, n: 0, maxgap: 0, gap: 0, parryUp: 0, red: 0 }; const P = G.player, th = P.takeHit.bind(P), ok = G.onKill.bind(G), V3 = P.pos.constructor;
  for (const c of Object.values(G.constructor.prototype)) { } const wn = new Map(); const gl = G.glint.bind(G); G.glint = (e, y, s, b) => { wn.set(e, G.time); q.black = b; gl(e, y, s, b); };
  P.takeHit = (d, f, a, o) => { const r = th(d, f, a, o), k = r || 'miss'; q.res[k] = (q.res[k] || 0) + 1; if (r === 'hit') { const p = f.clone().project(G.cam.c), v = f.clone().sub(G.cam.c.position), front = v.dot(G.cam.c.getWorldDirection(new V3())) > 0; q.hits.push({ st: G.stage, by: a?.name || o?.name, off: !(front && Math.abs(p.x) < 1 && Math.abs(p.y) < 1), warn: a && wn.has(a) ? +(G.time - wn.get(a)).toFixed(2) : null, d: Math.round(d * G.diff.dmg), lethal: P.dead }); } return r; };
  G.onKill = (e, c) => { q.kills[c.src || (c.self ? 'self' : '?')] = (q.kills[c.src || (c.self ? 'self' : '?')] || 0) + 1; q.gap = 0; ok(e, c); };
  window.sampleQA = () => { if (G.state !== 'play' || G.cut || P.dead) return; q.n++; if (P.isRed) q.red++; if (P.sw && P.sw.t < P.sw.wind + P.s.parryWin) q.parryUp++; q.gap += 1 / 60; q.maxgap = Math.max(q.maxgap, q.gap); let near = 1e9; for (const e of G.enemies) if (e.st !== 'spawn') near = Math.min(near, e.pos.distanceTo(P.pos)); if (near > 6) q.far++; 
    if (q.n % 10) return; const c = G.cam.c.position, head = P.center.clone().setY(P.pos.y + 1.55), mid = P.center; const blk = (T) => { const d = T.clone().sub(c), L = d.length(); d.normalize(); const near = (p, r) => { const u = p.clone().sub(c).dot(d); return u > .1 && u < L - .5 && p.distanceTo(c.clone().addScaledVector(d, u)) < r; }; for (const e of G.enemies) if (!e.boss && near(e.center, e.r * .7) || !e.boss && near(e.center.setY(e.pos.y + e.h * .85), .2)) return true; for (const g of G.gore.list) if (near(g.mesh.position, g.size * .6)) return true; return false; }; q.vis[0]++; if (blk(mid)) q.vis[1]++; if (blk(mid) && blk(head) || !P.k.root.visible) q.vis[2]++; };
};
