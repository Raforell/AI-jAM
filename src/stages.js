// 3 acts x (3 arenas + boss). waves: list of {kind: count}; the next one drops when few are left.
const ring = (n, r, o = {}) => Array.from({ length: n }, (_, i) => { const a = (i + (o.off || 0)) / n * 6.2832; return { x: Math.sin(a) * r, z: Math.cos(a) * r, h: o.h || 8.5, r: o.r || .62 }; });
const grid = (xs, zs, o = {}) => xs.flatMap(x => zs.map(z => ({ x, z, h: o.h || 8.5, r: o.r || .62 })));
export const ACTS = [{ name: 'THE WHITE CASTLE', music: 'act1' }, { name: 'THE BLACK CASTLE', music: 'act2' }, { name: 'THE LAST CASTLE', music: 'act3' }];
export const STAGES = [
  { act: 0, name: 'FIRST BLOOD', theme: 'cathedral', lay: { style: 'courtyard', pillar: 'statue', r: 21, cols: ring(8, 14, { h: 5.6, r: .8 }) }, open: { husk: 7 }, waves: [{ husk: 8 }, { husk: 16, louse: 2 }, { husk: 10, wineskin: 1 }, { husk: 12, wineskin: 2 }, { husk: 10, louse: 4 }, { husk: 14, wineskin: 3, louse: 3 }] },
  { act: 0, name: 'THE LONG NAVE', theme: 'cathedral', lay: { style: 'nave', shape: 'rect', hx: 14, hz: 28, cols: grid([-8, 8], [-20, -10, 0, 10, 20]) }, open: { husk: 5, louse: 2 }, waves: [{ husk: 9, louse: 4 }, { husk: 16, louse: 3 }, { husk: 10, wineskin: 2, louse: 4 }, { louse: 10, husk: 5 }, { husk: 13, wineskin: 4 }, { chorister: 2, husk: 10, louse: 4 }, { husk: 14, louse: 7, wineskin: 3 }] },
  { act: 0, name: 'LAST PRAYERS', theme: 'cathedral', lay: { style: 'chapel', r: 24, cols: ring(6, 16, { off: .5 }), boxes: [{ x: 0, z: 0, w: 8, d: 8, h: 1.6 }, { x: 0, z: 0, w: 4, d: 4, h: 3 }] }, open: { husk: 5, chorister: 2 }, waves: [{ husk: 10, chorister: 2 }, { husk: 15, louse: 4 }, { louse: 7, chorister: 3, wineskin: 2 }, { husk: 13, chorister: 3 }, { doorman: 1, husk: 9, chorister: 2 }, { chorister: 6, louse: 6 }, { doorman: 1, husk: 14, chorister: 3, wineskin: 3 }] },
  { act: 0, boss: 'gorge', name: 'GORGE', sub: 'THE PALE GLUTTON', theme: 'cathedral', lay: { style: 'throne', r: 25, cols: ring(10, 19) } },
  { act: 1, name: 'THE GRINDING FLOOR', theme: 'foundry', lay: { style: 'furnace', pillar: 'iron', shape: 'rect', hx: 22, hz: 18, cols: grid([-12, 0, 12], [-9, 9], { r: .8 }), boxes: [{ x: -12, z: 0, w: 5, d: 5, h: 2.2 }, { x: 12, z: 0, w: 5, d: 5, h: 2.2 }] }, open: { husk: 6, doorman: 1 }, waves: [{ husk: 10, doorman: 1 }, { husk: 12, bolter: 3, doorman: 1 }, { doorman: 2, louse: 8, husk: 5 }, { husk: 12, doorman: 1, chorister: 3 }, { wineskin: 6, husk: 9 }, { doorman: 2, bolter: 3, louse: 6 }, { doorman: 3, wineskin: 3, husk: 10, chorister: 2 }] },
  { act: 1, name: 'LEECH PIT', theme: 'foundry', lay: { style: 'ribs', pillar: 'tusk', r: 23, cols: ring(5, 13, { r: .9 }) }, open: { husk: 7, leech: 2 }, waves: [{ husk: 11, leech: 2, wineskin: 1 }, { husk: 14, wineskin: 3, bolter: 3 }, { wineskin: 5, leech: 3, husk: 6 }, { louse: 10, leech: 2, chorister: 2 }, { husk: 13, leech: 3, doorman: 1 }, { leech: 5, wineskin: 4, husk: 5 }, { husk: 14, leech: 3, doorman: 2, chorister: 3 }] },
  { act: 1, name: 'NO WAY BACK', theme: 'foundry', lay: { style: 'bridge', pillar: 'iron', shape: 'rect', hx: 12, hz: 31, cols: grid([-7, 7], [-22, -8, 8, 22], { r: .7, h: 6 }), boxes: [{ x: 0, z: -15, w: 6, d: 4, h: 2 }, { x: 0, z: 15, w: 6, d: 4, h: 2 }] }, open: { paladin: 1, husk: 4 }, waves: [{ paladin: 1, husk: 9, chorister: 2 }, { husk: 12, paladin: 1, bolter: 4 }, { paladin: 2, louse: 8 }, { doorman: 2, chorister: 3, husk: 10 }, { paladin: 2, husk: 9, wineskin: 3 }, { paladin: 3, leech: 2, husk: 6 }, { paladin: 3, doorman: 2, husk: 10 }] },
  { act: 1, boss: 'throat', name: 'THOUSAND-THROAT', sub: 'IT NEVER STOPPED SCREAMING', theme: 'foundry', lay: { style: 'bell', pillar: 'iron', r: 25, cols: ring(6, 15, { r: .9, h: 10 }) } },
  { act: 2, name: 'IN HIS PALM', theme: 'heaven', lay: { style: 'palm', pillar: 'obelisk', r: 25, cols: ring(12, 18) }, open: { husk: 12 }, waves: [{ husk: 16, wineskin: 2 }, { banner: 1, husk: 18 }, { louse: 11, chorister: 4 }, { paladin: 2, husk: 12, leech: 2 }, { wineskin: 7, husk: 11 }, { banner: 1, doorman: 2, bolter: 3, husk: 9 }, { paladin: 3, husk: 14, louse: 5 }] },
  { act: 2, name: 'STAIRWAY TO MEAT', theme: 'heaven', lay: { style: 'ziggurat', pillar: 'obelisk', shape: 'rect', hx: 20, hz: 26, cols: grid([-13, 13], [-18, -6, 6, 18]), boxes: [{ x: 0, z: 0, w: 12, d: 12, h: 1.4 }, { x: 0, z: 0, w: 8, d: 8, h: 2.7 }, { x: 0, z: 0, w: 4, d: 4, h: 4 }] }, open: { doorman: 2, husk: 6 }, waves: [{ doorman: 2, chorister: 4, husk: 9 }, { banner: 2, husk: 15 }, { paladin: 2, louse: 9, leech: 2 }, { husk: 16, chorister: 4 }, { doorman: 3, wineskin: 5, husk: 9 }, { banner: 1, paladin: 3, bolter: 3 }, { paladin: 3, chorister: 5, husk: 11, wineskin: 3 }] },
  { act: 2, name: 'EVERYTHING AT ONCE', theme: 'heaven', lay: { style: 'ruin', r: 26, cols: ring(8, 17, { off: .5, r: .8 }) }, open: { husk: 12, paladin: 1 }, waves: [{ husk: 16, doorman: 2, louse: 6 }, { banner: 2, husk: 18, bolter: 3 }, { paladin: 3, wineskin: 5, chorister: 4 }, { leech: 4, husk: 17, doorman: 1 }, { louse: 14, chorister: 5 }, { banner: 2, paladin: 3, doorman: 2, husk: 9 }, { paladin: 4, doorman: 3, chorister: 4, louse: 7, wineskin: 4 }] },
  { act: 2, boss: 'white', name: 'WHITE DEATH', sub: 'IT HAS NEVER BLED', theme: 'heaven', lay: { style: 'blacksun', pillar: 'statue', r: 26, cols: ring(10, 20, { h: 5.6, r: .8 }) } },
];
export const DIFFS = { squire: { name: 'SQUIRE', sub: 'New to swords', hp: .8, dmg: .55, tokens: 3 }, warrior: { name: 'WARRIOR', sub: 'The intended mess', hp: 1, dmg: 1, tokens: 5 }, butcher: { name: 'BUTCHER', sub: 'Everything wants you dead at once', hp: 1.3, dmg: 1.6, tokens: 9 } };
export const DYES = [
  { id: 'long', n: 'LONGER SWORD', d: 'It can always be longer. +18% reach.', f: s => s.reach += .18, max: 3 },
  { id: 'heavy', n: 'HEAVIER SWORD', d: 'Cuts hit 30% harder.', f: s => s.dmg += .3, max: 3 },
  { id: 'cape', n: 'THIRSTY CAPE', d: 'The cape soaks 45% faster.', f: s => s.soakMul += .45, max: 2 },
  { id: 'veins', n: 'OPEN VEINS', d: 'Everything bleeds 60% more.', f: s => s.bleed += .6, max: 2 },
  { id: 'dash', n: 'THIRD LUNG', d: 'One more dash.', f: s => s.dashes++, max: 2 },
  { id: 'tide', n: 'RED TIDE', d: 'Crimson Wave throws two more blades.', f: s => s.waves += 2, max: 2 },
  { id: 'cheap', n: 'WRUNG OUT', d: 'Crimson Wave costs a third less cape.', f: s => s.waveCost *= .67, max: 2 },
  { id: 'boom', n: 'IT COMES BACK', d: 'The thrown sword returns on its own, slicing again.', f: s => s.throwBounce = 1, max: 1 },
  { id: 'slam', n: 'METEOR', d: 'Slams are 40% bigger and meaner.', f: s => s.slamMul += .4, max: 2 },
  { id: 'charge', n: 'WINDMILL', d: 'Charged cleave is ready 70% sooner.', f: s => s.chargeMul += .7, max: 1 },
  { id: 'clang', n: 'CLANG', d: 'Wider parry window. Parries blast everyone near you.', f: s => { s.parryWin += .07; s.thorns++; }, max: 2 },
  { id: 'red', n: 'DEEPER RED', d: 'FULL RED lasts 4 seconds longer.', f: s => s.redTime += 4, max: 2 },
  { id: 'heal', n: 'DRINK DEEP', d: 'Blood heals 60% more.', f: s => s.healMul += .6, max: 2 },
  { id: 'hp', n: 'MORE KNIGHT', d: '+40 max health, filled right now.', f: (s, p) => { s.maxHp += 40; p.hp = s.maxHp; }, max: 2 },
  { id: 'air', n: 'SKY BUTCHER', d: 'Airborne cuts hit 70% harder.', f: s => s.airDmg += .7, max: 2 },
  { id: 'chain', n: 'CORPSE POWDER', d: 'Cutting a corpse again makes it explode.', f: s => s.explode++, max: 2 },
  { id: 'save', n: 'NOT DRY YET', d: 'The next killing blow triggers FULL RED instead.', f: s => s.lifesaver++, max: 1 },
  { id: 'mag', n: 'MEAT MAGNET', d: 'Your swings lunge at targets much farther away.', f: s => s.magnet += .6, max: 1 },
];
