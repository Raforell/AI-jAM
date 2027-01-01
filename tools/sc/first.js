await snap('title');
await ev(() => { G.god = true; G.start('warrior', { seed: 3 }); });
await run(.1); await snap(); await run(.45); await snap();
await run(.6);
for (const [x,y] of [[100,30],[-90,-10],[10,95]]) { await page.evaluate(([x,y]) => { G.input.forceFlick = { x, y, m: 105 }; press('atk'); rel('atk'); }, [x,y]); await run(.1); await run(.05); await snap(); await run(.3); }
await snap();
