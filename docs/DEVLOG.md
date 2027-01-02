# Devlog (evidence of work done during the jam)
## 2027-01-01
- 15:31 UTC rules read, concept written (docs/DESIGN.md), first commit.
- Real-time mesh slicing, persistent blood map, ink-and-paper renderer, knight with cloth cape.
- 7 enemies, 3 bosses, 12 stages, 18 upgrades, endless mode, 3 difficulties.
- Sound bank from CC0 recordings + synthesis. 3 music tracks generated.
- Autoplay bot: full run without errors. Found FULL RED active 62-82% of the time (fixed), run too short (waves and boss health raised).
- Cover v1, v2, then a study of 30 successful covers (docs/COVER_STUDY.md) and v3.
- Monster mouths rebuilt, boss death cinematics, baroque cover (v5) using THOUSAND-THROAT's in-game model as reference.
- Crash found by the bot (deflected orb killing a boss) fixed, regression scenario added.
- Trailer v1, 48.5 s, recorded from the real game played by the bot (invulnerable). The three boss kills start with the boss at low health.
- Outside playtest by a fresh AI agent (docs/PLAYTEST.md, score 5.1). Everything in its list addressed except what only a human can judge (sound, mouse feel, real GPU).
- Three castles with distinct silhouettes, slingshot flight between them (author's idea), 2 new enemies, 16 visible upgrades, readable camera, new cover rendered in the game.

## Jan 1, performance and Windows build
- First human report: heavy stutter with another game open. Measured cause: about 20 shaders compiled mid-fight (worst frame 732 ms in software GL). `Game.warm()` now compiles them all while loading: 0 born in play, worst frame about 125 ms.
- Enemy parts are instanced (`batch.js`): about 400 draw calls down to about 240. Average cost per pixel did not change; a texture-based noise was slower and was dropped.
- Automatic resolution steps in only when frames are late, and can be turned off. Internal resolution is capped near 1440p by default (slider goes above).
- Windows shell in `desktop/`, packed by `tools/desktop.mjs`. Tested through its Linux twin; not yet run on Windows.

## Jan 1, after the first human playtest
- "The screen shakes so much I can't see": shake no longer stacks. Masher test: time above 1 degree went from about 50% to 0.
- "Every enemy is the same, spam wins": each special now has one rule (door, guard, seam, bomb, banner) and its own silhouette; light cuts bounce off iron. New enemy: the Casket. First meetings are introduced, and the dye screen shows the next room and what each dye is good against. Same three rooms, bots: masher 16 deaths, thinking bot 0.
- Arrival scene: the wall cracks and he comes through it.
- Kings resculpted in Blender (`tools/blender/bosses.py`, run headless), planted feet and spring motion. GORGE's belly opens and he can roll; a wall or a column stuns him.
- New cover, rendered in the game. The trailer still shows the old kings and has to be recorded again.

## Jan 1, third feedback round
- The slingshot is a place now: you leave the gate you emptied, walk to it with the next castle ahead, and he draws it with his back.
- The hole in the wall shows the real outside (same sky, the castle you left). The pale card behind it is gone.
- GORGE: longer arms, hands that slide around the belly; arm vertices inside the belly 0 to 5% on average, was visible in every idle.
- WHITE DEATH, GORGE and the paladins use captured human motion, re-timed (slow wind-up, fast hit, heavy recovery) on top of springs and planted feet. Feet both in the air while walking: 76% in a first version, now 0%.

## Jan 2: the knight and the arenas
- Found that every forward lean of the player had the wrong sign: he ran, cut and dashed leaning back. Fixed. Body rebuilt: hips lead, chest follows, planted steps into every cut, captured run (CMU 09_01), skid, somersault, downward cuts bite the floor, the sword rests where the last cut left it. Swing timing is untouched.
- One rule per arena (`src/rules.js`): censer you can bat, dead that get up unless cut twice, belts into rollers, blood tide, collapsing bridge, fingers that slam and can be cut off, altar that fills the cape, falling sky.
- Bot, two seeds per arena: all cleared; the rules cost the player 0 to 22 HP and killed enemies in most rooms.

## Jan 2, fourth feedback round
- "You can see the blood is stretched circles": it was. Drops are now soft streaks added into one field, and the final pass cuts that field at one level, so drops merge, string out and snap, with one outline and one shine. Measured on the same machine, three runs each: about 6% cheaper per frame than the old drops.
- "The sword is inside me": share of frames with the blade inside the armour (`tools/sc/swordclip.js`): idle 98% to 11%, slide 95% to 15%, charge 92% to 2%, air 60% to 2%, recover 54% to 4%. New carry poses, plus a solver that turns the blade aside.
- The blade burns while a skill is in it (FULL RED, a Crimson Wave just thrown, a charge that is ready).
- "I did not understand the bridge": red striped floor, RUN, an arrow to the middle, 3 seconds, and now a visible culprit, a centipede that goes through the bridge.
- Dye cards: drawn icons replaced by pictures posed and shot inside the game (`tools/dyeart.mjs`).
- The moon of the bridge was inside a tower. It is behind all of them now.
