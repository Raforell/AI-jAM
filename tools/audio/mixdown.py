#!/usr/bin/env python3
"""Offline re-render of a Sound.log recording: same takes, gains, rates, pans, loops, ducking, slow-mo, reverb, bus chain.
usage: mixdown.py log.json out.wav --duration SEC [--t0 CLOCK] [--music ID=path.mp3 ...] [--no-music] [--stems]
t0 is the Sound.clock() value that lands at 0:00 in the file (default: the first log entry). Needs numpy, scipy, soundfile, ffmpeg.
Mirrors src/audio.js; if a constant changes there, change it here."""
import sys, os, re, json, argparse, subprocess, functools
import numpy as np, soundfile as sf
from scipy import signal
from scipy.ndimage import map_coordinates
SR, CB = 44100, 64                       # control block
ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
MUSIC_TRIM, SFX_TRIM, IR_SEC, PREDELAY, XFADE, REV_RET = .55, .62, 1.9, .014, .025, .9

ap = argparse.ArgumentParser(); ap.add_argument('log'); ap.add_argument('out'); ap.add_argument('--duration', type=float, required=True); ap.add_argument('--t0', type=float)
ap.add_argument('--music', action='append', default=[]); ap.add_argument('--no-music', action='store_true'); ap.add_argument('--stems', action='store_true'); A = ap.parse_args()
LOG = sorted(json.load(open(A.log)), key=lambda e: e['t']); T0 = A.t0 if A.t0 is not None else LOG[0]['t']; N = int(A.duration * SR); NB = -(-N // CB); N = NB * CB
BT = T0 + np.arange(NB) * CB / SR        # clock time of each control block
LOOPR = {m[1]: (float(m[2]), float(m[3])) for m in re.finditer(r'^\s+(\w+): \{.*loop: \[([\d.]+), ([\d.]+)\]', open(f'{ROOT}/src/audio_bank.js').read(), re.M)}

@functools.lru_cache(maxsize=None)
def load(p, ch):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', str(ch), '-ar', str(SR), '-f', 'f32le', '-'], capture_output=True, stdin=subprocess.DEVNULL, check=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, ch).astype(np.float64)
@functools.lru_cache(maxsize=None)
def take(name, v):
    p = f'{ROOT}/assets/sfx/{name}_{v}.mp3'; ch = 2 if name.startswith('amb_') else 1; x = load(p, ch)
    if name in LOOPR: return x
    k = np.argmax(np.abs(x[:int(.06 * SR), 0]) > .015 * np.abs(x[:, 0]).max()); return x[max(0, k - 26):]
def resample(x, pos): return np.stack([map_coordinates(x[:, c], [pos], order=3, mode='constant') for c in range(x.shape[1])], 1)
def pan(x, p):
    """StereoPannerNode law; p scalar or per-sample."""
    if x.shape[1] == 1: a = (np.asarray(p) + 1) * np.pi / 4; return np.stack([x[:, 0] * np.cos(a), x[:, 0] * np.sin(a)], 1)
    p = np.broadcast_to(np.asarray(p, float), len(x)); a = np.where(p <= 0, p + 1, p) * np.pi / 2; L, R = x.T
    return np.stack([np.where(p <= 0, L + R * np.cos(a), L * np.cos(a)), np.where(p <= 0, R * np.sin(a), R + L * np.sin(a))], 1)
def targets(ev, v0):
    """setTargetAtTime chain on the control grid. ev: [(time, target, tc)] in order."""
    o = np.empty(NB); v = v0; j = 0; tgt, tc = v0, 1.0
    for b in range(NB):
        while j < len(ev) and ev[j][0] <= BT[b]: tgt, tc = ev[j][1], ev[j][2]; j += 1
        v = tgt + (v - tgt) * np.exp(-CB / SR / max(tc, 1e-4)); o[b] = v
    return o
up = lambda c: np.interp(np.arange(N), np.arange(NB) * CB, c)
def lowpass(x, fc):
    """WebAudio biquad lowpass with Q = 0.5 dB and a moving cutoff."""
    y = np.empty_like(x); z = np.zeros((2, 2)); B = 4 * CB
    for i in range(0, N, B):
        w = 2 * np.pi * min(fc[i // CB], SR * .499) / SR; al = np.sin(w) / (2 * 10 ** (.5 / 20)); c = np.cos(w); a0 = 1 + al; b = np.array([(1 - c) / 2, 1 - c, (1 - c) / 2]) / a0; a = np.array([1, -2 * c / a0, (1 - al) / a0])
        y[i:i + B], z = signal.lfilter(b, a, x[i:i + B], axis=0, zi=z)
    return y
def mulberry(a, n):
    o = np.empty(n); M = 0xffffffff
    for i in range(n):
        a = (a + 0x6d2b79f5) & M; t = ((a ^ (a >> 15)) * (1 | a)) & M; t = ((t + (((t ^ (t >> 7)) * (61 | t)) & M)) & M) ^ t; o[i] = ((t ^ (t >> 14)) & M) / 4294967296
    return o
def make_ir():
    n = int(IR_SEC * SR); out = np.zeros((n, 2)); t = np.arange(n) / SR; k = 1 - np.exp(-2 * np.pi * (900 + 7600 * np.exp(-t / .28)) / SR); w = np.exp(-t / .3) * np.minimum(1, .25 + t / .03)
    for c in range(2):
        r = mulberry(1234 + c, n) * 2 - 1; lp = hp = 0.0; d = np.empty(n)
        for i in range(n): lp += k[i] * (r[i] - lp); hp += .022 * (lp - hp); d[i] = lp - hp
        d *= w
        for ms, g in ((0, 2.2), (11 + 3 * c, 1.6), (19 - 2 * c, -1.3), (31 + 4 * c, 1), (47 - 5 * c, -.8)): d[int(ms * SR / 1000)] += g
        out[:, c] = d / np.sqrt((d ** 2).sum())
    return out
def compress(x, th=-12., knee=8., ratio=4., att=.01, rel=.14):
    """DynamicsCompressorNode: soft knee, linked channels, automatic make-up of (1/full-range gain)^0.6."""
    def curve(d): return np.where(d < th, d, np.where(d < th + knee, d + (1 / ratio - 1) * (d - th) ** 2 / (2 * knee), th + (d - th) / ratio + (1 - 1 / ratio) * knee / 2))
    h = 32; pk = np.abs(x).max(1).reshape(-1, h).max(1); d = 20 * np.log10(pk + 1e-7); g = curve(d) - d; o = np.empty(len(g)); v = 0.0; ca, cr = np.exp(-h / SR / att), np.exp(-h / SR / rel)
    for i, q in enumerate(g): v = q + (v - q) * (ca if q < v else cr); o[i] = v
    return x * 10 ** ((np.interp(np.arange(len(x)), np.arange(len(o)) * h, o) - float(curve(np.array(0.))) * .6) / 20)[:, None]
def clip(x): a = np.abs(x); k, c = .78, .975; return np.where(a <= k, x, np.sign(x) * (k + (c - k) * np.tanh((a - k) / (c - k))))

# ---- automation
by = lambda *t: [e for e in LOG if e['type'] in t]
vol = {k: targets([(e['t'], e[k], .03 if e['t'] > T0 else 1e-4) for e in by('volumes')], d) for k, d in (('master', .9), ('sfx', 1.), ('music', 1.))}
slows = by('slow'); slowt = [(e['t'], 1 - .5 * e['amount'], .02) for e in slows]
st, it = 0., 1.; tone = []
for e in by('slow', 'intensity'):
    if e['type'] == 'slow': st = e['amount']
    else: it = e['amount']
    tone.append((e['t'], .02 if e['type'] == 'slow' else .25, min(600 * (20000 / 600) ** it, 20000 * (380 / 20000) ** st), .5 + .5 * it, .28 * max(0, it - .5) * 2, 20000 * (500 / 20000) ** st))
first = lambda i, d: [(t if t > T0 else t, v[i], tc if t > T0 + .001 else 1e-4) for t, tc, *v in tone] or [(T0, d, 1e-4)]
mlp, lvl, drv, llp = (targets(first(i, d), d) for i, d in ((0, 20000), (1, 1), (2, .28), (3, 20000)))
dk = []
for e in by('duck'):
    t = e['t'] + e.get('delay', 0); dk = [q for q in dk if q[0] < t] + [(t, 1 - e['amount'], .006), (t + e['seconds'] * .35, 1., max(.02, e['seconds'] * .22))]
duck = targets(dk, 1.)

# ---- one-shots
dry, send, lbus = (np.zeros((N, 2)) for _ in range(3)); cuts = {e['id']: e['t'] for e in by('cut')}; gains = {}
for e in by('gain'): gains.setdefault(e['id'], []).append(e)
for e in by('play'):
    x = take(e['name'], e['variant']); at = e['t'] + e.get('delay', 0) - T0; i = int(round(at * SR)); n = int(len(x) / e['rate'])
    if i >= N or i + n <= 0: continue
    y = resample(x, np.arange(n) * e['rate']) if e['rate'] != 1 else x.copy(); g = np.full(n, e['gain'])
    for q in gains.get(e['id'], []): g[max(0, int((q['t'] - T0 - at) * SR)):] = q['gain']
    if e['id'] in cuts:
        c = int((cuts[e['id']] - T0 - at) * SR)
        if c < n: c = max(c, 0); g[c:] *= np.exp(-np.arange(n - c) / SR / .008); g[c + int(.06 * SR):] = 0
    if e.get('lp'): y = signal.sosfilt(signal.butter(2, min(e['lp'], 20000), fs=SR, output='sos'), y, axis=0)
    y = pan(y * g[:, None], e['pan']); a, b = max(0, -i), min(n, N - i); dry[i + a:i + b] += y[a:b]
    if e['send']: send[i + a:i + b] += y[a:b] * e['send']

# ---- loops and music share one varispeed player
def player(x, a, b, pos0, start, stop, rate):
    """Samples of x read from pos0 at a moving rate, wrapping b -> a."""
    i0, i1 = max(0, int((start - T0) * SR)), min(N, int((stop - T0) * SR)); out = np.zeros((N, x.shape[1]))
    if i1 <= i0: return out
    r = up(rate)[i0:i1]; p = pos0 * SR + np.concatenate([[0], np.cumsum(r)[:-1]]) + (max(0., T0 - start) * SR * rate[0])
    if b: p = np.where(p >= b * SR, a * SR + np.mod(p - a * SR, (b - a) * SR), p)
    out[i0:i1] = resample(x, p); return out
for e in by('loop'):
    sets = [q for q in by('loop_set') if q['id'] == e['id']]; end = next((q for q in by('loop_stop') if q['id'] == e['id']), None); a, b = LOOPR[e['name']]; t = e['t']; f = end['fade'] if end else 0
    g = targets([(t, e['gain'], .03)] + [(q['t'], q['gain'], .025) for q in sets] + ([(end['t'], 0., max(.004, f / 4))] if end else []), 0.); p = targets([(t, e['pan'], 1e-4)] + [(q['t'], q['pan'], .03) for q in sets], 0.)
    ev = []; lr, sr = e['rate'], 1.
    for q in sorted(slows + sets, key=lambda q: q['t']):
        if q['type'] == 'slow': sr = 1 - .5 * q['amount']
        else: lr = q['rate']
        ev.append((q['t'], lr * sr, .02 if q['t'] >= t else 1e-4))
    y = pan(player(take(e['name'], 1), a, b, a, t, end['t'] + f * 1.5 + .05 if end else T0 + A.duration + 1, targets(ev, e['rate'])) * up(g)[:, None], up(p)); lbus += y; send += y * e.get('send', 0)
mus = np.zeros((N, 2)); paths = dict(m.split('=', 1) for m in A.music); mp = by('music_play', 'music_stop')
for k, e in enumerate(mp):
    if e['type'] != 'music_play' or A.no_music: continue
    x = load(paths.get(e['id'], f"{ROOT}/assets/music/{e['id']}.mp3"), 2).copy(); a, b = e['loopStart'], e['loopEnd']
    if b: q = int(XFADE * SR); u = (np.arange(q) + 1)[:, None] / q * np.pi / 2; i, j = int(b * SR), int(a * SR); x[i - q:i] = x[i - q:i] * np.cos(u) + x[j - q:j] * np.sin(u)
    nx = mp[k + 1] if k + 1 < len(mp) else None; g = targets([(e['t'], e['gain'], max(.005, e['fade'] / 3) if e['fade'] else 1e-4)] + ([(nx['t'], 0., max(.01, nx['fade'] / 3))] if nx else []), 0.)
    mus += player(x, a, b, e.get('offset', 0), e['t'], nx['t'] + nx['fade'] * 1.6 + .05 if nx else T0 + A.duration + 1, targets(slowt, 1.)) * up(g)[:, None]

# ---- buses
d = up(drv)[:, None]; l = up(lvl)[:, None]; mus = lowpass(mus * l * (1 - d * .5) + np.tanh(2.2 * mus) * .62 * l * d, mlp) * (up(duck) * up(vol['music']))[:, None] * MUSIC_TRIM
bus = dry + lowpass(lbus, llp); bus = compress(np.tanh(.8 * bus) / .8) * SFX_TRIM
ir = make_ir(); pre = int(PREDELAY * SR); wet = np.stack([signal.fftconvolve(send[:, c], ir[:, c])[:N] for c in (0, 1)], 1); wet = np.concatenate([np.zeros((pre, 2)), wet])[:N] * REV_RET
fx = (bus + wet) * up(vol['sfx'])[:, None]; m = up(vol['master'])[:, None]; out = clip((fx + mus) * m); n = int(A.duration * SR)
sf.write(A.out, out[:n], SR, subtype='PCM_24')
if A.stems: base = os.path.splitext(A.out)[0]; sf.write(base + '_sfx.wav', clip(fx * m)[:n], SR, subtype='PCM_24'); sf.write(base + '_music.wav', clip(mus * m)[:n], SR, subtype='PCM_24')
print(f"{A.out}: {n / SR:.2f}s, {len(by('play'))} hits, {len(by('loop'))} loops, peak {20 * np.log10(np.abs(out).max() + 1e-9):.1f} dBFS, rms {20 * np.log10(np.sqrt((out ** 2).mean()) + 1e-9):.1f} dB")
