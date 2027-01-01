# Playtest: DYE KNIGHT, commit f47c773 (2027-01-01)
First outside playtest. MEASURED = numbers from bots driving the real game code. SAW = looked at in frames. OPINION = mine.
Limits: headless Chromium, software GL. I did not hear audio, feel a mouse, or measure real-GPU speed. Bots are not humans. One seed per row unless stated.
Scripts: `tools/qa/`. Screenshots: `/tmp/claude-0/s/320383684667/scratchpad/qa/` (written as `$Q/`, temporary).

**Verdict: great first ten seconds, then the game plays itself.** A bot that only clicks LMB, with no mouse and no movement, beats the FINAL BOSS with 82 of 100 HP left.

## 1. First 60 seconds, as the streamer
- **0 s** Title: good. One click and you are in. No logo, no cutscene. Best thing here.
- **0.4 s** Seven kills and "MASSACRE" before I touch anything. Loud and funny, but I did not do it.
- **3-10 s** I mash. Things split and the floor goes red. Good. Then a husk stands between me and the camera and I cannot see my knight (`$Q/human1.png`, last two rows).
- **15 s** I notice I never get hurt, so I stop aiming, sliding and reading tips. **Interest drops here.**
- **~33 s** Stage 1 is over (MEASURED, mash bot). I am still clicking, so a dye gets picked before I read it.
- **~36 s** Stage 2 is the same room with a new name, and a free "MASSACRE" again. **Second drop.**
- **60 s** I have seen swing, parry and blood. Nothing has forced me to use throw, slam, slide or the cape. I would quit around stage 3, unless chat tells me a boss is next.

## 2. Trailer and cover, as the chat
**Cover: leaning slop.** At 160 px (`$Q/tr/thumb.png`) the knight, the red and the white all read. The problem is how it reads:
- The smooth engraved armor, sword halo, two symmetrical monster heads, candles, thorns and begging hands look like a default AI illustration. At an AI jam, chat checks for that first.
- The blackletter D is closed like an O. "DYE" reads as "OYE".
- Nothing says "game". The knight stands still, and the real hook (cutting things in half, painting a white floor) is not happening. The in-game knight is a flat, blocky dark figure with a white cape, so it feels like bait.

**Trailer: W for 2 seconds, then a red blur.**

| Time | What I see | Chat |
|---|---|---|
| 0.0-0.5 | Tiny boss far away, empty grey floor, "THE BELLY OPENS", an HP bar already almost empty | scroll |
| 0.5-0.7 | White flash | ? |
| 0.7-3.9 | Gorge split in two, knight walks to camera, title | **W. Best shot in the whole kit** |
| 3.9-9.5 | Slam opening, "CUT ANYTHING". Around 8 s a large part of the frame is black hatching and the knight is hard to see | ok |
| 9.5-15.2 | "PAINT THE FLOOR" | fine |
| 15.2-26.5 | "BLOOD IS FUEL", 11 s of red on dark grey. At 16.5 s a husk fully hides the player | lost me |
| 26.5-34.4 | FULL RED, "SPEND IT ALL". Looks like the previous 15 s | "same clip" |
| 34.4-40 | Thousand-Throat. Ends on a big blank white polygon at the camera, then the same hero pose | repeat |
| 40-45.7 | White Death. Same pose, third time | repeat |
| 45.7-48.4 | Cover art | AI question again |

- HP reads exactly 100 in every sample, 2 per second, until the end card (`$Q/tr/hp/hp.png`). Chat will call god mode or bot.
- It never shows a different place, an upgrade, or the player in danger.
- **Rule risk:** your checklist asks for 30+ s of unedited gameplay. The longest uncut segment is 7.9 s, with captions on top (`tools/trailer_v1.json`). I did not see the official rule. Check it before anything else.

## 3. Judge scores (stingy)
| Criterion | /10 | Why |
|---|---|---|
| Fun and gameplay 40% | 5 | Superb cutting, but mashing is invincible, so no decision matters |
| Originality 20% | 6 | Persistent blood as fuel plus real slicing is fresh; the arena-wave frame is not |
| Polish 15% | 4 | One run-ending soft lock, endless air hover, blank upgrade cards, pad stuck in menus |
| Audiovisual 15% | 6 | Strong identity, hurt by one room and unreadable peaks. Audio not judged |
| Replayability 10% | 4 | Most upgrades do little. Endless did not threaten a base-stat bot at round 34 |
| **Weighted** | **5.1** | |

## 4. Problems, ranked by damage to winning

**1. [kills the run] [design] Mashing LMB is a permanent parry.**
- Cause: `src/player.js:72` parries while `S.t < wind + .17` (0.235 s), from any direction. Light swings can chain every 0.17 s. Parry uptime is 99-100% even at 4 clicks/s.
- MEASURED, warrior: clicking only, no mouse, no movement: 0 damage in stages 1, 2, 5, 6, 7, 9 and 11 (stage 6 hit my 300 s limit with one enemy left), and WHITE DEATH beaten in 108 s for 18 damage. It lost only to GORGE, and stalled in stages 3 and 10, where the player spawns on a box that ground enemies cannot climb (problem 7). Mashing at 4/s with basic aim: 0 damage in stages 1, 2, 8, 11 and 12. BUTCHER: last boss and Thousand-Throat both beaten with 0 damage.
- Repro: `node tools/qa/styles.mjs statue warrior 11 11`, `node tools/qa/styles.mjs mash butcher 11 11`
- Fix, already tried as a runtime patch (`tools/qa/whatif.mjs`): only a swing that starts 0.35 s or more after the last one can parry. The masher then takes 12, 24 and 40 damage in stages 1, 2 and 6, and dies 5 times in each of stages 8, 11 and 12. That is the curve you want, from one condition.

**2. [kills the run] [design] Slide is on CTRL while moving is on W. Ctrl+W closes the browser tab.**
- Hold Ctrl to slide, tap W to steer: tab gone, run gone. Chrome does not let a normal page cancel Ctrl+W. The game has no `beforeunload`, no fullscreen and no keyboard lock (`src/input.js:1`), and nothing is saved mid-run.
- NOT reproduced: headless has no tab strip. Test it by hand in 10 seconds.
- Fix: make C (or a mouse side button) the slide key everywhere, including the tip and the docs. Add a `beforeunload` prompt during a run.

**3. [kills the run] [bug] Dying as the last enemy dies loads the next stage with you dead.**
- PICK A DYE replaces the death screen. The next arena starts at 0 HP with no controls. Pause refuses because you are dead. Only a page refresh gets out.
- Natural trigger: the last enemy is a Wineskin that explodes on you. Stage 1's last wave has 3 of them.
- Cause: the 1.7 s clear timer (`src/game.js:133`) fires after the 1.5 s death timer (`src/game.js:138`), and `load()` never resets `dead`.
- Repro: `node tools/qa/bugs.mjs`, lines A (I placed the last Wineskin and set HP to 20; the rest is normal play). `$Q/bugs.png`
- Fix: skip `director()` and the clear callback while the player is dead.

**4. [kills the run] [design] Nine arenas, one room.**
- SAW `$Q/themes.png`: same arches, columns and floor in all three acts. Only the grey level and a few boxes change. "THE BONE FOUNDRY" has no foundry. This is also why the trailer looks like repeated shots.
- New content dries up too. The last new normal enemy (Paladin) arrives in stage 7, about 5 minutes of bot combat in. Act 3 adds none.
- Fix: one huge unique landmark and skyline per act (furnace mouths and hanging chains; open sky, no walls, a stair of bodies). Silhouettes, not textures.

**5. [kills the run] [design] The cover looks AI-made and does not show the game.** See section 2.
- Fix: build it from the real game: the trailer frame at 2.2 s (split Gorge, knight, blood on white), painted over or rendered at high quality. Open up the D.

**6. [hurts] [design] The trailer wastes frame one and repeats itself.** See section 2.
- Fix: start at 0.6 s. Never use the hero pose twice. Record with real damage so the HP bar moves. Cut the 15-26 s block in half. Check the unedited-gameplay rule.

**7. [hurts] [bug] You can hover forever, and ground enemies cannot climb.**
- Every air swing forces upward speed (`src/player.js:45`) and cuts gravity to 38% (`:126`). Jump, then click 6 times a second: still airborne after 20 s, 4.7 m up and rising. With enemies around, height reached 7 m at 100 HP. Frame rate changes it: 2.2 m at 30 fps, 4.1 m at 144 fps after 8 s.
- Standing on the tall box in stages 5 and 10 on BUTCHER: 40 s idle, 0 damage.
- Repro: `node tools/qa/fly.mjs`, `node tools/qa/fps.mjs`
- Fix: lift only on a hit, at most 3 times per jump. Let husks hop up boxes.

**8. [hurts] [design] At peak action you cannot find your knight.**
- SAW `$Q/b6.png` (last two rows), `$Q/puke.png`, trailer at 16.5 s. Blood sheets, a near-camera crescent that can fill half the screen, and husks standing between camera and player.
- MEASURED: bodies cover the knight's chest about 10% of the time while moving (17% at worst), up to 37% standing still. Airborne blood is not counted.
- Hatching close to the camera turns into thick zebra stripes that erase shapes, including both humanoid bosses (`$Q/b11.png`, `$Q/boss3.png`).
- 14 of 36 arena hits on the human-speed bot came from off screen. There is no damage direction marker.
- Fix: fade enemies and gore between camera and knight (columns already do this). Fade crescents near the lens. Cap hatch width up close. Give the knight a solid outline that is never covered. Add a red edge toward the attacker.

**9. [hurts] [design] The difficulty curve is upside down.**
- MEASURED, human-speed bot, warrior: the 9 arenas together cost 166 HP and no deaths. GORGE alone costs 187. On BUTCHER the only 2 deaths of the whole campaign are at GORGE.
- Mashers die 6 times to GORGE without finishing (238 s), then beat both later bosses untouched.
- Fix: do problem 1 first, then retest GORGE. Later arenas need enemies that attack together, not just more husks.

**10. [hurts] [design] Most upgrades do nothing you can feel.**
- MEASURED: each dye at MAX stacks against none, 4 runs each. Total clear time is 226 s with none and 212-236 s with 16 of the 17 I tested. Only CORPSE POWDER stands out (186 s, -18%). MEAT MAGNET was not tested. Kills are limited by walking and spawning, not by power.
- Repro: `node tools/qa/dyes.mjs 0` (also 1 and 2). This measures speed and damage taken, not looks.
- Fix: fewer number dyes, more visible ones. Sword 60% longer per pick. Slides leave a blade wave. Halves home in on enemies. The sword should look different by stage 4.

**11. [hurts] [design] Under half of a mashing fight runs at full speed.**
- MEASURED, stage 1: 34% of frames frozen by hit-stop and another 20% in slow motion (`node tools/qa/misc.mjs cuts`). Every hit and corpse re-cut adds a freeze.
- OPINION: on fodder this will feel like dropped frames, and viewers will call it lag.
- Fix: no freeze on husks unless 3+ die in one swing. Keep it for elites, parries and marble.

**12. [hurts] [design] Unblockable attacks use the same red glint as parryable ones.**
- The tip says "swing into the red glint". GORGE's leap and vomit show that glint and cannot be parried (`src/bosses.js:41-42`). The vomit is thin grey scratches with no marked area, 14 damage a tick (`$Q/puke.png`, row 2). That is the "why did I die" moment.
- Fix: a black or white skull glint for unblockable, and a solid cone on the floor for the vomit.

**13. [hurts] [bug] The upgrade screen picks itself and looks unfinished.**
- MEASURED, real clock: click WARRIOR, keep mashing, and a dye is chosen 348 ms after the screen appears (`node tools/qa/live3.mjs`).
- SAW: the top half of every card is blank (`$Q/wins.png`).
- Fix: ignore clicks for 0.6 s. Put a picture on each card.

**14. [hurts] [bug] "Gamepads work" is false outside combat.**
- MEASURED with a stub pad: no button starts a game, pauses, or leaves the death screen; the code has no pad input on the dye screen either (`src/input.js`, `gamepad()` returns when input is disabled).
- Fix: D-pad focus, A to confirm, Start to pause. Or remove the claim.

**15. [nitpick, but visible on stream] Small things that look unfinished.**
- Boss hits give no style. In the last boss fight the rank shows SPOTLESS or STAINED 85% of the time while the knight is soaked.
- Free "MASSACRE" at the start of nearly every arena kills the word. Keep it for stage 1.
- P or Esc opens pause but does not close it.
- Score survives death, and each retry of stage 1 adds about 1,300 free points.
- Endless: round 34 cost a base-stat bot 8 HP. After all 34 dye picks the screen has no buttons, which is a soft lock (`bugs.mjs`, line B, forced).
- Playtime is listed as 20 minutes. The bot needs 13 on warrior, without menus or deaths.

## 5. The 3 changes that would raise the score most
1. **Make parry a choice** (problem 1). One condition. It gives meaning to dash, slide, throw and every boss. Fix 3 and 7 in the same sitting.
2. **Three places that look different in silhouette** (problem 4). Helps the trailer, the audiovisual score and the "seen it all" feeling at once.
3. **New cover and a new first 15 seconds**, from real frames: start on the Gorge split, readable knight, three places, HP bar moving (problems 5, 6, 8).

And test Ctrl+W by hand today.

## 6. What works: do not break
- Under a second from click to carnage, with a cheap restart that keeps your dyes.
- Real slicing of bodies and marble, and blood that stays on the floor.
- White world, one red, and the cape as the meter. Recognizable in one frame.
- The Gorge split shot, and the Thousand-Throat fight, which stays the most readable.
- Stability: no exceptions and no NaN in any run; geometry count levels off over 8 endless rounds.

Note: the `tools/qa` scripts run private copies of the build in `$Q/game` and `$Q/mute`. To test new code, rebuild and copy `dist/game` there again (`--mute` build for `$Q/mute`).

---
## Lead's check (2027-01-01)
Re-run by hand: #1 (statue bot beats WHITE DEATH in 108 s, 18 damage taken), #3 (next arena loads with the player dead), #4, #7, #10 and the blank cards in #13. All confirmed.
Not a problem: the "unedited gameplay" rule risk in section 2. The jam FAQ says several unedited clips can add up to 30 s.
Still to test by hand: #2 (Ctrl+W closing the tab).
