// clueless human, real clock, real input. Plays Warrior with LMB mashing and bad aim.
import { open } from './lib.mjs';
const g = await open({ manual: false, mute: false, w: 960, h: 540, q: .6, prompts: 1, opt: { prompts: 1 } }); const p = g.page;
const st = async l => console.log(l, JSON.stringify(await p.evaluate(() => ({ s: G.state, lock: !!document.pointerLockElement, hp: Math.round(G.player.hp), k: G.stat.kills, en: G.enemies.length, stage: G.stage, t: +G.stT.toFixed(1), prompts: document.body.innerText.replace(/\s+/g, ' ').slice(0, 220) }))));
await g.snap('title'); await st('title'); await p.keyboard.press('Enter'); await p.waitForTimeout(500); await st('enter');
await p.click('[data-a=warrior]').catch(() => {}); await p.waitForTimeout(700); await g.snap(); await st('0.7s');
await p.waitForTimeout(2000); await g.snap(); await st('idle 2.7s');
for (let i = 0; i < 9; i++) { await p.keyboard.down('w'); for (let j = 0; j < 5; j++) { await p.mouse.move(480 + Math.random() * 120 - 60, 270 + Math.random() * 30 - 15); await p.mouse.down(); await p.mouse.up(); await p.waitForTimeout(150); } await g.snap(); await st('mash' + i); }
console.log(g.sheet('human1.png', 3), g.errs); await g.close();
