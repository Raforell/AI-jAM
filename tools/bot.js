// Plays the game through the same Input the player uses. window.bot(i) once per sim step.
window.mkBot = (o = {}) => {
  let s = o.seed || 1; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; const B = { t: 0, sl: 0, hold: 0, plan: 0, log: [] }, I = G.input, tap = k => { press(k); rel(k); };
  return () => {
    const P = G.player; B.t++; if (G.state !== 'play' || G.cut || P.dead) { ['up', 'left', 'right', 'slide', 'atk', 'down'].forEach(rel); return; }
    let best = null, bd = 1e9, who = null; for (const e of G.enemies) { if (e.st === 'spawn') continue; const v = e.vol(P.pos), d = Math.hypot(v.p.x - P.pos.x, v.p.z - P.pos.z) - v.r + Math.max(0, v.p.y - 4) * .5; if (e.lit || e.owed && G.enemies.length > 2) continue; if (d < bd) { bd = d; best = v; who = e; } }
    const lit = G.enemies.find(e => e.lit && e.pos.distanceTo(P.pos) < 4.2), fall = G.enemies.find(e => e.name === 'a Casket' && (e.st === 'wind' && e.t > .45 || e.st === 'fall') && e.pos.distanceTo(P.pos) < 5.5); if ((lit || fall) && B.t % 9 === 0 && R() < (o.smart ?? .75)) { press(R() < .5 ? 'left' : 'right'); tap('dash'); return; }
    const iron = who && !(who.stag > 0) && (who.name === 'a Doorman' && !who.parts[who.sh].gone || who.name === 'a Paladin' && who.guarding);
    let tx = 0, tz = 0; if (best) { tx = best.p.x; tz = best.p.z; } const want = Math.atan2(-(tx - P.pos.x), -(tz - P.pos.z)); let dy = Math.atan2(Math.sin(want - G.cam.yaw), Math.cos(want - G.cam.yaw)); const k = o.turn || .14, tk = o.tick || 9; I.dx -= dy * k / .0022; const pw = best ? Math.max(-.3, Math.min(.4, Math.atan2(best.p.y - P.pos.y - 2.2, bd + 4))) - .1 : -.15; I.dy -= (pw - G.cam.pitch) * .1 / .0022;
    const danger = G.enemies.some(e => { const d = e.pos.distanceTo(P.pos); return (e.st === 'wind' && d < 4 && e.t > .3) || (e.boss && ['sweep', 'slash'].includes(e.st) && e.t > .4 && d < 7); }) || G.orbs.some(q => !q.mine && q.m.position.distanceTo(P.center) < 3.5), quake = G.quakes.some(q => { const d = Math.hypot(P.pos.x - q.m.position.x, P.pos.z - q.m.position.z) - q.r; return d > 0 && d < 3.2; });
    rel('left'); rel('right'); if (bd > 1.6) press('up'); else rel('up'); if (quake && P.ground) tap('jump');
    if (danger && B.t % 7 === 0) { if (P.clock - P.lastSwing > .34 && R() < (o.parry ?? .5)) { I.forceFlick = { x: R() < .5 ? 100 : -100, y: 10, m: 101 }; tap('atk'); } else { press(R() < .5 ? 'left' : 'right'); tap('dash'); } }
    if (B.hold > 0) { B.hold--; if (!B.hold) rel('atk'); return; } if (B.sl > 0) { B.sl--; if (!B.sl) rel('slide'); }
    if (P.soak >= 100 && G.enemies.length > 2 && !P.isRed) tap('red'); else if (P.soak > 60 && !P.isRed && G.enemies.length > 2 && R() < .012) tap('wave');
    if (B.t % tk === 0) {
      const r = R(); if (!P.armed) { if (P.sword.t > .25) tap('throw'); return; }
      if (bd < 5.5) { if (r < (iron && R() < (o.smart ?? .75) ? .8 : .09) && P.ground) { press('atk'); B.hold = iron ? 34 : 52; } else if (iron && R() < (o.smart ?? .75)) { } else if (r < .2 && P.ground) tap('jump'); else if (!P.ground && P.pos.y > 2 && r < .35) tap('slide'); else if (o.careful && G.enemies.some(e => (e.st === 'wind' || e.boss && ['sweep', 'slash', 'leap', 'slam', 'dive'].includes(e.st)) && e.pos.distanceTo(P.pos) < 7) && R() < .7) { } else { const a = who?.name === 'a Casket' && R() < (o.smart ?? .75) ? who.seam : R() * 6.28; I.forceFlick = { x: Math.cos(a) * 100, y: Math.sin(a) * 100, m: 100 }; tap('atk'); } }
      else if (r < .12 && bd < 22) tap('throw'); else if (r < .3 && !B.sl) { press('slide'); B.sl = 40; } else if (r < .4) tap('dash');
    } else if (!B.sl && P.ground && P.onWet > .3 && (P.hp < 70 || P.soak < 90) && B.t % 23 === 0) { press('slide'); B.sl = 28; }
  };
};
