import { open } from './lib.mjs';
const g = await open({ w: 960, h: 540 }), p = g.page; await p.evaluate(() => { G.ui.fade = (v, t, cb) => cb && cb(); G.god = true; });
for (const st of [0, 1, 2, 4, 5, 6, 8, 9, 10]) { await p.evaluate(st => { G.start('warrior', { seed: 3, stage: st }); adv(1); G.enemies.slice().forEach(e => e.remove()); G.enemies.length = 0; G.gore.clear(); G.noDir = true; adv(1.2); G.noDir = false; }, st); await g.snap(); }
console.log(g.sheet('themes.png', 3), g.errs); await g.close();
