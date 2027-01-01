// real clock, real clicks: pause in the flight, QUIT TO TITLE, then click SQUIRE. What do I get?
import { open } from './lib.mjs'; const g = await open({ manual: false, w: 640, h: 360, q: .5 }), p = g.page; const S = () => p.evaluate(() => JSON.stringify({ state: G.state, stage: G.stage + 1, flight: !!G.flight, diff: G.diffId, en: G.enemies.length, y: +G.player.pos.y.toFixed(1), vis: G.player.k.root.visible, scr: document.querySelector('.scr').className }));
await p.click('[data-a=warrior]'); await p.waitForTimeout(1200); await p.evaluate(() => { G.start('warrior', { seed: 3, stage: 3 }); G.next(4); }); await p.waitForTimeout(3500); console.log('in flight', await S());
await p.keyboard.press('p'); await p.waitForTimeout(400); console.log('paused', await S()); await p.click('[data-a=q]'); await p.waitForTimeout(900); console.log('title', await S()); await g.snap('title');
await p.click('[data-a=squire]'); for (let i = 0; i < 6; i++) { await p.waitForTimeout(i < 2 ? 700 : 2500); console.log('new run', await S()); await g.snap(); }
console.log(g.sheet('quitflight.png', 4), g.errs); await g.close();
