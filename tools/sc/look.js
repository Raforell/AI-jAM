await run(2); await snap('title');
await ev(() => { G.god = true; G.start('warrior', { seed: 3 }); }); await run(.5); await ev(() => { window.clr = () => { G.noDir = true; G.enemies.slice().forEach(e => e.remove()); G.enemies.length = 0; G.queue = []; G.gore.clear(); G.blood.d.length = 0; }; clr(); }); await run(1.2); await ev('clr()');
const cam = (x, y, z, yaw, pitch, fov = 40) => page.evaluate(a => { G.cam.cine = c => { const P = G.player.pos; c.position.set(P.x + a[0], P.y + a[1], P.z + a[2]); c.rotation.set(a[4], a[3], 0, 'YXZ'); c.fov = a[5]; c.updateProjectionMatrix(); }; }, [x, y, z, yaw, pitch, fov]);
await ev(() => { G.player.soak = 45; }); await cam(1.6, 1.5, 3.6, .41, -.1); await run(.6); await snap('back');
await cam(-1.6, 1.5, -3.8, Math.PI + .4, -.1); await run(.02); await snap('front');
await ev(() => press('up')); await cam(4.6, 1.3, 0, 1.57, -.05); await run(.7); await snap('run');
await ev(() => { rel('up'); clr(); G.glints.length=0; }); for (const [k, x] of [['husk', -4.2], ['wineskin', -2.6], ['doorman', -.8], ['paladin', 1.2], ['louse', 2.8], ['leech', 4.1], ['chorister', 5.5]]) await page.evaluate(([k, x]) => { const P = G.player.pos; P.set(0, 0, 12); const e = G.spawn(k, { x, z: -1 }, true); e.ai = () => { }; e.yaw = Math.PI; if (e.fly) e.pos.y = 1; }, [k, x]);
await page.evaluate(() => { G.cam.cine = c => { c.position.set(.6, 1.7, 7.5); c.rotation.set(-.06, 0, 0, 'YXZ'); c.fov = 55; c.updateProjectionMatrix(); }; }); await run(.5); await snap('zoo');
