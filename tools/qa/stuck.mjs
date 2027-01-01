// stage 3 CHOIR PRACTICE: does anyone ever reach a player who stands on the far side of the centre box?
import { open } from './lib.mjs'; import fs from 'fs';
const g = await open({ w: 960, h: 540 }), p = g.page; await p.evaluate(fs.readFileSync(new URL('./styles.js', import.meta.url), 'utf8'));
await p.evaluate(() => { G.ui.fade = (v, t, cb) => cb && cb(); window.botf = mkStyle('mash', { seed: 7 }); G.start('warrior', { seed: 7, stage: 2 }); });
for (let k = 0; k < 4; k++) { console.log(JSON.stringify(await p.evaluate(() => { for (let i = 0; i < 60 * 15; i++) { botf(); G.step(1 / 60); G.blood.add.n = G.blood.sub.n = 0; } const P = G.player; return { t: +G.stT.toFixed(0), wave: G.wi, P: [P.pos.x, P.pos.y, P.pos.z].map(v => +v.toFixed(1)), E: G.enemies.map(e => [e.name.slice(2), e.st, +e.stag.toFixed(1), ...[e.pos.x, e.pos.y, e.pos.z].map(v => +v.toFixed(1))].join(' ')), kills: G.stat.kills }; }))); }
await g.snap(); console.log(g.sheet('stuck.png', 1), g.errs); await g.close();
