// the real thing: game camera, real crowd, the bot playing
await page.evaluate(require_bot); await page.evaluate(() => { G.god = true; G.start('warrior', { seed: 11, stage: 0 }); window.B_ = mkBot({ seed: 8, turn: .1, tick: 10 }); adv(4, () => B_()); }); for (let i = 0; i < 24; i++) { await page.evaluate(() => adv(.05, () => B_())); await snap(); }
