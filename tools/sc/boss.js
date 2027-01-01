for (const [st, t] of [[3, 2.2], [7, 3.2], [11, 2.5]]) {
  await page.evaluate(st => { G.god = true; G.start('warrior', { seed: 3, stage: st }); }, st); await run(1.3); await snap('b' + st); await run(t);
  await page.evaluate(() => { window.bt = 0; }); await run(4, i => { const B = G.boss; if (!B) return; const P = G.player, b = B.vol(P.pos).p; G.cam.yaw = Math.atan2(-(b.x - P.pos.x), -(b.z - P.pos.z)); G.cam.pitch = .05; if (i % 20 === 0) { press('atk'); rel('atk'); } }); await snap();
  await ev(() => { G.boss.hp = G.boss.maxHp * .3; }); await run(5, i => { const B = G.boss; if (!B) return; const P = G.player, b = B.vol(P.pos).p; G.cam.yaw = Math.atan2(-(b.x - P.pos.x), -(b.z - P.pos.z)); if (i % 20 === 0) { press('atk'); rel('atk'); } }); await snap();
  await ev(() => { const c = G.boss.center; G.boss && G.boss.hurt({ n: new c.constructor(.5, .8, .2).normalize(), at: c, push: new c.constructor(0, 0, -1), dmg: 999, ang: .4, src: 'light' }); }); await run(.6); await snap();
}
