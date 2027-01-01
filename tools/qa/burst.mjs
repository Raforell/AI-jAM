// contact sheets of ordinary play by a human-slow player. burst.mjs <stage> <seed> <startSec> <everyFrames> <n> <style> <out>
import { open } from './lib.mjs'; import fs from 'fs'; const [st, sd, s0, ev, n, style, out] = process.argv.slice(2);
const g = await open({ w: 960, h: 540 }), p = g.page; await p.evaluate(fs.readFileSync(new URL('./styles.js', import.meta.url), 'utf8'));
await p.evaluate(([st, sd, style, s0]) => { G.ui.fade = (v, t, cb) => cb && cb(); window.botf = style === 'bot' ? mkBot({ seed: +sd, turn: .055, tick: 19, parry: .25 }) : mkStyle(style, { seed: +sd }); G.start('warrior', { seed: +sd, stage: +st }); for (let i = 0; i < s0 * 60; i++) { botf(); G.step(1 / 60); G.blood.flush(); } }, [st, sd, style, s0]);
for (let i = 0; i < n; i++) { await p.evaluate(ev => { for (let k = 0; k < ev; k++) { botf(); G.step(1 / 60); G.blood.flush(); } }, +ev); await g.snap(); }
console.log(g.sheet(out, 3), g.errs, g.dir); await g.close();
