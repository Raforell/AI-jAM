# DYE KNIGHT: design doc
Started 2027-01-01 (after 06:00 UTC jam start). Nothing here predates the jam.

## Pitch
The world has been bleached. Pale monsters drank every drop of red and hoard it in their guts.
You are a knight with a two-handed sword taller than you are and a clean white cape.
**Cut them open anywhere, at any angle. Paint the floor. Slide through it. Your cape drinks it. Cut harder.**

## RULE ZERO: trailer and cover first
Entries are picked by scrolling trailers and covers. Every decision is checked against:
1. First 2 seconds of the trailer = the most absurd cut in the game. No logo, no fade-in.
2. Reads with the sound OFF and at thumbnail size: white world, one red, one huge sword.
3. The game itself opens the same way: the player is slicing something within 5 seconds of pressing start.
4. Every mechanic must be explainable by one silent 3-second clip. If it isn't, cut it.

## Tone: HELL YEAH
Heavy metal album cover. Huge sword, huge monsters opened down the middle, humor of someone who mains a warrior.
Nothing cute, nothing delicate. Voters are the jam community; a panel judges the finalists.

## The loop (everything feeds it)
1. CUT: real-time mesh slicing. The blade's actual plane splits monsters, corpses and marble columns.
2. SPILL: blood lands in a persistent floor map. Wet blood is fuel.
3. SLIDE: blood is fast. Sliding on wet blood boosts speed, heals, and soaks the cape (and dries the floor).
4. CAPE: the cape IS the meter. White = empty, dripping red = full.
5. SPEND: crimson wave (part of the cape) or FULL RED (all of it).

## Controls
WASD move / mouse aim / LMB swing (the cut follows your mouse flick) / hold LMB charged cleave
RMB throw the sword; RMB again = yank yourself to it; LMB while out = recall it
SPACE jump, double jump / SHIFT dash (i-frames) / C slide, in air = slam
E crimson wave / Q or F FULL RED / swinging into an attack or projectile at the right moment = CLANG (parry)

## Mess ranks (style meter)
SPOTLESS, STAINED, MESSY, FILTHY, DRENCHED, DYED

## Bestiary (the Pale)
Husk (fodder) / Chorister (flying, deflectable orbs) / Doorman (carries a door, hit it from behind, slam, or charged)
Louse (leaper) / Wineskin (walking blood barrel, chain reaction) / Leech (drinks YOUR blood off the floor and swells: pop it)
Paladin (duelist elite) / Bolter (act 2: aims with a red thread, CLANG the bolt back) / Bannerman (act 3: everyone near the banner stops flinching). Bosses: GORGE the Pale Glutton, THOUSAND-THROAT, WHITE DEATH.

## Structure: 15+ min, clear start and end
3 acts x (3 arenas + boss) = 12 stages, pick 1 of 3 Dyes (upgrades) after each. Ending + stats + grade.
Endless mode after that. Difficulties: Squire / Warrior / Butcher.

## Look
Ink-and-paper. Everything is bone, ash and black ink hatching. Red is the only color, and the player puts it there.

## Hard constraints
- Original character only: no Asmongold name, likeness, voice or marks. Helmeted knight.
- One ZIP, index.html works by double click (file://) and on itch.io. No network, no login.
- Only CC0 / own / AI-generated assets, all logged in docs/CREDITS.md. All AI use logged in docs/AI_DISCLOSURE.md.
- Trailer <= 60 s with >= 30 s unedited gameplay. No URLs or QR codes in trailer or cover.
- Suitable for livestreaming: violence is stylized, no nudity, no slurs, no licensed music.

## After the first outside playtest (docs/PLAYTEST.md)
- Parry needs 0.34 s of calm before the swing. Mashing never blocks; a clean CLANG resets the timer.
- Red glint: CLANG it. Black glint: dodge. Off-screen attackers get a mark on the edge of the screen.
- Whatever stands between camera and knight is cut open by the shader. Blood dries and darkens.
- Regicide: three castles, three kings, a slingshot between them (src/flight.js, src/places.js). No words.
- Every upgrade must be visible. No plain percentages.
