await page.evaluate(require_bot); const st = +(process.env.ST || 0), sk = +(process.env.SK || 1), ev_ = +(process.env.EV || .45), N = +(process.env.N || 12);
await page.evaluate(([st]) => { G.start('warrior', { seed: 11, stage: st }); window.b = mkBot({ seed: 4, turn: .09, tick: 12 }); }, [st]); await run(sk, () => b()); for (let i = 0; i < N; i++) { await run(ev_, () => b()); await snap(); }
