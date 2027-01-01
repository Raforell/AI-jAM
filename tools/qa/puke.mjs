// GORGE vomit as the player sees it, then deaths sequence and FULL RED burst
import { open } from './lib.mjs'; import fs from 'fs';
const g = await open({ w: 960, h: 540 }), p = g.page; await p.evaluate(fs.readFileSync(new URL('./styles.js', import.meta.url), 'utf8'));
await p.evaluate(() => { G.ui.fade = (v, t, cb) => cb && cb(); window.botf = mkStyle('mash', { seed: 7 }); G.start('warrior', { seed: 7, stage: 3 }); adv(3); G.boss.st = 'puke'; G.boss.t = 0; G.boss.vs = 0; });
for (let i = 0; i < 6; i++) { console.log(await p.evaluate(() => { adv(.35, botf); return [G.boss.st, +G.boss.t.toFixed(2), Math.round(G.player.hp)].join(' '); })); await g.snap(); }
await p.evaluate(() => { G.start('warrior', { seed: 7, stage: 8 }); adv(9, botf); G.player.soak = 100; press('red'); rel('red'); adv(.5, botf); }); for (let i = 0; i < 6; i++) { await p.evaluate(() => adv(.45, botf)); await g.snap(); }
console.log(g.sheet('puke.png', 3), g.errs); await g.close();
