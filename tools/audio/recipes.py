"""One function per sound name. r = seeded rng, i = variant index. See build_sfx.py for the driver."""
from dsp import *
R = {}
def sfx(name, n=1, lvl=-16, kbps=112, loop=0, stereo=False, hit=True):
    """lvl: target loudness (K-weighted, loudest 80 ms) the runtime gain is solved for."""
    def d(fn): R[name] = dict(fn=fn, n=n, lvl=lvl, kbps=kbps, loop=loop, stereo=stereo, hit=hit); return fn
    return d
pick = lambda a, i: a[i % len(a)]
SW, WB, DB, TW, RP, MW, BF, S1, S2 = ('20-sword-sound-effects-attacks-and-clashes', 'fleshy-bone-breaksnap-sfx', 'deep-bone-crackbreak-sfx',
    '40-wet-towel-clubpoundhitattack-sounds', '80-cc0-rpg-sfx', '100-cc0-metal-and-wood-sfx', '75-cc0-breaking-falling-hit-sfx', '100-cc0-sfx', '100-cc0-sfx-2')
C1, C2, WS, MUD, HIT, SP, SQ, EX, FM, MM = ('80-cc0-creature-sfx', '80-cc0-creture-sfx-2', '40-cc0-water-splash-slime-sfx', '25-cc0-mud-sfx', '37-hitspunches',
    '8-wet-squish-slurp-impacts', 'squish-sounds-effects', '2-wooden-squish-splatter-sequences', 'fresh-meat', '27-metal-audio-samples-sfx')
MED = 'medieval-sound-effects-weapon-impacts'
blade = lambda k, rate=1.0, **a: H(MED, ('Norse_Sword_Katana', 'Sabre_Norse_Sword', 'Sabre_Katana_Blade', 'Axe_Norse_Sword_Blade')[k % 4], k // 4, rate, **a)   # real steel on steel
mace = lambda k, rate=1.0, **a: H(MED, ('Mace_Norse', 'Mace_Axe', 'Axe_Katana_Blade')[k % 3], k // 3, rate, **a)
hitn = lambda k: S(HIT, f'hit{k:02d}.')
splat = lambda k, **a: S(SP, f'impactsplat{k:02d}', **a)
wetb = lambda k, **a: S(WB, f'Wet_Break_{k}.', **a)
deepb = lambda k, **a: S(DB, f'Deep_Break_{k}.', **a)
towel = lambda k, **a: S(TW, f'body-{k:02d}', **a)
slime = lambda k, **a: S(WS, f'slime_{k:02d}', **a)
mud = lambda k, **a: S(MUD, f'mud_{k:02d}', **a)
EXS = lambda: [s for f in ('crack11', 'crack12') for s in segs(EX, f)]
WET = lambda: [splat(k) for k in (1, 2, 5, 6, 8)] + [slime(k) for k in (1, 2, 5, 8, 14)] + [S(SQ, f'squish_0{k}') for k in (1, 3, 6)] + [mud(k) for k in (2, 16, 20)]
FLESHHI = (8, 15, 17, 28, 30, 23)          # wet-towel slaps with real top end
def shing(r, k, rate=0.72, hp=2600, t60=0.3, dur=0.5):
    """Recorded blade drawn/struck, slowed so it reads as a bigger sword."""
    return decay(S(SW, f'sword.{k}.', rate, hp=hp, dur=dur), t60)
def body(r, f0=190, f1=48, dur=0.2, drop=0.022, drive=2.4): return sub(f0 * r.uniform(.94, 1.07), f1 * r.uniform(.94, 1.07), dur, drop, drive)

# ---------------------------------------------------------------- the sword in the air
@sfx('swing_light', 5, -15, 128, hit=False)
def f(r, i):
    d = r.uniform(.30, .35); p = r.uniform(.055, .07)
    hi = whoosh(r, d, p, 5200 * r.uniform(.9, 1.12), 1.6, 2.2, .75, 2.6, 1.5); mid = whoosh(r, d, p * 1.1, 1500 * r.uniform(.9, 1.1), 1.8, 1.8, .6, 2.6)
    lo = whoosh(r, d + .05, p * 1.25, 330 * r.uniform(.9, 1.1), 1.6, 1.6, .5, 2.2)
    edge = whoosh(r, d, p, 2300 * r.uniform(.85, 1.2), 2.2, 2.4, .10, 2.2, 1.4)                     # aeolian tone of the edge
    flut = comb(hi, r.uniform(210, 260), .8, .9); sing = fade_in(shing(r, pick([1, 10, 7, 4, 3], i), .62, 3200, .22), .03)
    return master(mix([(hi, -3, 0), (mid, -2, 0), (lo, -1, 0), (edge, -9, 0), (flut, -11, .004), (sing, -15, p * .55), (click(r, .8, 5000), -17, 0)]), 1.9, th=-48, amt=.2, tail=.1)
@sfx('swing_heavy', 4, -12, 128, hit=False)
def f(r, i):
    d = r.uniform(.52, .6); p = r.uniform(.105, .125)
    hi = whoosh(r, d, p, 4200 * r.uniform(.9, 1.1), 2.2, 2.4, .8, 3, 1.6); mid = whoosh(r, d, p, 1050 * r.uniform(.9, 1.1), 1.9, 1.9, .65, 2.8)
    lo = whoosh(r, d + .1, p * 1.15, 190 * r.uniform(.9, 1.1), 1.5, 1.5, .5, 2.4); edge = whoosh(r, d, p, 1500 * r.uniform(.85, 1.15), 2.4, 2.4, .09, 2.6, 1.4)
    flut = comb(mid, r.uniform(95, 120), .85, .9); w = np.arange(n_(.4)) / SR
    woom = np.sin(2 * np.pi * np.cumsum(62 + 48 * np.exp(-((w - p) / .07) ** 2)) / SR) * np.exp(-((w - p) / .085) ** 2)
    sing = fade_in(steel(r, 170, .8, .7, .7, lo=900), .09)
    return master(mix([(hi, -3, 0), (mid, -1, 0), (lo, 0, 0), (woom, -1, 0), (edge, -9, 0), (flut, -9, 0), (sing, -19, p * .3), (shing(r, pick([5, 9, 8, 6], i), .5, 1800, .4), -14, p * .7), (click(r, 1, 3000), -19, 0)]), 2.1, th=-48, amt=.2, tail=.15)
@sfx('charge_loop', 1, -25, 96, loop=2.0, hit=False)
def f(r, i):
    L = n_(2.0); t = np.arange(L) / SR; trem = .55 + .45 * np.sin(2 * np.pi * 11 * t) ** 2
    hum = sum(np.sin(2 * np.pi * f * t + r.uniform(0, 6)) / (k + 1) ** .6 for k, f in enumerate((55, 82.5, 110, 165, 220.5, 331, 440, 661.5)))
    air = circnoise(r, L, lambda f: band(f, 2600, .5) + .7 * band(f, 420, .5)); grind = circnoise(r, L, lambda f: band(f, 5200, .18) + band(f, 3100, .1)) * np.sin(2 * np.pi * 23 * t) ** 2
    return norm(np.tanh(1.6 * (norm(hum) * trem + .25 * air * trem + .16 * grind)), db(-1))
@sfx('charge_ready', 1, -13, 128)
def f(r, i):
    st = steel(r, 330, 1.0, .9, .9, lo=700); return master(mix([(click(r, 1.2, 4000), -2, 0), (st, -7, 0), (blade(4, .9, hp=900), -3, 0), (shing(r, 1, .9, 3000, .5), -5, 0), (S(S1, 'bell_02', .7, hp=1500), -9, .004), (body(r, 150, 60, .22), -4, 0), (zip_(r, .12, 2500, 9500), -9, 0)]), 1.5, tail=.25, maxd=.85)

# ---------------------------------------------------------------- the sword in the meat
def slice_core(r, i, big=1.0):
    """Edge contact (0-3 ms) -> steel zip -> slap + thump -> gristle. Returned in layers so each cut can rebalance."""
    return dict(tick=click(r, 1.3, 5200), zip=zip_(r, .075 * big, r.uniform(10500, 13000), r.uniform(1900, 2600), .8, .8), steel=mix([(shing(r, pick([2, 3, 6, 4, 8, 5], i), r.uniform(.78, .9), 3000, .16), 0, 0), (decay(blade(i + 1, r.uniform(.8, .95), hp=2200, dur=.4), .28), -3, 0)]),
        slap=towel(pick(FLESHHI, i), rate=r.uniform(.95, 1.1), hp=160, dur=.16), slab=HP(hitn(pick((12, 11, 18, 14, 16, 10), i)), 60)[:n_(.2)], thump=body(r, 215, 54, .15 * big, .014, 2),
        chop=decay(BP(noise(r, .09), 520, 2300), .065 * big))          # the axe-in-meat knock that small speakers reproduce
@sfx('slice_flesh', 6, -8.5, 128)
def f(r, i):
    c = slice_core(r, i); wet = WET(); ex = EXS()
    tear = decay(HP(wetb(pick((2, 5, 3, 8, 10, 7), i), rate=r.uniform(1.0, 1.15)), 350), .5)
    gush = decay(HP(splat(pick((1, 2, 6, 8, 2, 1), i), rate=r.uniform(.95, 1.15)), 500), .6)
    spray = grains(r, wet, .34, 26, (.012, .05), (.8, 1.7), 1.5, 900); ex_ = HP(ex[r.integers(len(ex))], 250)
    y = mix([(c['tick'], -1.5, 0), (c['chop'], -3, .0015), (c['zip'], -2.5, .0005), (c['steel'], -5, 0), (c['slap'], -3, .002), (c['slab'], -3, .003), (c['thump'], -1, .002),
             (tear, -3, .014), (ex_, -6, .024), (gush, -3.5, .045), (spray, -6, .055), (drips(r, .3, 9, (250, 900)), -20, .1), (crackle(r, .09, 14), -12, .012)])
    return master(shelf(y, 6500, 2.5), 2.3, tail=.16, maxd=r.uniform(.56, .68), amt=.5)
@sfx('slice_bone', 4, -8.5, 128)
def f(r, i):
    c = slice_core(r, i + 2); k = pick((1, 6, 7, 4), i)
    snap = S(MW, pick(('wood_cracking_03', 'wood_breaking_02', 'wood_cracking_01', 'wood_cracking_04'), i), r.uniform(.8, .95), hp=500)
    cuc = HP(S('crunch-sounds-cucumber', f'crunch_{pick((1, 2, 6, 1), i)}_0', r.uniform(.8, 1), skip=.05 * i, dur=.25), 700)
    y = mix([(c['tick'], -1, 0), (c['chop'], -3, .001), (c['zip'], -5, 0), (c['steel'], -4, 0), (snap, -2, .001), (wetb(k, rate=r.uniform(.9, 1.05)), -2, .006), (deepb(pick((2, 5, 7, 3), i)), -4, .004),
             (c['thump'], -1, .002), (c['slab'], -4, .002), (cuc, -8, .02), (crackle(r, .16, 34, (900, 6000)), -8, .008), (grains(r, WET(), .3, 14, hp=800), -14, .07)])
    return master(shelf(y, 6000, 2), 2.4, tail=.15, maxd=.62, amt=.5)
@sfx('slice_final', 4, -5.5, 128)
def f(r, i):
    c = slice_core(r, i, 1.5); ex = EXS(); wet = WET()
    st = decay(steel(r, 190 * r.uniform(.94, 1.06), 1.3, 1.0, .8, lo=400), 1.1)
    chunk = [ex[j] for j in r.permutation(len(ex))[:4]]
    y = mix([(c['tick'], 0, 0), (c['chop'], -1, .0015), (c['zip'], -2, 0), (shing(r, pick((2, 8, 3, 5), i), .62, 2200, .35), -5, 0), (decay(blade(i + 2, .66, hp=900), .9), -6, 0), (c['slap'], -2, .002), (towel(pick((4, 12, 36, 26), i), rate=.8), -4, .004),
             (S('thwack-sounds', pick(('01', '09', '01', '10'), i), .9), -6, 0), (sub(230, 40, .45, .035, 3), 1, .003), (hitn(pick((2, 21, 29, 35), i)), -2, .004),
             (wetb(pick((1, 6, 7, 2), i), rate=.85), -2, .018), (deepb(pick((1, 6, 2, 7), i), rate=.9), -4, .03), (crackle(r, .22, 46, (700, 6000)), -9, .015),
             (chunk[0], -5, .05), (chunk[1], -7, .11), (chunk[2], -9, .19), (chunk[3], -11, .28), (splat(pick((3, 2, 5, 1), i), rate=.85), -5, .06), (HP(splat(pick((1, 6, 8, 2), i)), 400), -7, .09),
             (grains(r, wet, .7, 60, (.015, .08), (.6, 1.6), 1.3, 500), -9, .08), (drips(r, .6, 14), -19, .2), (st, -17, .002)])
    return master(shelf(room(y, r, .5, -17), 6500, 2), 2.8, tail=.3, maxd=1.15, amt=.5)
@sfx('reslice', 4, -10.5, 128)
def f(r, i):
    c = slice_core(r, i + 3, .7)
    y = mix([(c['tick'], 0, 0), (c['chop'], -5, .001), (zip_(r, .05, 13500, 3200, .7, .8), -1, 0), (shing(r, pick((3, 4, 7, 2), i), 1.0, 3500, .12), -3, 0), (towel(pick((15, 23, 17, 28), i), rate=1.25, hp=300, dur=.1), -3, .001),
             (sub(260, 80, .09, .015, 2), -3, .001), (wetb(pick((10, 5, 8, 3), i), rate=1.35, hp=500, dur=.2), -7, .01), (HP(slime(pick((2, 7, 12, 11), i), rate=1.2), 700), -9, .03)])
    return master(shelf(y, 6500, 2.5), 2.1, tail=.08, maxd=.27, amt=.6)
@sfx('slice_stone', 3, -8.5, 128)
def f(r, i):
    c = slice_core(r, i); rk = S(BF, pick(('rock_breaking_01', 'rock_falling_03', 'rock_falling_01'), i), .8); sp = S(BF, pick(('rock_falling_09', 'rock_falling_06', 'rock_falling_05'), i), .9, hp=2000)
    y = mix([(c['tick'], 0, 0), (S(SW, f'clash.{pick((1, 4, 10), i)}.', .7, hp=1500), -2, 0), (zip_(r, .22, 7800, 3000, .35, .7), -5, .002), (decay(mace(i, .7, hp=600), .7), -4, 0), (sub(170, 46, .25, .03, 2.6), -1, .002),
             (hitn(pick((19, 25, 30), i)), -3, .003), (rk, -4, .012), (sp, -7, .02), (S('breaking-rock', 'rock', 1), -7, .015), (crackle(r, .35, 40, (1500, 8000), 1.8), -12, .04)])
    return master(shelf(room(y, r, .5, -18), 6000, 1.5), 2.3, tail=.2, maxd=.85)
@sfx('limb_off', 3, -7, 128)
def f(r, i):
    c = slice_core(r, i + 1, 1.2); ex = EXS(); d = r.uniform(.3, .36)
    rip = norm(specnoise(r, d, lambda t, f: band(f, 1400 + 1500 * t / d, .8))) * (np.abs(LP(noise(r, d), 70)) * 14 + .1)[:n_(d)]     # thick fibres letting go
    y = mix([(c['tick'], -1, 0), (c['chop'], -2, .001), (c['zip'], -4, 0), (c['steel'], -4, 0), (c['thump'], 1, .002), (c['slap'], -1, .002), (wetb(pick((7, 1, 6), i), rate=.72), -1, .01), (deepb(pick((3, 1, 8), i), rate=.75), -3, .02),
             (sat(rip, 2), -11, .05), (wetb(pick((4, 2, 9), i), rate=.8), -3, .17), (crackle(r, .4, 60, (500, 4500), 1), -8, .02), (S(MW, pick(('wood_breaking_01', 'wood_cracking_04', 'wood_breaking_01'), i), .6), -6, .2),
             (sub(130, 42, .3, .04, 3), -2, .2), (ex[r.integers(len(ex))], -5, .24), (splat(pick((2, 5, 1), i), rate=.8), -6, .27), (grains(r, WET(), .5, 36, hp=400), -10, .28)])
    return master(shelf(y, 6000, 2), 2.7, tail=.25, maxd=1.0)

# ---------------------------------------------------------------- blood
@sfx('splat_small', 6, -20)
def f(r, i):
    y = mix([(pick([slime(2), S(SQ, 'squish_02'), mud(10), slime(7), S(SQ, 'squish_06'), mud(22)], i), 0, 0), (towel(pick((14, 18, 20, 22, 31, 11), i), rate=1.4, dur=.08), -6, 0), (sub(260, 90, .06, .012), -7, 0), (click(r, 1, 2500), -14, 0), (grains(r, WET(), .14, 8, hp=900), -10, .02)])
    return master(y, 1.5, tail=.08, maxd=.3)
@sfx('splat_big', 4, -13)
def f(r, i):
    ex = EXS(); y = mix([(splat(pick((3, 2, 5, 1), i), rate=.88), 0, .004), (towel(pick((4, 26, 36, 12), i), rate=.85), -2, 0), (sub(170, 45, .22, .03, 2.5), -1, .002), (ex[r.integers(len(ex))], -5, .03), (S('fly-swatter-squish-sound', f'flyswatter{pick((2, 3, 4, 2), i)}', .9), -6, 0),
             (click(r, 1.5, 2500), -9, 0), (grains(r, WET(), .45, 32, hp=500), -8, .05), (drips(r, .4, 8), -18, .15)])
    return master(y, 2, tail=.2, maxd=.8)
@sfx('gib_land', 5, -19)
def f(r, i):
    y = mix([(towel(pick((4, 5, 6, 12, 25), i), rate=r.uniform(.8, 1)), 0, 0), (mud(pick((14, 5, 12, 2, 20), i)), -4, .003), (sub(140, 55, .12, .02), -2, 0), (HP(slime(pick((15, 13, 5, 6, 3), i)), 300), -7, .03), (click(r, 1, 1500), -13, 0), (deepb(pick((10, 9, 5, 10, 9), i), rate=1.3), -12, 0)])
    return master(y, 1.5, tail=.1, maxd=.42)
@sfx('blood_rain', 1, -20, hit=False)
def f(r, i):
    w = WET(); y = grains(r, w, 1.9, 150, (.01, .04), (.9, 2.2), 1.25, 500); k = mix([(y, 0, 0), (drips(r, 1.8, 70, (500, 2600), 1.2), -9, 0), (specnoise(r, 2.1, lambda t, f: band(f, 3800, .9) * np.exp(-t / .7)), -10, 0), (splat(6), -5, 0)])
    return master(k, 1.6, tail=.5, maxd=2.1, amt=.1)
@sfx('cape_soak_full', 1, -15, hit=False)
def f(r, i):
    suck = specnoise(r, .5, lambda t, f: band(f, 300 * 9 ** (t / .5), .5) * (t / .5) ** 1.5); w = np.abs(LP(noise(r, .5), 40)) * 25
    return master(mix([(suck * np.clip(w, .15, 1.5), -2, 0), (slime(13, rate=.7), -5, .1), (sub(60, 110, .5, .3, 2), -3, 0), (body(r, 200, 46, .35), 0, .47), (towel(36, rate=.8), -3, .47), (whoosh(r, .6, .1, 900, 1.5, 1.8, .9), -4, .46), (steel(r, 147, 1, .8, .5, lo=300), -13, .47), (splat(2, rate=.9), -7, .5)]), 1.8, tail=.3, maxd=1.25, amt=.2)
@sfx('wave_fire', 2, -8, 128)
def f(r, i):
    w = whoosh(r, .8, .05, 1100, 1, 1.6, 1.1, 3); ws = splat(pick((2, 5), i), rate=.75)
    return master(mix([(click(r, 2, 3000), -3, 0), (shing(r, pick((2, 8), i), .6, 2000, .3), -5, 0), (sub(240, 36, .6, .07, 3), 1, 0), (w, -1, 0), (zip_(r, .5, 7000, 500, 1, .6), -5, .005), (ws, -4, .02), (towel(pick((4, 26), i), rate=.7), -3, 0), (hitn(pick((21, 35), i)), -3, 0), (grains(r, WET(), .7, 60, hp=400, shape=1.1), -8, .06), (S(C2, 'roar_05', .7, lp=900), -13, .02)]), 2.6, tail=.35, maxd=1.1)

# ---------------------------------------------------------------- steel on steel
@sfx('clang_parry', 4, -6, 128)
def f(r, i):
    f1 = (232, 246, 219, 261)[i]; big = steel(r, f1, 2.0, 1.7, 1.0, .005, 16); hi = modal(r.uniform(2400, 9500, 14), r.uniform(.25, .9, 14), r.uniform(.3, 1, 14), 1.4, r)
    y = mix([(click(r, 1.2, 4500), 1, 0), (S(SW, f'clash.{pick((1, 4, 3, 10), i)}.', .8), -3, 0), (blade(i, pick((.72, .68, .75, .7), i)), 0, 0), (blade(i + 5, pick((.5, .55, .47, .52), i)), -2, .003), (S(MM, 'dull_metal_collision_14', .7), -6, 0), (S('machete-vs-spatula', f'spatula_{pick((8, 14, 10, 7), i)}.', .7), -6, .001),
             (big, -6, 0), (hi, -10, 0), (S('metal-impact-sounds', 'bing1', pick((.9, 1, .84, 1.1), i)), -11, 0), (sub(300, 62, .2, .02, 2.6), -2, .001), (hitn(pick((12, 11, 18, 15), i)), -6, 0), (S('4-metal-dingsrings', f'ding.{i + 1}.', .8), -10, 0)])
    return squash(master(shelf(room(y, r, .9, -20), 5000, 2), 2.0, tail=.6, maxd=1.6, amt=.5), -30, 2.6, .004, .16)
@sfx('deflect', 3, -11, 128)
def f(r, i):
    y = mix([(click(r, 1, 5000), 0, 0), (S(SW, f'clash.{pick((3, 7, 8), i)}.', .95), -4, 0), (blade(i + 8, .95, dur=.6), -1, 0), (steel(r, (380, 420, 350)[i], .7, .5, 1, lo=500), -9, 0), (sub(260, 90, .09, .015), -5, 0), (zip_(r, .16, 3000, 11000, .5), -8, .004), (S('machete-vs-spatula', f'spatula_{pick((12, 9, 13), i)}.', .9), -6, 0)])
    return squash(master(y, 1.7, tail=.2, maxd=.6), -26, 2.2, .004, .1)
@sfx('doorman_block', 3, -9.5, 128)
def f(r, i):
    y = mix([(click(r, 1.5, 3000), -3, 0), (S(MW, 'metal_slam_01', pick((.8, .72, .9), i)), -1, 0), (S(S1, pick(('slam_02', 'slam_07', 'slam_03'), i), .8), -2, 0), (S(MM, f'collision_{pick(('12', '10', '07'), i)}', .7), -4, 0), (S(SW, f'clash.{pick((6, 9, 4), i)}.', .6, hp=1200), -5, 0), (sub(150, 44, .3, .03, 3), 0, 0), (S(MW, 'wood_slam_04', .8), -4, .003), (S(MW, 'keys_01', .8), -15, .04), (mace(i + 3, .5), -4, 0)])
    return master(y, 2.2, tail=.3, maxd=.8)

# ---------------------------------------------------------------- sword throw / yank
@sfx('sword_throw', 1, -11, 128, hit=False)
def f(r, i):
    d = .6; base = whoosh(r, d, .06, 2200, 1.2, 1.2, .9, 2.6); t = np.arange(len(base)) / SR; fl = .35 + .65 * np.abs(np.sin(2 * np.pi * (7 * t + 5 * t * t))) ** 1.5
    lo = whoosh(r, d, .07, 320, 1.2, 1.4, .6, 2.4)[:len(t)]
    return master(mix([(click(r, 1, 2500), -10, 0), (towel(14, rate=1.2, dur=.06), -9, 0), (base * fl, 0, 0), (lo * fl, 0, 0), (shing(r, 1, .7, 2500, .6, .8), -7, .01), (sub(140, 60, .2, .05), -4, 0)]), 2, tail=.25, maxd=.6, amt=.2)
@sfx('sword_spin_loop', 1, -19, 112, loop=0.96, hit=False)
def f(r, i):
    L = n_(.96); t = np.arange(L) / SR; ph = 2 * np.pi * t * (6 / .96); g = (.5 + .5 * np.cos(ph)) ** 2.2; g2 = (.5 + .5 * np.cos(ph + 1.1)) ** 3
    hi = circnoise(r, L, lambda f: band(f, 4200, .7)); mid = circnoise(r, L, lambda f: band(f, 1100, .5)); lo = circnoise(r, L, lambda f: band(f, 260, .5)); tone = circnoise(r, L, lambda f: band(f, 2450, .035) + .7 * band(f, 1630, .03))
    return norm(np.tanh(1.5 * (.7 * hi * g ** 1.4 + .8 * mid * g + .9 * lo * g2 + .35 * tone * (.3 + .7 * g))), db(-1))
@sfx('sword_stick_flesh', 2, -9.5, 128)
def f(r, i):
    c = slice_core(r, i + 1); return master(mix([(c['tick'], -1, 0), (c['steel'], -4, 0), (c['zip'], -5, 0), (c['thump'], 0, .001), (towel(pick((36, 26), i), rate=.9), -2, .001), (wetb(pick((6, 2), i)), -3, .006), (slime(pick((9, 5), i), rate=.8), -6, .05), (steel(r, 230, .5, .35, .6, .03, lo=500), -11, .004), (deepb(1), -6, .003)]), 2.3, tail=.15, maxd=.55)
@sfx('sword_stick_stone', 2, -9, 128)
def f(r, i):
    tw = steel(r, (165, 180)[i], 1.2, .9, .8, .012); t = np.arange(len(tw)) / SR; tw = tw * (1 + .6 * np.sin(2 * np.pi * 17 * t) * np.exp(-t / .3))          # blade wobbling in the wall
    return squash(master(mix([(tw, -6, .003), (mace(i * 2, .72, hp=500), -2, 0), (S(BF, pick(('rock_breaking_01', 'rock_falling_01'), i)), -3, .002), (S(MW, pick(('hammer_04', 'hammer_02'), i), .8), -3, 0), (sub(180, 50, .2, .02, 2), -2, 0), (click(r, 1.2, 4000), -1, 0), (crackle(r, .25, 20, (2000, 8000)), -12, .03)]), 2, tail=.4, maxd=1.0), -28, 2.4, .004, .15)
@sfx('yank', 2, -11, 128, hit=False)
def f(r, i):
    ch = [S(RP, f'chain_0{k}', .75) for k in (1, 2, 3)]; d = .42; z = np.zeros(n_(d + .3)); t = 0
    while t < d: g = ch[r.integers(3)][:n_(.08)]; g = norm(fade_out(g, .05)) * (.5 + .5 * t / d); a = n_(t); z[a:a + len(g)] += g; t += .034 * (1 - .45 * t / d)
    return master(mix([(z, -3, 0), (S('chain-winch-sounds', pick(('Marker__5', 'Marker__6'), i), 1.4, dur=.4, hp=500), -6, 0), (whoosh(r, .5, .3, 1800, 1.5, 2, .9, 4), 0, 0), (whoosh(r, .5, .3, 330, 1.5, 1.6, .5, 3), 0, 0), (sub(70, 150, .35, .2, 2), -5, 0), (click(r, 1.2, 3500), -6, 0), (shing(r, pick((7, 1), i), .9, 3000, .3), -8, 0)]), 2, tail=.12, maxd=.55, amt=.2)
@sfx('recall_catch', 2, -11, 128)
def f(r, i):
    return master(mix([(towel(pick((23, 15), i), rate=1.1, dur=.1), -1, 0), (blade(i + 9, .8, hp=700, dur=.5), -3, .002), (steel(r, (260, 285)[i], .6, .45, .8, lo=400), -10, .002), (sub(180, 70, .12, .02), -2, 0), (S(RP, 'metal_01', .9), -6, .004), (click(r, 1, 4000), -3, 0)]), 1.8, tail=.2, maxd=.5)

# ---------------------------------------------------------------- movement
plate = lambda r, i: S(MW, pick(('tools_07', 'misc_13', 'metal_hit_05', 'tools_12', 'keys_01', 'misc_16'), i), r.uniform(.75, .95), hp=900)
@sfx('dash', 3, -14, 128, hit=False)
def f(r, i): return master(mix([(whoosh(r, .34, .035, 2600 * r.uniform(.9, 1.1), 1, 1.9, 1, 3.5), 0, 0), (whoosh(r, .38, .045, 300, 1, 1.6, .6, 2.6), 0, 0), (sub(150, 60, .14, .03), -3, 0), (S('swishes-sound-pack', f'swish-{pick((7, 9, 3), i)}.', .8), -4, 0), (plate(r, i), -14, 0)]), 2, tail=.1, maxd=.36, amt=.3)
@sfx('jump', 2, -20)
def f(r, i): return master(mix([(towel(pick((13, 29), i), rate=1.1, dur=.1), -4, 0), (whoosh(r, .26, .05, 1000, 1, 1.5, .9, 2.5), -2, 0), (plate(r, i), -8, .005), (sub(90, 170, .12, .06), -5, 0)]), 1.5, tail=.08, maxd=.3, amt=.3)
@sfx('doublejump', 2, -17)
def f(r, i): return master(mix([(whoosh(r, .34, .05, 2400, 1, 1.7, .9, 3), 0, 0), (whoosh(r, .34, .06, 480, 1, 1.5, .6, 2.6), 0, 0), (S('swishes-sound-pack', f'swish-{pick((9, 7), i)}.', .9), -3, 0), (towel(pick((24, 40), i), rate=1.2, dur=.12), -6, 0), (sub(110, 260, .14, .07), -6, 0)]), 1.7, tail=.1, maxd=.36, amt=.3)
@sfx('land', 3, -17)
def f(r, i): return master(mix([(hitn(pick((25, 26, 28), i)), 0, 0), (S('metal-footsteps-on-concrete', pick(('09', '11', '24'), i), .8), -3, 0), (plate(r, i + 1), -6, .004), (sub(130, 50, .15, .02), -1, 0), (S(RP, 'stones_04', .8), -14, .02), (click(r, 1, 2500), -12, 0)]), 1.7, tail=.1, maxd=.4)
@sfx('slam_dive', 1, -13, 128, hit=False)
def f(r, i):
    d = .75; w = specnoise(r, d, lambda t, f: (band(f, 3800 * .22 ** (t / d), .6) + .8 * band(f, 700 * .4 ** (t / d), .5)) * np.minimum(1, t / .06) * (.5 + .5 * t / d)); s = sub(300, 70, d, .25, 2, 9)
    return master(mix([(w, 0, 0), (s, -19, 0), (shing(r, 1, .8, 2500, .6, .8), -8, 0), (click(r, 1, 3000), -12, 0)]), 1.8, tail=.15, maxd=.75, amt=.1)
@sfx('slam_impact', 3, -5.5, 128)
def f(r, i):
    y = mix([(click(r, 2.5, 2200), -1, 0), (sub(210, 32, .8, .05, 3.2), 2, 0), (hitn(pick((21, 35, 33), i)), 0, 0), (S('thwack-sounds', pick(('08', '05', '08'), i), .8), -3, 0), (S(BF, pick(('breaking_01', 'rock_falling_01', 'falling_04'), i), .7), -3, .008), (S(BF, pick(('rock_falling_03', 'rock_breaking_01', 'rock_falling_01'), i), .8), -4, .03), (S('moving-boulder', 'boulder_drop', .9), -4, .01),
             (blade(0, .5, hp=500), -7, 0), (whoosh(r, .9, .04, 900, 1, 1.3, 1.2, 4), -6, 0), (crackle(r, .7, 50, (1200, 7000), 1.6), -13, .05), (S('100-cc0-sfx-2', 'thunder_01', 1.3, dur=.8), -7, .01)])
    return master(shelf(room(y, r, .8, -17), 6000, 2), 2.9, tail=.4, maxd=1.25)
@sfx('slide_loop', 1, -23, 96, loop=1.8, hit=False)
def f(r, i):
    L = n_(1.8); b = circnoise(r, L, lambda f: band(f, 1900, .8) + .5 * band(f, 5200, .5)); m = .6 + .4 * norm(circnoise(r, L, lambda f: (f < 14) * 1.0)); w = WET()
    g = circ(grains(r, w, 1.8, 120, (.02, .07), (.7, 1.5), 1.0, 300), L); dr = circ(drips(r, 1.8, 50, (300, 1400), 1), L); met = circnoise(r, L, lambda f: band(f, 3350, .05) + .8 * band(f, 4720, .04) + .6 * band(f, 6900, .04)) * m ** 3; lo = circnoise(r, L, lambda f: band(f, 170, .5))
    return norm(np.tanh(1.6 * (.55 * b * m + .9 * g + .22 * dr + .2 * met + .5 * lo * m)), db(-1))
@sfx('slide_start', 2, -16)
def f(r, i): return master(mix([(towel(pick((36, 17), i)), -1, 0), (HP(splat(pick((6, 1), i)), 300), -2, .01), (whoosh(r, .45, .04, 2000, 1, 1.5, .9, 2.5), -3, 0), (sub(130, 55, .14, .02), -3, 0), (plate(r, i), -10, 0), (shing(r, pick((7, 10), i), .8, 3000, .3), -13, .01)]), 1.7, tail=.15, maxd=.5)
@sfx('footstep', 6, -25, 96)
def f(r, i): return master(mix([(S('metal-footsteps-on-concrete', f'{pick((9, 10, 11, 24, 12, 23), i):02d}', r.uniform(.72, .85)), 0, 0), (plate(r, i), -9, .006), (sub(120, 62, .07, .012), -3, 0), (S(BF, pick(('rock_falling_06', 'rock_hit_01', 'rock_falling_04'), i), .8), -14, 0), (S(S2, pick(('switch_01', 'hit_03', 'switch_02'), i), .8), -12, .03)]), 1.4, tail=.05, maxd=.2)
@sfx('footstep_wet', 6, -23, 96)
def f(r, i): return master(mix([(S('metal-footsteps-on-concrete', f'{pick((9, 10, 11, 24, 12, 23), i):02d}', r.uniform(.72, .85)), -3, 0), (S(SQ, f'squish_0{pick((1, 2, 3, 5, 6, 4), i)}', r.uniform(.8, .95)), -1, .004), (mud(pick((10, 15, 8, 13, 23, 6), i)), -4, 0), (sub(120, 60, .07, .012), -4, 0), (plate(r, i), -14, .006)]), 1.4, tail=.07, maxd=.27)

# ---------------------------------------------------------------- FULL RED
ROOT = 73.42                          # low D: the key the three act tracks sit in
@sfx('fullred_start', 1, -4.5, 128)
def f(r, i):
    t = np.arange(n_(1.9)) / SR; g = guitar(r, [ROOT / 2, ROOT, ROOT * 1.5, ROOT * 2], 2.0, 14, 0, 4); ro = S(C2, 'roar_05', .5); ro = norm(np.tanh(3 * mix([(ro, 0, 0), (S(C1, 'monster_06', .45), -3, 0), (S(C2, 'roar_06', .42), -3, .02)])))
    y = mix([(click(r, 3, 2500), 0, 0), (sub(260, 30, 1.4, .09, 3.5), 2, 0), (hitn(35), 0, 0), (blade(1, .48), -3, 0), (steel(r, 73.4, 1.8, 1.8, .8, lo=200), -8, 0), (g, -3, .004), (ro, -3, .03), (splat(2, rate=.6), -5, .02), (whoosh(r, 1.2, .08, 1400, 1, 1.2, 1.2, 4), -5, 0), (grains(r, WET(), 1.2, 90, (.02, .09), (.5, 1.3), 1.2, 300), -10, .1), (S('thwack-sounds', '01', .7), -5, 0)])
    return master(shelf(room(y, r, 1.0, -15), 6000, 2), 3.2, tail=.7, maxd=2.1)
@sfx('fullred_end', 1, -14, hit=False)
def f(r, i):
    d = .9; w = specnoise(r, d, lambda t, f: band(f, 3000 * .1 ** (t / d), .8) * np.exp(-t / .4)); return master(mix([(w, -2, 0), (sub(140, 34, .8, .3, 2), 0, 0), (splat(5, rate=.7), -4, .05), (S(C1, 'breath', .6), -5, .1), (drips(r, .7, 14), -14, .2), (S(S1, 'gong_02', .5), -7, 0)]), 1.6, tail=.4, maxd=1.1, amt=.1)

# ---------------------------------------------------------------- the knight
@sfx('hurt', 3, -10, 128)
def f(r, i):
    gr = S(C1, pick(('hurt_05', 'hurt_04', 'troll_03'), i), pick((.8, .95, .75), i)); gr = comb(gr, 240, .6, .5)                         # grunt inside a helmet
    return master(mix([(S(MM, f'collision_{pick((10, 11, 12), i)}', .85), -3, 0), (mace(i + 1, .7, hp=500, dur=.4), -5, 0), (hitn(pick((23, 31, 9), i)), 0, 0), (sub(180, 46, .22, .03, 2.6), 0, 0), (towel(pick((26, 12, 4), i)), -3, 0), (gr, -4, .03), (click(r, 1.5, 3000), -4, 0)]), 2.2, tail=.15, maxd=.55)
@sfx('death', 1, -9, 128)
def f(r, i):
    gr = comb(mix([(S(C2, 'human_06', .68), 0, 0), (S(C1, 'troll_02', .7), -4, .02)]), 200, .6, .5)
    return master(room(mix([(hitn(35), 0, 0), (sub(190, 30, 1.0, .07, 3), 1, 0), (mace(0, .5), -3, 0), (gr, -3, .06), (wetb(1, rate=.7), -4, .02), (S(MM, 'rapid_clangs', .7), -8, .55), (S(MW, 'metal_falling_01', .8), -6, .6), (sub(110, 40, .3, .03, 2.5), -3, .6), (S(S1, 'bell_01', .28), -12, .1), (guitar(r, [ROOT / 2, ROOT * .7071], 1.8, 12, 0, 3), -12, 0)]), r, 1.2, -14), 2.3, tail=.8, maxd=2.2)
@sfx('heal_tick', 2, -24, 96)
def f(r, i): return master(mix([(bubble(r, (340, 410)[i], .05), 0, 0), (HP(slime(pick((12, 7), i), rate=1.3), 800), -6, 0), (modal([(660, 740)[i] * k for k in (1, 2.01, 3.02)], (.25, .15, .1), (1, .4, .2), .3, r), -9, .004), (sub(170, 110, .07, .02), -5, 0)]), 1.2, tail=.1, maxd=.25)
@sfx('lowhp_loop', 1, -18, 96, loop=0.86, hit=False)
def f(r, i):
    L = n_(.86); hb = S('heartbeat-single-sound', 'heartbeat'); a = mix([(sub(95, 42, .2, .03, 2.5), 0, 0), (hb, -4, 0)], .3); y = np.zeros(n_(1.3)); y[:len(a)] += a; b = a * .7; o = n_(.27); y[o:o + len(b)] += b
    return norm(sat(circ(y, L), 1.6) + .02 * circnoise(r, L, lambda f: band(f, 130, .6)), db(-1))

# ---------------------------------------------------------------- the Pale. Voices: dead air through a bone flute
def pale(r, x, f=170, breath=.3, sub_=0):
    """Hollow a recorded CC0 creature voice: comb resonance, ring-mod ghost, whispered double."""
    x = norm(x); e = env(x, .004, .04); w = comb(BP(noise(r, len(x) / SR)[:len(x)], 700, 5000), f * 2, .85, .9); w = norm(w) * pad(e, len(w))
    y = comb(x, f, .78, .75); y = norm(y) + .28 * norm(ring(x, 73)) + breath * w
    if sub_: y = y + sub_ * norm(pad(pitch(x, .5), len(x)))
    return norm(HP(y, 90))
@sfx('husk_attack', 3, -15)
def f(r, i):
    x = S(C2, pick(('monster_10', 'monster_11', 'monster_18'), i), pick((.85, .8, .8), i)); return master(mix([(pale(r, x, (160, 185, 150)[i], .35, .4), 0, 0), (whoosh(r, .35, .1, 1400, 1.5, 1.6, .8), -7, .04)]), 2, tail=.1, maxd=.6, amt=.2)
@sfx('husk_hurt', 3, -15)
def f(r, i): return master(mix([(pale(r, S(C1, pick(('hurt_01', 'hurt_02', 'monster_05'), i), pick((.8, .72, .85), i)), (190, 170, 210)[i], .4, .3), 0, 0), (click(r, 1.2, 2500), -12, 0)]), 1.9, tail=.1, maxd=.42, amt=.3)
@sfx('husk_die', 3, -13)
def f(r, i):
    x = S(C2, pick(('die_02', 'human_04', 'die_04'), i), pick((.68, .62, .72), i)); gur = drips(r, .5, 30, (200, 800), 1)
    return master(mix([(pale(r, x, (140, 155, 130)[i], .45, .5), 0, 0), (gur, -10, .12), (slime(pick((9, 5, 3), i), rate=.7), -8, .2)]), 2, tail=.25, maxd=.95, amt=.2)
@sfx('chorister_charge', 2, -14, 112, hit=False)
def f(r, i):
    d = 1.15; b = (220, 207.65)[i]; c = choir(r, d, [b, b * 2 ** (1 / 12), b * 2 ** (6 / 12), b * 2 ** (11 / 12) * 2], 'oo', 'ah', 3, .15); u = np.arange(len(c)) / len(c)
    return master(mix([(c * u ** 1.4, 0, 0), (specnoise(r, d, lambda t, f: band(f, 900 * 6 ** (t / d), .25) * (t / d) ** 2), -9, 0), (ring(c, 1310) * u ** 2, -14, 0)]), 1.8, tail=.05, maxd=1.15, amt=0, sharp=False)
@sfx('chorister_shoot', 2, -12)
def f(r, i):
    c = choir(r, .5, [(440, 415.3)[i] * k for k in (1, 1.0595, 1.4142)], 'ah', 'oh', 2, .1); c = decay(c, .5)
    return master(mix([(click(r, 1.5, 3000), -3, 0), (c, -1, 0), (zip_(r, .25, 6500, 900, .6), -3, 0), (sub(320, 70, .2, .04, 2), -2, 0), (S(S1, 'bell_01', .8, dur=.4), -8, 0)]), 1.9, tail=.2, maxd=.55)
@sfx('orb_hit', 2, -12)
def f(r, i): return master(mix([(click(r, 2, 2500), -2, 0), (S(BF, pick(('glass_breaking_04', 'glass_breaking_06'), i), .8), -4, 0), (sub(240, 50, .25, .03, 2.5), 0, 0), (S(S1, pick(('bell_01', 'bell_03'), i), .6, dur=.5), -6, 0), (hitn(pick((27, 37), i)), -4, 0), (decay(choir(r, .4, [330, 349.6, 466], 'ah'), .3), -8, 0)]), 1.9, tail=.2, maxd=.55)
@sfx('doorman_step', 2, -17)
def f(r, i): return master(mix([(hitn(pick((7, 36), i)), 0, 0), (sub(110, 38, .25, .03, 2.5), 0, 0), (S('stone-door', 'stone', 1, dur=.3), -6, .01), (S(MW, 'wood_close_01', .6), -5, .01), (plate(r, i), -12, .02)]), 1.8, tail=.15, maxd=.5)
@sfx('louse_chitter', 3, -19)
def f(r, i):
    y = np.zeros(n_(.55)); t = 0
    while t < .42:
        s = S(*((C1, 'bug_03'), (C1, 'bug_01'), (C2, 'bug_07'), (C2, 'bug_12'))[r.integers(4)], r.uniform(.9, 1.3), dur=.05)
        a = n_(t); y[a:a + len(s)] += s[:len(y) - a] * r.uniform(.4, 1); t += r.uniform(.022, .05)
    return master(mix([(y, 0, 0), (crackle(r, .45, 60, (2000, 8000), 1, .0015), -4, 0), (comb(y, 900, .8, 1), -6, 0)]), 1.7, tail=.08, maxd=.5)
@sfx('louse_leap', 2, -14)
def f(r, i): return master(mix([(S('insect-or-alien-scream-short', 'insect', pick((.95, .82), i)), 0, 0), (S(C2, pick(('monster_14', 'alien_12'), i), .9), -4, 0), (whoosh(r, .35, .08, 2200, 1.2, 1.6, .8), -5, 0), (click(r, 1, 3000), -8, 0)]), 1.8, tail=.12, maxd=.5, amt=.3)
@sfx('wineskin_gurgle', 3, -18, hit=False)
def f(r, i):
    x = S(C1, pick(('burble_01', 'burble_02', 'cough_03'), i), pick((.55, .6, .5), i)); return master(mix([(comb(x, 95, .6, .5), 0, 0), (drips(r, .9, 40, (120, 520), 1), -5, 0), (S('slimy-monster-or-murder-sounds9', pick(('sound_7', 'sound_3', 'sound_8'), i), .8), -6, .1)]), 2, tail=.2, maxd=1.0, amt=.1)
@sfx('wineskin_burst', 3, -5, 128)
def f(r, i):
    ex = EXS(); o = r.permutation(len(ex)); sl = S('slimy-monster-or-murder-sounds9', pick(('sound_7', 'sound_8', 'sound_3'), i), .7)
    y = mix([(click(r, 2.5, 2000), -1, 0), (S('fly-swatter-squish-sound', 'flyswatter.wav', .7), -3, 0), (sub(240, 34, .7, .06, 3.2), 2, 0), (hitn(pick((21, 24, 22), i)), -1, 0), (splat(pick((3, 2, 5), i), rate=.62), -1, .005), (splat(pick((2, 1, 6), i), rate=.8), -3, .02), (sl, -4, .01), (wetb(pick((1, 7, 6), i), rate=.7), -4, .015),
             *[(ex[o[k]], -5 - k * 1.3, .05 + .085 * k) for k in range(7)], (S(WS, pick(('splash_01', 'splash_07', 'splash_05'), i), .75), -5, .06), (grains(r, WET(), 1.1, 130, (.02, .09), (.5, 1.5), 1.2, 250), -6, .08), (drips(r, 1.1, 40, (180, 900)), -14, .2), (whoosh(r, .8, .03, 800, 1, 1.4, 1.2, 4), -7, 0)])
    return master(shelf(room(y, r, .6, -17), 6000, 2), 3, tail=.45, maxd=1.55)
@sfx('scrubber_scrub_loop', 1, -17, 112, loop=2.4, hit=False)
def f(r, i):
    """The Leech: three long sucks and a swallow, glued together with slobber."""
    L = n_(2.4); y = np.zeros(L * 2)
    for k, (t, d) in enumerate(((0, .62), (.8, .5), (1.45, .55))):
        s = specnoise(r, d, lambda t_, f, d=d: (band(f, 420 * 4.5 ** (t_ / d), .28) + .7 * band(f, 1500 * 2.4 ** (t_ / d), .25) + .3 * band(f, 5200, .5)) * np.sin(np.pi * np.clip(t_ / d, 0, 1)) ** .7)
        fl = np.clip(np.abs(LP(noise(r, d), 38)) * 30, .05, 1.4)[:len(s)]; s = comb(norm(s) * fl, 130 + 25 * k, .7, .5); a = n_(t); y[a:a + len(s)] += norm(s)
        p = S(C1, ('spit_03', 'eat_02', 'eat_04')[k], .7); a = n_(t + d - .03); y[a:a + len(p)] += .8 * p
    gulp = mix([(sub(95, 210, .16, .08, 2), 0, 0), (bubble(r, 240, .09), -3, .05), (slime(10, rate=.6), -4, 0)]); a = n_(2.06); y[a:a + len(gulp)] += gulp
    w = WET(); bed = circ(grains(r, w, 2.4, 110, (.03, .1), (.45, 1.0), 1.0, 150), L); dr = circ(drips(r, 2.4, 60, (130, 700), 1), L)
    fm = S(FM, '008_clean', .7); fm = loopx(pad(np.tile(fm, 3), L + n_(.2)), L, n_(.2))
    return norm(np.tanh(1.7 * (circ(y, L) + .55 * bed + .25 * dr + .3 * fm)), db(-1))
@sfx('scrubber_die', 2, -8.5, 128)
def f(r, i):
    ex = EXS(); sq = norm(specnoise(r, .1, lambda t, f: band(f, 500 * 5 ** (t / .1), .3) * (t / .1)))
    y = mix([(sq, -12, 0), (S(S1, pick(('plop_01', 'plop_02'), i), .45), -2, .0), (click(r, 2, 2000), -3, 0), (sub(330, 42, .4, .035, 3), 1, 0), (splat(pick((3, 2), i), rate=.68), -1, .004), (towel(pick((4, 36), i), rate=.7), -2, 0), (S('break-pumpkin', pick(('01', '02'), i), .7), -4, .005), (ex[r.integers(len(ex))], -4, .04), (ex[r.integers(len(ex))], -6, .12), (grains(r, WET(), .6, 55, (.02, .08), (.5, 1.3), 1.3, 250), -7, .05), (drips(r, .6, 24, (160, 800)), -13, .12), (pale(r, S(C2, 'die_03', .6), 120), -9, .03)])
    return master(shelf(y, 6000, 2), 2.7, tail=.3, maxd=1.0)
@sfx('paladin_ready', 2, -14, 128)
def f(r, i): return master(mix([(shing(r, pick((1, 9), i), .6, 1500, 1.0, 1.0), 0, 0), (blade(i + 6, .6, hp=500), -3, .0), (steel(r, (195, 208)[i], 1.1, 1.0, .9, lo=500), -8, .01), (plate(r, i), -6, 0), (pale(r, S(C2, pick(('grunt_08', 'monster_12'), i), .8), 120, .5), -12, .05), (sub(90, 52, .3, .05), -7, 0), (click(r, 1, 3500), -7, 0)]), 1.7, tail=.3, maxd=.95)
@sfx('paladin_swing', 2, -12, 128, hit=False)
def f(r, i): return master(mix([(R['swing_heavy']['fn'](r, i), 0, 0), (steel(r, 300, .6, .5, 1, lo=1200), -14, .06), (pale(r, S(C1, pick(('grunt_04', 'hurt_03'), i), .75), 140, .4), -7, .03), (plate(r, i), -13, 0)]), 1.6, tail=.15, maxd=.6, amt=.1)
@sfx('spawn', 3, -15, hit=False)
def f(r, i):
    d = .7; suck = specnoise(r, d, lambda t, f: band(f, 350 * 8 ** (t / d), .35) * (t / d) ** 2); return master(mix([(suck, -4, 0), (pale(r, S(C2, pick(('breath_02', 'monster_13', 'attack_02'), i), .5)[::-1], 130, .6), -3, .1), (sub(150, 40, .35, .04, 2.5), 0, d - .04), (hitn(pick((26, 28, 29), i)), -2, d - .04), (S(BF, pick(('rock_falling_03', 'rock_falling_01', 'falling_05'), i), .8), -6, d - .03), (slime(pick((9, 5, 3), i), rate=.7), -7, d)]), 1.9, tail=.25, maxd=1.25, amt=.1, sharp=False)

# ---------------------------------------------------------------- bosses
def colossus(r, a, b, rate, d=1.9, f=62):
    """Roar stacked three octaves deep, then driven."""
    x = S(C2, a, rate); y = S(C1, b, rate * .8); n = n_(d); u = np.arange(n) / n
    ex = [pad(norm(np.concatenate([q, q[::-1] * .6])), n) for q in (x, y, pitch(x, .6), pitch(y, .55))]
    v = voice(r, d, lambda u: f * (1 + .25 * np.sin(np.pi * u)), 'oh', 'ah', .8, .05, .9, lambda u: np.sin(np.pi * np.clip(u * 1.02, 0, 1) ** .55) ** .8); gro = norm(specnoise(r, d, lambda t, f: band(f, 900, 1.0))) * v
    m = mix([(ex[0], 0, 0), (ex[1], -2, .01), (ex[2], 0, .02), (ex[3], -1, .03), (v, -2, 0), (gro, -6, 0)], d); e = np.minimum(1, u / .03) * (1 - u) ** .7
    return norm(np.tanh(3.2 * norm(comb(m, 88, .55, .4))) * e)
@sfx('boss_roar', 3, -6, 128)
def f(r, i):
    c = colossus(r, pick(('roar_05', 'roar_06', 'roar_04'), i), pick(('monster_06', 'roar_03', 'monster_03'), i), pick((.5, .46, .42), i), (2.0, 1.8, 2.1)[i], (58, 52, 64)[i])
    y = mix([(c, 0, 0), (sub(75, 33, 1.6, .5, 3, 4), 0, 0), (pale(r, S(C1, pick(('scream_02', 'scream_01', 'howl'), i), .5), 95, .5), -9, .05), (hitn(35), -6, 0), (S(C2, 'monster_20', .7), -4, 0)])
    return master(shelf(peq(room(y, r, 1.4, -11), 2400, 3, .8), 6000, 3), 2.8, tail=.7, maxd=2.4, amt=.2)
@sfx('boss_step', 3, -9.5)
def f(r, i): return master(room(mix([(sub(120, 27, .6, .05, 3.2), 1, 0), (hitn(pick((21, 35, 22), i)), 0, 0), (S('moving-boulder', 'boulder_drop', .7), -3, .01), (S(BF, pick(('rock_falling_02', 'rock_falling_03', 'rock_breaking_01'), i), .6), -6, .02), (S('deep-bone-crackbreak-sfx', f'Break_{i + 2}.', .6), -9, .02), (click(r, 2.5, 1500), -8, 0), (S(S1, 'explosion', .7), -5, 0)]), r, .7, -16), 2.6, tail=.35, maxd=.95)
@sfx('boss_slam', 3, -4.5, 128)
def f(r, i):
    a = R['slam_impact']['fn'](r, i); y = mix([(a, 0, 0), (pitch(a, .66), 0, .004), (sub(150, 24, 1.4, .1, 3.5), 1, 0), (S('cave-in', 'cave', 1.1, skip=.2 + .4 * i, dur=1.2), -7, .08), (S(MM, 'collision_02', .5), -5, 0), (S(S2, 'thunder_01', .9, dur=1.4), -4, 0)])
    return master(shelf(room(y, r, 1.2, -14), 5500, 2.5), 2.6, tail=.7, maxd=1.9)
@sfx('boss_intro', 1, -6, 128)
def f(r, i):
    ch = guitar(r, [ROOT / 2, ROOT, ROOT * 1.4142, ROOT * 2], 2.8, 14, 0, 6); br = norm(np.tanh(3 * LP(sum(voice(r, 2.6, f, 'oh', 'ah', .1, .006) for f in (36.7, 37, 51.9, 73.4, 103.8)), 1800)))
    return master(shelf(room(mix([(R['boss_slam']['fn'](r, 0), 0, 0), (ch, -3, .005), (br, -4, .01), (choir(r, 2.4, [146.8, 155.6, 207.7, 293.7], 'ah', 'oh', 3), -7, .05), (S(S1, 'bell_01', .25), -6, 0), (S(S1, 'gong_01', .35), -5, 0), (sub(70, 27, 2.2, .3, 3, 6), -1, 0)]), r, 1.8, -12), 6000, 2), 2.6, tail=1.2, maxd=3.2, amt=.2)
@sfx('boss_hit', 3, -8, 128)
def f(r, i): c = slice_core(r, i, 1.3); return master(shelf(mix([(R['slice_bone']['fn'](r, i), 0, 0), (hitn(pick((2, 20, 8), i)), -2, 0), (sub(200, 38, .4, .04, 3), 1, 0), (pale(r, S(C2, pick(('roar_04', 'grunt_07', 'grunt_08'), i), .6), 90, .4, .4), -7, .03), (HP(splat(pick((2, 1, 6), i), rate=.8), 300), -5, .03)]), 6000, 1.5), 2.3, tail=.25, maxd=.8)
@sfx('boss_phase', 2, -6, 128)
def f(r, i):
    c = colossus(r, pick(('roar_06', 'roar_05'), i), pick(('monster_06', 'roar_03'), i), pick((.55, .5), i), 1.7, 60); y = mix([(R['boss_slam']['fn'](r, i), -2, 0), (c, 0, .05), (guitar(r, [ROOT / 2, ROOT, ROOT * 2 ** (i and 6 / 12 or 1 / 12)], 2.0, 14, 0, 4), -6, 0), (pale(r, S(C1, 'scream_01', .55), 100, .5), -8, .1), (splat(5, rate=.6), -6, .1)])
    return master(shelf(room(y, r, 1.2, -14), 6000, 2), 2.5, tail=.7, maxd=2.2, amt=.2)
@sfx('boss_die', 1, -4.5, 128)
def f(r, i):
    c = colossus(r, 'roar_05', 'scream_02', .42, 2.4, 50); ex = EXS(); o = r.permutation(len(ex)); u = np.arange(len(c)) / len(c); k = np.arange(len(c)) * 1.0; warp = np.cumsum(1.15 - .55 * u); c = np.interp(warp, k, c, right=0)
    y = mix([(R['slice_final']['fn'](r, 0), 0, 0), (sub(260, 24, 2.0, .15, 3.5), 1, 0), (c, -1, .12), *[(ex[o[j % len(ex)]], -5 - j * .5, .25 + .15 * j) for j in range(10)], (wetb(1, rate=.55), -3, .3), (R['wineskin_burst']['fn'](r, 1), -1, 1.5), (S('cave-in', 'cave', 1, dur=1.6), -9, 1.5), (S(S1, 'bell_01', .22), -8, 1.5), (guitar(r, [ROOT / 2, ROOT, ROOT * 1.5], 2.2, 14, 0, 4), -7, 1.5)])
    return master(shelf(room(y, r, 1.6, -14), 6000, 2), 2.8, tail=1.1, maxd=3.9, amt=.2)

# ---------------------------------------------------------------- stone
@sfx('column_crack', 3, -11, 128)
def f(r, i): return master(mix([(click(r, 2, 2500), -2, 0), (S(BF, pick(('rock_breaking_01', 'breaking_02', 'breaking_03'), i), .65), 0, 0), (S('breaking-rock', 'rock', pick((.8, .9, .7), i)), -2, .01), (sub(140, 42, .3, .03, 2.5), -1, 0), (S(BF, pick(('rock_breaking_02', 'rock_falling_08', 'rock_breaking_03'), i), .8), -6, .05), (crackle(r, .5, 50, (600, 5000), 1.3), -8, .01), (S('5-break-crunch-impacts', f'crunch0{pick((4, 1, 5), i)}', .7), -5, .01)]), 2.1, tail=.25, maxd=.9)
@sfx('column_fall', 3, -8, 128)
def f(r, i):
    rk = [S(BF, f'rock_falling_0{k}', .7) for k in (1, 3, 5, 8)] + [S(BF, 'falling_04', .7), S(BF, 'falling_05', .7)]
    deb = [(rk[r.integers(len(rk))], -5 - 9 * (k / 16), .05 + 1.0 * (k / 16) ** 1.3 + r.uniform(0, .05)) for k in range(16)]
    return master(room(mix([(sub(130, 28, .9, .06, 3), 1, 0), (hitn(pick((35, 21, 33), i)), 0, 0), (S('moving-boulder', 'boulder_drop', .7), -2, 0), (S('moving-boulder', 'move_boulder', .7), -4, .15), (S('cave-in', 'cave', .9, skip=.5 * i, dur=1.3), -4, .03), (S(S2, 'thunder_01', .8, dur=1.2), -6, 0), (click(r, 2.5, 2000), -5, 0), *deb]), r, 1.0, -15), 2.4, tail=.6, maxd=1.9)

# ---------------------------------------------------------------- meta
@sfx('stage_clear', 1, -8, 128)
def f(r, i):
    q = .15; g = np.zeros(n_(3.2)); seq = [(0, ROOT, .13), (q, ROOT, .13), (2 * q, ROOT * 2 ** (3 / 12), .28), (4 * q, ROOT * 2 ** (-2 / 12), .28), (6 * q, ROOT, 2.1)]; hits = []
    for t, f, d in seq: x = guitar(r, [f / 2, f, f * 1.5, f * 2], d, 14, .25 if d < .2 else 0, 4); a = n_(t); g[a:a + len(x)] += x; hits += [(hitn(35), -5, t), (blade(2, .6, hp=1200), -12, t)]
    return master(shelf(room(mix([(g, 0, 0), *hits, (steel(r, 146.8, 1.8, 1.6, .8, lo=400), -10, 6 * q), (sub(160, 36.7, 1.3, .06, 3), 0, 6 * q), (choir(r, 1.9, [146.8, 220, 293.7], 'ah', None, 3), -8, 6 * q)]), r, 1.2, -14), 6000, 2), 2.0, tail=1.0, maxd=3.0, amt=.2)
@sfx('rank_up', 6, -8.5, 128)
def f(r, i):
    """SPOTLESS -> DYED: the chord climbs, the drive, weight and gore pile on."""
    f = ROOT * 2 ** ((0, 1, 3, 5, 7, 12)[i] / 12); d = (.45, .5, .6, .7, .85, 1.5)[i]; g = guitar(r, [f / 2, f, f * 1.5, f * 2][:3 + (i > 1)], d, 7 + 2.5 * i, .5 - .1 * i, 3)
    L = [(g, 0, .002), (click(r, 1.5, 3000), -4, 0), (sub(200, 45 - 2 * i, .2 + .1 * i, .03, 2 + .3 * i), -3 + .8 * i, 0), (blade(i, .95 - .08 * i, hp=900), -10 + i, 0), (hitn(pick((26, 25, 33, 24, 21, 35), i)), -4 + .6 * i, 0)]
    if i >= 2: L += [(steel(r, f * 2, .5 + .2 * i, .8, .8, lo=500), -14 + i, 0)]
    if i >= 3: L += [(splat(pick((2, 5, 3), i), rate=.9), -10 + i, .01), (S(C2, 'roar_06', .9 - .07 * i), -14 + 1.6 * i, .02)]
    if i == 5: L += [(colossus(r, 'roar_05', 'monster_06', .55, 1.3, 60), -5, .03), (choir(r, 1.3, [f, f * 1.5, f * 2], 'ah', None, 3), -8, .02)]
    return master(shelf(room(mix(L), r, .5 + .1 * i, -19 + i), 6000, 1.5), 1.8 + .15 * i, tail=.15 + .08 * i, maxd=d + .25, amt=.3)
@sfx('ui_hover', 1, -30, 96)
def f(r, i): return master(mix([(S(SW, 'sword.3.', 1.1, hp=3000, dur=.06), 0, 0), (click(r, .8, 4000), -4, 0), (sub(260, 170, .04, .01), -8, 0)]), 1.1, tail=.04, maxd=.09)
@sfx('ui_click', 2, -18, 128)
def f(r, i): return master(mix([(click(r, 1, 3500), 0, 0), (blade(i + 3, .8, hp=600, dur=.22), -3, 0), (sub(190, 70, .1, .015, 2), -1, 0), (towel(pick((23, 15), i), rate=1.3, dur=.06), -5, 0)]), 1.6, tail=.08, maxd=.24)
@sfx('ui_pick', 1, -9, 128)
def f(r, i): return master(shelf(room(mix([(R['slice_flesh']['fn'](r, 1), -1, 0), (guitar(r, [ROOT / 2, ROOT, ROOT * 1.5, ROOT * 2], .8, 13, 0, 3), -3, 0), (steel(r, 293.7, 1, .9, .9, lo=500), -9, 0), (sub(200, 41, .5, .04, 3), 0, 0), (splat(2, rate=.9), -6, .03)]), r, .6, -17), 6000, 1.5), 2.1, tail=.3, maxd=1.1)
@sfx('ui_error', 1, -18)
def f(r, i): return master(mix([(guitar(r, [ROOT * .5, ROOT * .53], .2, 10, .8, 1), 0, 0), (S(MM, 'collision_09', .6), -4, 0), (sub(110, 60, .12, .02), -3, 0)]), 1.5, tail=.08, maxd=.28)

# ---------------------------------------------------------------- ambience: stereo, exactly periodic
def bed(r, L, parts):
    """parts: (centre, octaves, gain, slow-modulation depth) -> decorrelated stereo noise."""
    o = np.zeros((L, 2))
    for fc, w, g, m in parts:
        mono = circnoise(r, L, lambda f: band(f, fc, w))
        for c in (0, 1):
            x = .6 * mono + .6 * circnoise(r, L, lambda f: band(f, fc, w)); mod = norm(circnoise(r, L, lambda f: (f < .35) * 1.0)); o[:, c] += norm(x) * db(g) * (1 - m * (.5 + .5 * mod))
    return o
def scatter(r, o, x, t, g, p, t60=3.0, lo=150, hi=4000, far=True):
    """Drop a one-shot into the loop at t with pan p, through a big dark hall, wrapping at the end."""
    L = len(o); a, b = np.cos((p + 1) * np.pi / 4), np.sin((p + 1) * np.pi / 4)
    for c, k in ((0, a), (1, b)):
        ir = decay(BP(r.standard_normal(n_(t60)), lo, hi), t60); ir /= np.sqrt((ir ** 2).sum()); w = signal.fftconvolve(norm(x), ir); y = np.concatenate([np.zeros(n_(t) % L), w * .6]); y[n_(t) % L:][:len(x)] += norm(x) * (.15 if far else .6) * k
        o[:, c] += circ(y, L) * db(g) * (.5 + .7 * k)
def fin(o, drive=1.3): o = np.tanh(o / np.abs(o).max() * drive); return o / np.abs(o).max() * db(-2)
@sfx('amb_cathedral', 1, -36, 88, loop=24.0, stereo=True, hit=False)
def f(r, i):
    L = n_(24); o = bed(r, L, [(75, .5, -4, .5), (240, .45, -8, .8), (620, .25, -15, .9), (1900, .6, -25, .9)]); t = np.arange(L) / SR
    for f0 in (41.25, 61.75, 82.5): o += (np.sin(2 * np.pi * np.round(f0 * 24) / 24 * t) * (.5 + .5 * np.sin(2 * np.pi * 2 * t / 24 + f0)))[:, None] * .12
    for k in range(3): scatter(r, o, choir(r, 4, [(110, 116.5), (103.8, 155.6), (98, 138.6)][k], 'oo', 'oh', 3, .3) * np.sin(np.linspace(0, np.pi, n_(4))), 2 + 8 * k, -12, (-.6, .5, 0)[k], 4)
    scatter(r, o, S(S1, 'bell_01', .2), 5.5, -14, .7, 5); scatter(r, o, S(S1, 'gong_01', .3), 17, -15, -.7, 5); scatter(r, o, S(S1, 'door_02', .5), 12, -19, -.3, 3)
    for k in range(9): scatter(r, o, bubble(r, r.uniform(500, 1100), .05), r.uniform(0, 24), -18, r.uniform(-.9, .9), 2.2, 300, 6000)
    for k in range(3): scatter(r, o, S(RP, 'chain_03', .5), 3 + 7.7 * k, -24, r.uniform(-.9, .9), 2, 300, 7000)
    return fin(o)
@sfx('amb_foundry', 1, -34, 88, loop=24.0, stereo=True, hit=False)
def f(r, i):
    L = n_(24); o = bed(r, L, [(48, .4, -2, .3), (130, .4, -6, .5), (900, .7, -19, .7), (4200, .6, -27, .8)]); t = np.arange(L) / SR
    saw = np.tanh(3 * (np.sin(2 * np.pi * 36.708333 * t) + .5 * np.sin(2 * np.pi * 73.5 * t))) * (.6 + .4 * np.sin(2 * np.pi * 1.5 * t)); o += saw[:, None] * .09
    for k in range(12):
        scatter(r, o, mix([(sub(90, 34, .5, .05, 3), 0, 0), (S(MM, 'collision_12', .4), -6, .02)]), 2 * k, -7 - 2 * (k % 2), (-.35, .35)[k % 2], 2.2, 60, 3000)
        if k % 3 == 1: scatter(r, o, S('hammer-on-anvil', 'forger', .7), 2 * k + .5, -18, (-.8, .8)[(k // 3) % 2], 3, 300, 7000)
    for k in range(5): scatter(r, o, specnoise(r, 1.2, lambda t, f: band(f, 4000, .7) * np.sin(np.pi * np.clip(t / 1.2, 0, 1)) ** 2), 1.3 + 4.7 * k, -20, r.uniform(-.9, .9), 2, 800, 9000)
    for k in range(3): scatter(r, o, S('chain-winch-sounds', 'Marker__6', .5, dur=1.5), 4 + 8 * k, -22, (-.7, .7, .2)[k], 2.5)
    return fin(o, 1.5)
@sfx('amb_heaven', 1, -35, 88, loop=24.0, stereo=True, hit=False)
def f(r, i):
    """White, clean and wrong: a cluster that never resolves over blown-out air."""
    L = n_(24); o = bed(r, L, [(3100, .5, -19, .6), (700, .3, -16, .8), (90, .5, -8, .5), (8500, .5, -29, .5)]); t = np.arange(L) / SR
    for k, f0 in enumerate((220, 233.1, 329.6, 349.2, 466.2, 659.3, 1174.7)):
        q = np.round(f0 * 24) / 24
        for c in (0, 1): o[:, c] += np.sin(2 * np.pi * (q + (c - .5) / 12) * t + k) * (.5 + .5 * np.sin(2 * np.pi * (1 + k % 3) * t / 24 + 1.7 * k + c)) ** 2 * .05
    for k in range(4): scatter(r, o, choir(r, 5, [(440, 466.2), (392, 554.4), (329.6, 349.2), (415.3, 587.3)][k], 'ah', 'oo', 3, .2) * np.sin(np.linspace(0, np.pi, n_(5))), 6 * k, -12, (-.5, .5, -.2, .3)[k], 4.5, 200, 7000)
    for k in range(5): scatter(r, o, S(S1, 'bell_03', .35), 1.5 + 4.9 * k, -23, r.uniform(-.9, .9), 4, 400, 9000)
    scatter(r, o, S(C1, 'scream_01', .3), 15, -21, .8, 5, 200, 3000)
    return fin(o)

# ---------------------------------------------------------------- spectral targets: % energy <150 / 150-600 / 600-2.5k / 2.5-6k / 6k+ over the first 250 ms.
# Bodies must survive laptop speakers and a compressed stream, so nothing is allowed to be only sub.
CUT, STEEL, AIR, HEAVYAIR, IMPACT, GORE, HUGE, ROCK = (20, 20, 22, 19, 19), (9, 17, 24, 28, 22), (3, 24, 33, 24, 16), (16, 26, 30, 18, 10), (34, 22, 22, 14, 8), (26, 24, 27, 15, 8), (40, 24, 20, 11, 5), (32, 22, 24, 15, 7)
for names, b in {
    'slice_flesh slice_bone slice_final reslice slice_stone limb_off sword_stick_flesh ui_pick boss_hit': CUT, 'clang_parry deflect charge_ready recall_catch paladin_ready ui_click': STEEL, 'sword_stick_stone doorman_block hurt': (22, 20, 25, 20, 13),
    'swing_light dash jump doublejump yank slide_start': AIR, 'swing_heavy paladin_swing sword_throw slam_dive': HEAVYAIR, 'wave_fire cape_soak_full orb_hit chorister_shoot': (26, 24, 24, 16, 10), 'splat_small splat_big gib_land wineskin_burst scrubber_die': GORE,
    'land footstep footstep_wet doorman_step death': IMPACT, 'slam_impact boss_slam boss_step fullred_start boss_die boss_phase boss_intro': HUGE, 'boss_roar': (30, 31, 25, 10, 4), 'column_crack column_fall': ROCK, 'rank_up stage_clear': (20, 20, 30, 22, 8)}.items():
    for n in names.split(): R[n]['bal'] = b
