#!/usr/bin/env python3
"""Sanity checks on the shipped mp3s: finite, no DC, no hard clipping, instant transients, seamless loops, size budget.
usage: verify.py            (exit code 1 on any failure)"""
import os, re, sys, glob
import numpy as np
from multiprocessing import Pool
from dsp import SR, n_, shares
from dsp import _load
from recipes import R
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
def check(p):
    b = os.path.basename(p)[:-4]; name, v = b.rsplit('_', 1); d = R[name]; x = _load(p); pk = np.abs(x).max(); bad = []; c = ''
    if not np.isfinite(x).all(): bad.append('NaN')
    if abs(x.mean()) > .004: bad.append(f'DC {x.mean():.4f}')
    if pk < .5 or pk > 1.25: bad.append(f'peak {pk:.2f}')
    if (np.abs(x) > .999).mean() > .002: bad.append('clipped')
    if d['loop']:
        a, L, w = n_(.1), n_(d['loop']), n_(.04); r = np.corrcoef(x[a:a + w], x[a + L:a + L + w])[0, 1]
        if r < .9: bad.append(f'loop seam corr {r:.3f}')
    else:
        if not .05 < len(x) / SR < 4.2: bad.append(f'length {len(x) / SR:.2f}')
        if d['hit']:
            e = np.abs(x); f = np.argmax(e > .015 * pk); h = np.argmax(e > .35 * pk)
            if (h / SR) > .010 and name not in ('husk_attack', 'husk_hurt', 'husk_die', 'louse_leap', 'louse_chitter'): bad.append(f'attack {h / SR * 1000:.1f} ms')
        if f'{name}_1' == b: s = shares(x) * 100; c = f"crest {20 * np.log10(pk / np.sqrt((x[:n_(.25)] ** 2).mean())):4.1f} dB  bands " + ' '.join(f'{q:3.0f}' for q in s)
    return b, len(x) / SR, bad, c
if __name__ == '__main__':
    fs = sorted(glob.glob(ROOT + '/assets/sfx/*.mp3')); miss = [f'{n}_{i + 1}' for n in R for i in range(R[n]['n']) if not os.path.exists(f'{ROOT}/assets/sfx/{n}_{i + 1}.mp3')]
    with Pool(3) as p: res = p.map(check, fs)
    for b, l, bad, c in res:
        if bad: print('FAIL', b, bad)
        elif c and '-v' in sys.argv: print(f'{b:24s}{l:5.2f}s  {c}')
    mb = sum(map(os.path.getsize, fs)) / 1e6; nb = sum(1 for r in res if r[2]); print(f'{len(fs)} files, {mb:.2f} MB, {nb} failing, missing: {miss}'); sys.exit(bool(nb or miss or mb > 5))
