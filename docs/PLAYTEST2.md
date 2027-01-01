# Playtest 2: DYE KNIGHT, commit 2d6be97 (2027-01-01)
Same rules as round 1. MEASURED = bots driving the real game code. SAW = looked at in frames. OPINION = mine.
Limits: headless, software GL. No audio, no mouse feel, no real-GPU speed. Bots are not humans; one seed per row unless stated. "std" = the upgrades a player would have by that stage.
Screenshots: `/tmp/claude-0/s/320383684667/scratchpad/qa/` (written as `$Q/`, temporary).

**Verdict: a much better game. Mashing now loses, and the places look different. But one upgrade brings the old problem back: take WINDMILL, hold LMB, touch nothing else, and the final boss dies.**

## 1. Your 15 old problems
| # | Problem | Now | Evidence |
|---|---|---|---|
| 1 | Mashing is a permanent parry | **Fixed** | Clicking only: dies 6 times in stage 1 and 6 times at the last boss (it had never died there). One slow click per 0.38 s also fails at all three bosses. WINDMILL replaces it, see section 4 |
| 2 | Ctrl+W closes the tab | **Fixed** | Ctrl is unbound, slide is C or a side mouse button, and there is a `beforeunload` prompt. Read in code; the prompt itself was not tested |
| 3 | Dead player in the next stage | **Fixed** | `bugs.mjs` line A now ends on BLED OUT |
| 4 | Nine arenas, one room | **Mostly fixed** | SAW `$Q/themes.png`: courtyard, ribs, bridge, palm, ruin are distinct. LAST PRAYERS (stage 3) and GORGE's hall are still the old arcade room |
| 5 | Cover looks AI-made | **Fixed, new weakness** | See section 3 |
| 6 | Trailer wastes frame one, repeats | **Partly** | Flight and new places help. Frame one is still a tiny boss. Hero pose is still used 3 times |
| 7 | Endless hover, safe boxes | **Fixed** | Jump and mash: you land within 1.6 s, the same at 30, 60 and 144 fps. On all 4 tested boxes BUTCHER now kills an idle player |
| 8 | Cannot find the knight | **Partly** | New pixel test, share of the knight visible, median: 93% stage 1, 90% stage 11, only 69% on the dark bridge (stage 7), where he is under 40% visible in 22% of samples |
| 9 | Curve upside down | **Partly** | Bosses now rise: 146, 272, 705 damage taken. Arenas do not, and BUTCHER has a wall. See section 4 |
| 10 | Upgrades do nothing | **Partly** | You can now see them (`$Q/looks.png`). Balance is the new problem |
| 11 | Too much hit-stop | **Mostly fixed** | Stage 1: frozen 34% -> 16%, slow motion 20% -> 13% |
| 12 | Same glint for blockable and not | **Mostly fixed** | The vomit has a clear striped cone (`$Q/tells.png`). The black glint is hard to spot in a black and white world |
| 13 | Dye screen picks itself, blank cards | **Partly** | Cards have icons. A masher still picks by accident, now at 828 ms instead of 348 |
| 14 | Gamepad stuck in menus | **Fixed** | Stub pad starts, pauses, retries and picks a dye |
| 15 | Small things | **Mostly fixed** | P closes pause, retry points are gone, endless always has cards. Boss rank is still wrong, see section 4 |

## 2. Scores
| Criterion | Old | New | Why |
|---|---|---|---|
| Fun and gameplay 40% | 5 | 6 | Parry is a real decision and bosses kill mashers. One common upgrade removes all of it |
| Originality 20% | 6 | 6.5 | The burning slingshot is a moment people will clip. Still waves in arenas |
| Polish 15% | 4 | 6 | Old soft locks gone, pad works, no escapes from open arenas. New bug when quitting in flight |
| Audiovisual 15% | 6 | 7 | Real places, far better last boss. Peaks are still a red blur. Audio not judged |
| Replayability 10% | 4 | 5 | Builds exist, but two of them are far ahead. Endless still does not threaten |
| **Weighted** | **5.1** | **6.15** | |

## 3. Trailer and cover, as the chat
**Cover: ship the in-game one** (`media/cover_1920x1080.png`), not the painted one. The painted one is prettier and still says "AI image" in half a second. The new one reads at 160 px, and "DYE" finally reads as DYE.
What holds it back (SAW):
- The red shape at lower left is the cape, but it looks like a giant red tail or club.
- The real sword is hidden behind the title, so "huge sword" is missing.
- The chest is one flat grey slab. It looks unfinished next to the detailed monster.
- Fix: put a long bloody blade on that diagonal instead of the cape, and add a few ink lines or a red edge to the chest.

**Trailer: W, with a soggy middle.**
| Time | What I see | Chat |
|---|---|---|
| 0.0-0.3 | Tiny boss, grey floor, HP bar almost empty | still a weak first frame |
| 0.3-3.5 | Gorge split, title | **W** |
| 3.5-9.2 | Castle yard, knight readable, clean cuts | W |
| 9.2-16.0 | Ribs and skull. New place, good silhouette | ok |
| 16.0-22.8 | Slingshot, helmet close-up, fire, moon | **W. The clip people will share** |
| 22.8-29.3 | Bridge. The caption covers the first 3 s and the knight is lost in red at 24 s | blur |
| 29.3-42.8 | Palm, then ruin: 13 s of white sky and red floor. "THE SWORD GETS LONGER" plays over shots where I cannot see the sword | attention drops |
| 42.8-50.3 | Two boss kills, same pose again. White Death in front of the black sun is strong | W for the sun |
| 50.3-52.9 | In-game cover | fine |

- HP never drops below 92% of maximum in my samples (2 per second). Nobody looks in danger.
- Unstaged clips add up to about 32 s (`tools/trailer_v2.json`), so 30 s is met by only 2 s. Do not trim those clips without adding another.
- Smallest fix: start 0.4 s later, drop the Thousand-Throat pose, and replace the ruin clip with one clear shot of a very long sword cutting a whole row.

## 4. Problems now, ranked

**1. [kills the run] [design] WINDMILL plays the game for you.**
- MEASURED: LMB held, no mouse, no movement, warrior. Stage 2 with only WINDMILL: cleared, 0 damage. Stage 11 std: cleared, 0 damage. WHITE DEATH std: dead in 40 s, no deaths, though HP got down to 3%.
- Also holding W and facing enemies, on BUTCHER: stage 11, 0 damage. (BUTCHER's last boss does stop it.)
- It is 1 of 16 dyes with 3 offered each time: roughly half of runs should see it before GORGE (my estimate).
- Repro: `node tools/qa/styles.mjs statuehold warrior 11 11 7 std,mill`
- Cause: a 6.5 m circle hits every turn, with no cost and no end (`src/player.js`, `s.mill`).
- Fix, tried as a runtime patch (`tools/qa/whatif2.mjs`): after the first turn use 60% reach, half damage, and 5 cape per turn. Holding then dies 5 times at the last boss and takes 110-137 damage in stage 11. Stage 2 is still free, so also make each turn slow you down.

**2. [hurts] [design] RED TIDE plus the cape deletes bosses.**
- MEASURED: mash and press E whenever it lights up. GORGE 21 s (RED TIDE and KING-SIZE CAPE only). Std plus RED TIDE: Thousand-Throat 22 s, WHITE DEATH 29 s, and 31 s on BUTCHER, all with no deaths. The careful bot needs 83-127 s for the last boss (two seeds, 0-1 deaths).
- Cause: all three waves hit the same large body at full damage.
- Repro: `node tools/qa/styles.mjs wave butcher 11 11 7 std,tide`
- Fix: one cast can hit a boss only once at full damage. Halving all three was not enough (47 s).

**3. [hurts] [bug] Quitting during the slingshot breaks the next run.**
- Repro with real clicks (`node tools/qa/quitflight.mjs`): pause in flight, QUIT TO TITLE, click SQUIRE. You see a red blob in a white void, then land in STAGE 5 of the new run with no upgrades. The title screen also loses its knight. `$Q/quitflight.png`
- Cause: `attract()` and `start()` never clear `G.flight`.
- Fix: cancel the flight in both, without calling its `done`.

**4. [hurts] [design] Anyone who mashes never sees your best scene.**
- MEASURED, real clock: clicking 6 times a second through the dye screen, the flight is skipped after 0.5 of 7.9 seconds (`node tools/qa/live4.mjs`). Any action key skips it.
- Fix: skip only by HOLDING a key for 0.7 s, with a small ring. Same idea for dye cards: ignore clicks until the mouse has moved or the button has rested.

**5. [hurts] [design] Difficulty rises only at bosses.**
- MEASURED, careful bot, warrior, damage per stage: 36, 96, 12, **146**, 40, 92, 39, **272**, 31, 25, 72, **705**. Castle 3's arenas hurt no more than castle 1's.
- BUTCHER: 7 deaths at WHITE DEATH without a win, on both seeds. All other stages together: 0 or 1 deaths.
- Whole campaign: 13 minutes on warrior, 0-1 deaths. You still list 20.
- Repro: `tools/qa/curve.sh butcher 21`
- Fix: bring bolters and bannermen in earlier and together, and give BUTCHER's last boss less health instead of less damage.

**6. [hurts] [design] The black castle swallows a dark knight.**
- MEASURED: see row 8 above (`node tools/qa/visible.mjs 6 bot long,cape,heavy`). SAW `$Q/b6b.png`: dark armor on dark walls, grey gore close to the lens.
- Fix: a light rim on the knight in castle 2, and fade gore within 2 m of the camera.

**7. [hurts] [design] Near peaks the screen is still one red sheet.**
- SAW in the trailer at 24 s and in `$Q/looks.png`: blood drops as big as the knight, and a red glint that covers a quarter of the frame when the enemy is close.
- Fix: cap drop and glint size on screen.

**8. [nitpick] [design] The style rank insults you during bosses.**
- MEASURED, careful bot: SPOTLESS or STAINED for 67%, 74% and 96% of the three boss fights. Repeated "CARVED" is worth almost nothing.
- Repro: `node tools/qa/rank.mjs`. Fix: do not reduce points for repeats on bosses, or hide the rank.

**9. [nitpick] [design] Endless does not threaten.**
- MEASURED: round 34, base stats, 0 deaths, 129 damage. A faster bot with upgrades went 32 rounds without dying.
- Fix: raise enemy damage and attack slots per round, not only numbers.

**10. [nitpick] [bug] Pausing the slingshot turns the HUD on over the rest of the scene.**
- `resume()` always shows the HUD (`src/main.js`). `$Q/tells.png`, last frame, shows the result (forced).
- Fix: skip that line while `G.flight` exists.

Checked and clean: 9 arenas at 24 headings with 5 ways to leave them (nobody got out, fell or stuck), enemies never out of bounds in 3 full arenas, flight skipped at 55 different moments with 7 keys, pause and resume in flight, 12 flights in a row, 32 endless rounds. No exceptions, no NaN. Off-screen hits are still 15 of 43 in arenas, but 38 of 43 had a warning and there are now edge markers.

## 5. With three more weeks
1. **Day 1:** problems 1 to 4. They are small, and number 1 decides whether a streamer plays ten minutes or an hour.
2. **Week 1: put five real strangers in front of it**, on real hardware, recorded, no help. Everything here comes from bots. Time a full run and fix the "20 minutes" claim.
3. **Week 2: make castle 3 the peak.** One arena per castle needs a rule of its own, not just a view: the bridge breaks, the palm closes, blood runs down the ziggurat. This is the best way to raise originality.
4. **Week 2: balance pass** with `tools/qa/mat.sh`: no lazy style should clear a boss on warrior.
5. **Week 3: trailer v3 and cover v3** from real human play, with one near-death moment and a visible giant sword. Test both on people for five seconds and ask what the game is about.
6. Then stop adding. Freeze three days before the deadline and only fix bugs.

# Round 3 (commit b5b8d1f, verify and rescore)
Same limits as above: bots, software GL, no audio, few seeds. "std" = the upgrades a player would have by that stage.

## 1. The 10 round-2 problems
| # | Problem | Now | Evidence |
|---|---|---|---|
| 1 | WINDMILL plays alone | **Partly** | LMB held and nothing else now dies 6 times at the last boss. It still clears stage 2 (12 damage) and stage 11 (106). Holding LMB and walking still beats WHITE DEATH on warrior on 4 of 4 seeds, but barely: HP falls to 1-9% |
| 2 | RED TIDE deletes bosses | **Partly** | Kill times doubled: GORGE 21 -> 46 s, Thousand-Throat 22 -> 41, WHITE DEATH 29 -> 59, BUTCHER 31 -> 64. Still no deaths. RED TIDE is no longer the cause, see section 4 |
| 3 | Quit in flight breaks the next run | **Fixed** | `quitflight.mjs`, real clicks: clean title, then stage 1 |
| 4 | Mashers skip the flight | **Fixed** | `live4.mjs`: mashing through it shows 7.88 of 7.9 s, and mashing no longer picks a dye |
| 5 | Difficulty rises only at bosses | **Mostly fixed** | Careful bot, warrior, arena damage per castle: 132, 212, 239 (second seed 80, 126, 137). On BUTCHER the last boss cost 3 deaths and a win on one seed; 5 deaths and no win in 330 s on the other |
| 6 | Dark castle hides the knight | **Partly** | He looks brighter in stills, but the pixel test barely moved: 69% -> 71% visible in stage 7, under 40% visible in 19% of samples (was 22%). Stage 5: 69% and 20% |
| 7 | Red sheet at peaks | **Partly** | Same moments compared (`$Q/b6b.png`, `$Q/b6c.png`): smaller drops, lens gore gone. The palm and bridge trailer shots are still mostly red floor |
| 8 | Rank insults you in boss fights | **Partly** | SPOTLESS or STAINED for 51%, 36% and 53% of the three fights (was 67, 74, 96) |
| 9 | Endless does not threaten | **Fixed, check the curve** | Base stats: 8 deaths in round 13, 1 in round 25, 10 in round 34. It kills now, but not in order. Not tested with upgrades |
| 10 | HUD on after pausing the flight | **Fixed** | `resume()` now leaves the HUD off during a flight (read in code) |

Also seen: LAST PRAYERS is now a real crypt with its own outline. GORGE's hall is the last old room. The dead-player soft lock stays fixed.

## 2. Scores
| Criterion | R1 | R2 | R3 | What holds it down |
|---|---|---|---|---|
| Fun and gameplay 40% | 5 | 6 | 6.5 | You can still face-tank the last boss without defending once |
| Originality 20% | 6 | 6.5 | 6.5 | Nothing new in the rules. Arenas differ in looks, not in how you play them |
| Polish 15% | 4 | 6 | 7 | No known soft lock. Never run by a human on a real GPU, and the 20 minute claim is still unproven |
| Audiovisual 15% | 6 | 7 | 7 | Crypt helps. Castle 2 is still hard to read. Audio not judged |
| Replayability 10% | 4 | 5 | 5.5 | Endless has teeth now. One plan still wins every boss |
| **Weighted** | **5.1** | **6.15** | **6.55** | |

## 3. Cover and trailer
**Cover: W. Ship it.** The huge bloody sword is finally there, it reads at 160 px, and it does not look like an AI image. Weak spot: two crossguards close together make the hilt confusing, and the chest is still plain.

**Trailer v3: W, better than v2.** The Gorge split now arrives almost at once (a tiny-boss frame and a flash take about 0.25 s). The new long-sword shot in front of the black sun (35.8-39.0 s) is clear and funny, and explains the upgrade in one look. The repeated Thousand-Throat pose is gone.
Still weak: 22.7-35.8 s (bridge, then palm) is 13 s of mostly red floor with a tiny knight. HP never goes below 91% of maximum, so nobody looks in danger. Unstaged clips add up to 31.7 s, so the 30 s rule is met by under 2 s.

## 4. Top 3 remaining problems
**1. [hurts] [design] Healing outruns the last boss.** Mash LMB, press E when it lights up, tap C now and then, never dodge or block. With std upgrades and no special dye, this beats WHITE DEATH with no deaths and HP never under 69% on warrior (2 seeds). With RED TIDE it holds on BUTCHER too, HP never under 51%. The careful bot that dodges and blocks died 5 times on one of those warrior seeds.
- Cause, MEASURED by removing one piece at a time (`node tools/qa/facetank.mjs warrior 7`, and `butcher 21`): it takes 492 damage and heals 491. On BUTCHER it takes 717 and heals 717. Without healing, or without the wave, it dies 4 times.
- Smallest fix: cap healing from blood in boss fights (for example 12 HP per slide, then a 2 s wait), or let blood spilled by a boss heal at a third. Then retest the careful bot, which may need the boss a little softer.

**2. [hurts] [design] Castle 2 is still hard to read.** In one sample out of five the knight is under 40% visible (stages 5 and 7). A brighter rim was not enough: put a lighter floor or fog behind him, or dim the blood around his feet.

**3. [hurts] [unknown] No human has played it.** Every number here comes from bots. Ctrl+W, mouse feel, sound, frame rate and real run length are all unchecked. Five strangers on real PCs will find more than a fourth round from me.

---
## After round 3 (lead)
- Blood heals from a small tank (12 in boss fights, slow refill). Mash + wave + slide no longer survives WHITE DEATH (3-4 deaths on warrior and butcher).
- NOT DRY YET is given back on retry. Each death in a boss fight leaves the king 12% weaker, up to three times.
- Boss orbs and shockwaves now use the boss damage scaling; SQUIRE bosses use the full easy scaling.
- Castle 2: lighter floor and wider cutaway. Without the cape upgrade the knight is 89% visible in stage 7: what hid him was his own bigger cape, now smaller.
- Not rescored. Next judge: humans.
