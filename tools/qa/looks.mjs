// stills: knight with max visual upgrades vs none; windmill; three swords; wave x3; dye screen. node tools/qa/looks.mjs
import { open } from './lib.mjs'; import fs from 'fs'; const g = await open({ w: 800, h: 450, q: 1 }), p = g.page; await p.evaluate(fs.readFileSync(new URL('./styles.js', import.meta.url), 'utf8'));
const set = ids => p.evaluate(ids => { G.ui.fade = (v, t, cb) => cb && cb(); G.god = true; G.start('warrior', { seed: 3, stage: 6 }); for (const x of ids) DY.find(d => d.id === x).f(G.player.s, G.player); adv(2.2); }, ids);
await set([]); await g.snap(); await set(['long', 'long', 'long', 'heavy', 'heavy', 'cape', 'hp', 'hp']); await g.snap();
const act = async (ids, f, a, b) => { await set(ids); await p.evaluate(f); await p.evaluate(s => adv(s), a); await g.snap(); if (b) { await p.evaluate(s => adv(s), b); await g.snap(); } };
await act(['mill'], () => press('atk'), 1.3, .2); await p.evaluate(() => rel('atk')); await act(['three'], () => { press('throw'); rel('throw'); }, .16, .15); await act(['tide'], () => { G.player.soak = 100; press('wave'); rel('wave'); }, .14); await act(['step'], () => { press('up'); press('dash'); rel('dash'); }, .1); await p.evaluate(() => rel('up'));
await p.evaluate(() => { G.state = 'dye'; G.offer(); }); await p.waitForTimeout(300); await g.snap();
console.log(g.sheet('looks.png', 3), g.errs); await g.close();
