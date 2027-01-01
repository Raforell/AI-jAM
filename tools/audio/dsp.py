"""Small DSP toolkit for DYE KNIGHT's sound effects. Mono float64 arrays at 44.1 kHz."""
import os, glob, subprocess, functools
import numpy as np
from scipy import signal
SR = 44100
SRC = os.environ.get('OGA_DIR', os.path.join(os.path.dirname(os.path.abspath(__file__)), '.oga', 'un'))
n_ = lambda s: int(round(s * SR))
db = lambda d: 10 ** (d / 20)
USED = set()

@functools.lru_cache(maxsize=400)
def _load(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '1', '-ar', str(SR), '-t', '60', '-f', 'f32le', '-'],
                       capture_output=True, stdin=subprocess.DEVNULL).stdout
    return np.frombuffer(r, np.float32).astype(float)

def raw(slug, pat):
    """Recorded CC0 source: pack slug + filename substring."""
    c = [p for p in sorted(glob.glob(f'{SRC}/{slug}/*')) if pat in os.path.basename(p)]
    if not c: raise FileNotFoundError(f'{slug}/{pat}')
    USED.add(slug)
    return _load(c[0]).copy()

def onset(x, th=0.06):
    i = np.argmax(np.abs(x) > th * np.abs(x).max()); return max(0, i - 24)

def S(slug, pat, rate=1.0, dur=None, hp=0, lp=0, skip=0.0, th=0.06, fade=None):
    """Load, cut to the onset, resample (rate>1 = higher/shorter), filter, trim, normalise."""
    x = raw(slug, pat); x = x[n_(skip):]; x = x[onset(x, th):]
    if dur: x = x[:n_(dur * rate) + 1]
    if rate != 1: x = pitch(x, rate)
    if hp: x = HP(x, hp)
    if lp: x = LP(x, lp)
    return norm(fade_out(x, fade if fade else min(0.06, len(x) / SR * 0.35)))

def segs(slug, pat, lo=0.12, gap=0.05, jump=9, floor=-22):
    """Split a long recording at its onsets."""
    x = raw(slug, pat); h = 256; n = len(x) // h
    e = 10 * np.log10((x[:n * h].reshape(n, h) ** 2).mean(1) + 1e-9); e -= e.max()
    on = [i for i in range(3, n) if e[i] > floor and e[i] - e[max(0, i - 5):i].min() > jump]
    on = [i for k, i in enumerate(on) if k == 0 or i - on[k - 1] > gap * SR / h]
    out = []
    for k, i in enumerate(on):
        a = max(0, i * h - 200); b = on[k + 1] * h - 200 if k + 1 < len(on) else len(x)
        b = min(b, a + n_(0.7))
        if b - a > lo * SR: out.append(norm(fade_out(x[a:b], 0.04)))
    return out

def pitch(x, r):
    m = max(8, int(round(len(x) / r))); pad = 256
    y = np.concatenate([np.zeros(pad), x, np.zeros(pad)]); t = np.arange(m) * r + pad
    if r > 1: y = signal.sosfiltfilt(signal.butter(6, min(0.98, 0.95 / r), output='sos'), y)
    from scipy.ndimage import map_coordinates
    return map_coordinates(y, [t], order=3, mode='nearest')

def _sos(x, kind, f, o): return signal.sosfilt(signal.butter(o, np.clip(np.array(f, float), 10, SR * 0.49), kind, fs=SR, output='sos'), x)
HP = lambda x, f, o=2: _sos(x, 'high', f, o)
LP = lambda x, f, o=2: _sos(x, 'low', f, o)
BP = lambda x, a, b, o=2: _sos(x, 'band', (a, b), o)
def peq(x, f, g, q=1.0):
    A = db(g / 2); w = 2 * np.pi * f / SR; a = np.sin(w) / (2 * q); c = np.cos(w)
    return signal.lfilter([(1 + a * A), -2 * c, (1 - a * A)], [(1 + a / A), -2 * c, (1 - a / A)], x)
def shelf(x, f, g, high=True):
    A = db(g / 2); w = 2 * np.pi * f / SR; c = np.cos(w); s = np.sin(w) / 2 * np.sqrt(2); r = 2 * np.sqrt(A) * s; k = 1 if high else -1
    b = [A * ((A + 1) + k * (A - 1) * c + r), -2 * k * A * ((A - 1) + k * (A + 1) * c), A * ((A + 1) + k * (A - 1) * c - r)]
    a = [(A + 1) - k * (A - 1) * c + r, 2 * k * ((A - 1) - k * (A + 1) * c), (A + 1) - k * (A - 1) * c - r]
    return signal.lfilter(b, a, x)

def norm(x, p=1.0):
    m = np.abs(x).max() if len(x) else 0
    return x * (p / m) if m > 1e-9 else x
def fade_out(x, s):
    k = min(len(x), n_(s)); x = x.copy()
    if k > 1: x[-k:] *= np.cos(np.linspace(0, np.pi / 2, k)) ** 2
    return x
def fade_in(x, s):
    k = min(len(x), n_(s)); x = x.copy()
    if k > 1: x[:k] *= np.sin(np.linspace(0, np.pi / 2, k)) ** 2
    return x
def decay(x, t60, hold=0.0):
    t = np.maximum(0, np.arange(len(x)) / SR - hold); return x * 10 ** (-3 * t / t60)
def pad(x, n): return np.pad(x, (0, max(0, n - len(x))))[:n] if len(x) != n else x

def mix(layers, dur=None):
    """layers: (signal, gain_db, delay_s). Every layer is peak-normalised first."""
    L = [(norm(x), g, n_(d)) for x, g, d in layers if x is not None and len(x)]
    n = n_(dur) if dur else max(len(x) + d for x, g, d in L); y = np.zeros(n)
    for x, g, d in L:
        m = min(len(x), n - d)
        if m > 0: y[d:d + m] += x[:m] * db(g)
    return y

def sat(x, drive): x = norm(x) * drive; return np.tanh(x) / np.tanh(drive)
def hardsat(x, drive, bias=0.0): y = np.tanh(norm(x) * drive + bias) - np.tanh(bias); return norm(y)
def env(x, a, r):
    """Peak envelope follower, 32-sample hop."""
    h = 32; n = -(-len(x) // h); p = np.abs(pad(x, n * h)).reshape(n, h).max(1); ca, cr = np.exp(-h / SR / a), np.exp(-h / SR / r)
    o = np.zeros(n); e = 0.0
    for i, v in enumerate(p): e = v + (e - v) * (ca if v > e else cr); o[i] = e
    return np.interp(np.arange(len(x)), np.arange(n) * h, o)
def punch(x, amt=1.0):
    """Transient shaper: lift where the fast envelope outruns the slow one."""
    f, s = env(x, 0.0005, 0.02), env(x, 0.02, 0.12); g = np.clip((f + 1e-4) / (s + 1e-4), 0.5, 3.0) ** amt
    return x * g
def squash(x, th=-16, ratio=4, a=0.002, r=0.08):
    """Upward density: compress with make-up."""
    e = 20 * np.log10(env(norm(x), a, r) + 1e-6); return norm(norm(x) * db(-np.maximum(0, e - th) * (1 - 1 / ratio)))

def noise(rng, d): return rng.standard_normal(n_(d))
def click(rng, ms=1.6, f=3500): 
    x = HP(rng.standard_normal(n_(0.02)), f); x = x * np.exp(-np.arange(len(x)) / SR / (ms / 1000)); x[0:3] += [3, -3, 1.5]
    return norm(x)
def sub(f0, f1, dur, drop=0.03, drive=1.6, t60=None, rng=None):
    t = np.arange(n_(dur)) / SR; f = f1 + (f0 - f1) * np.exp(-t / drop); x = np.sin(2 * np.pi * np.cumsum(f) / SR)
    x = decay(x, t60 or dur * 1.2); return fade_out(fade_in(sat(x, drive), 0.0008), dur * 0.3)

def specnoise(rng, dur, fn, nfft=512, hop=64):
    """Noise shaped by fn(t, f) -> magnitude (t in s, f in Hz; broadcast arrays)."""
    N = n_(dur) + nfft; w = rng.standard_normal(N); f, t, Z = signal.stft(w, SR, nperseg=nfft, noverlap=nfft - hop)
    Z *= fn(np.maximum(0, t[None, :]), np.maximum(f[:, None], 20)); _, y = signal.istft(Z, SR, nperseg=nfft, noverlap=nfft - hop)
    return y[:n_(dur)]
def band(f, fc, oct_): return np.exp(-0.5 * (np.log2(f / fc) / oct_) ** 2)
def zip_(rng, dur, f0, f1, width=0.7, curve=1.0):
    """Falling/rising noise band: the 'shhk' of an edge going through something."""
    return norm(specnoise(rng, dur, lambda t, f: band(f, f0 * (f1 / f0) ** (np.clip(t / dur, 0, 1) ** curve), width) * (np.clip(1 - t / dur, 0, 1) ** 1.3), 256, 32))
def whoosh(rng, dur, peak, fc, rise=2.2, fall=1.4, width=0.9, sweep=2.5, sharp=1.0):
    """Air displaced by a moving body: loudness and pitch both follow speed, slightly past the peak."""
    def v(t):
        a = np.clip(t / peak, 0, 1) ** rise; b = np.clip(1 - (t - peak) / (dur - peak), 0, 1) ** fall; return np.where(t < peak, a, b)
    return norm(specnoise(rng, dur, lambda t, f: band(f, fc * (sweep ** (v(t) - 1)), width) * v(t) ** sharp, 512, 64))
def modal(freqs, t60s, amps, dur, rng, strike=0.0004, bend=0.0):
    t = np.arange(n_(dur)) / SR; y = np.zeros(len(t))
    for f, d, a in zip(freqs, t60s, amps):
        if f > 19000: continue
        fb = f * (1 + bend * np.exp(-t / 0.05)) if bend else f
        ph = 2 * np.pi * (np.cumsum(fb) / SR if bend else f * t)
        y += a * np.sin(ph + rng.uniform(0, 6.28)) * 10 ** (-3 * t / d)
    return fade_in(y, strike)
BEAM = np.array([1, 2.757, 5.404, 8.933, 13.344, 18.64, 24.81, 31.87, 39.8])
def steel(rng, f1=210, dur=1.4, t60=1.3, bright=0.5, beat=0.004, extra=10, lo=0):
    """Huge blade: free-free beam modes (split pairs, so they beat) plus a cloud of plate modes."""
    f = f1 * BEAM * rng.uniform(0.985, 1.015, 9); k = np.arange(9)
    F = np.concatenate([f, f * (1 + beat * rng.uniform(0.5, 1.5, 9)), rng.uniform(1800, 11000, extra)])
    A = np.concatenate([np.exp(-((k - 3.2) / 2.6) ** 2)] * 2 + [rng.uniform(0.1, 0.5, extra)]) * np.where(F > 3000, bright * 2, 1)
    D = t60 * np.clip((1500 / F) ** 0.35, 0.25, 1.6) * rng.uniform(0.7, 1.3, len(F))
    y = modal(F, D, A, dur, rng); return norm(HP(y, lo) if lo else y)

def bubble(rng, f, dur=None):
    d = dur or rng.uniform(0.02, 0.06); t = np.arange(n_(d * 2.2)) / SR; fr = f * (1 + rng.uniform(0.05, 0.45) * t / d)
    return fade_in(np.sin(2 * np.pi * np.cumsum(fr) / SR) * np.exp(-t / d * 3), 0.001)
def drips(rng, dur, count, f=(350, 1600), shape=1.5):
    y = np.zeros(n_(dur + 0.2))
    for _ in range(count):
        b = bubble(rng, np.exp(rng.uniform(*np.log(f)))) * rng.uniform(0.2, 1) ; i = n_(dur * rng.random() ** shape); y[i:i + len(b)] += b[:len(y) - i]
    return norm(y)
def grains(rng, srcs, dur, count, size=(0.015, 0.07), rate=(0.7, 1.5), shape=1.6, hp=0):
    """Wet granular spray: windowed shards of recordings thrown over time, dense at the front."""
    y = np.zeros(n_(dur + 0.25))
    for _ in range(count):
        x = srcs[rng.integers(len(srcs))]; g = n_(rng.uniform(*size) * 1.5)
        if len(x) <= g + 10: continue
        a = rng.integers(0, len(x) - g); s = pitch(x[a:a + g], np.exp(rng.uniform(*np.log(rate))))
        s = fade_out(fade_in(s, 0.0015), len(s) / SR * 0.7); u = rng.random() ** shape; i = n_(dur * u)
        s = norm(s) * rng.uniform(0.25, 1) * (1 - 0.75 * u); y[i:i + len(s)] += s[:len(y) - i]
    return norm(HP(y, hp) if hp else y)
def crackle(rng, dur, count, f=(1200, 7000), shape=1.5, t=0.0025):
    """Gristle: a shower of tiny resonant snaps."""
    y = np.zeros(n_(dur + 0.05))
    for _ in range(count):
        tt = np.arange(n_(0.018)) / SR; fr = np.exp(rng.uniform(*np.log(f))); s = np.exp(-tt / t / rng.uniform(0.5, 2)) * (np.sin(2 * np.pi * fr * tt) + 0.5 * rng.standard_normal(len(tt)))
        i = n_(dur * rng.random() ** shape); y[i:i + len(s)] += s[:len(y) - i] * rng.uniform(0.15, 1) ** 2
    return norm(y)
def room(x, rng, t60=0.5, wet=-14, pre=0.008, lo=250, hi=6000, tail=None):
    d = tail or t60; ir = BP(rng.standard_normal(n_(d)), lo, hi); ir = decay(ir, t60); ir /= np.sqrt((ir ** 2).sum())
    w = signal.fftconvolve(x, ir); y = np.zeros(len(w) + n_(pre)); y[:len(x)] += x; y[n_(pre):] += w * db(wet); return y
def comb(x, f, fb=0.7, mixd=0.7):
    d = int(SR / f); a = np.zeros(d + 1); a[0] = 1; a[d] = -fb; y = signal.lfilter([1], a, x); return x * (1 - mixd) + y * mixd * (1 - fb * 0.5)
def ring(x, f): return x * np.sin(2 * np.pi * f * np.arange(len(x)) / SR)
def formants(x, fs, bw=0.12):
    return sum(g * BP(x, f * (1 - bw), f * (1 + bw), 1) for f, g in fs)
VOW = dict(ah=[(700, 1), (1150, .7), (2600, .35), (3400, .2)], oh=[(450, 1), (800, .6), (2500, .15)], oo=[(310, 1), (700, .3), (2300, .08)], ee=[(300, .8), (2200, .7), (3000, .5)], eh=[(530, 1), (1800, .6), (2500, .35)])
def voice(rng, dur, f0, vow='oh', vow2=None, breath=0.25, jitter=0.02, rough=0.0, curve=None, vib=0.0):
    """Hollow throat: jittered pulse train + breath through moving formants. f0 may be a function of t/dur."""
    n = n_(dur); u = np.arange(n) / n; f = (f0(u) if callable(f0) else np.full(n, float(f0)))
    j = LP(rng.standard_normal(n), 25); j /= j.std() + 1e-9; f = f * (1 + jitter * j + vib * np.sin(2 * np.pi * 5.3 * np.arange(n) / SR))
    ph = np.cumsum(f) / SR; s = 2 * (ph % 1) - 1; s = s - LP(s, 90)
    if rough: s *= 1 + rough * np.sign(np.sin(2 * np.pi * ph * 0.5)) * (0.6 + 0.4 * j.clip(-1, 1))
    s = s + breath * rng.standard_normal(n); a = formants(s, VOW[vow])
    if vow2: a = a * (1 - u) + formants(s, VOW[vow2]) * u
    return norm(fade_out(fade_in(a * (curve(u) if curve else 1), 0.008), 0.08))
def choir(rng, dur, freqs, vow='ah', vow2=None, voices=4, air=0.12):
    y = 0
    for f in freqs:
        for _ in range(voices): y = y + voice(rng, dur, f * 2 ** (rng.normal(0, 9) / 1200), vow, vow2, air, 0.004, vib=rng.uniform(.002, .007)) * rng.uniform(.6, 1)
    return norm(y)
def guitar(rng, notes, dur, drive=9, palm=0.0, t60=3.0):
    """Distorted power chord: plucked strings -> HP -> two tanh stages -> cabinet."""
    n = n_(dur); y = np.zeros(n)
    for f in notes:
        for det in (0.9985, 1.0015):
            N = SR / (f * det); d = int(N); ex = LP(rng.uniform(-1, 1, d), 5500); x = np.zeros(n); x[:d] = ex
            fb = 10 ** (-3 * (d / SR) / (t60 * (1 - 0.93 * palm))); a = np.zeros(d + 2); a[0] = 1; fr = N - d; s = 0.5 - 0.35 * (1 - palm)
            a[d] = -fb * (1 - s) ; a[d + 1] = -fb * s; y += signal.lfilter([1], a, x)
    y = HP(norm(y), 110); y = np.tanh(y * drive); y = peq(y, 750, -3, 0.8); y = np.tanh(HP(y, 90) * 2.5)
    y = LP(y, 4800, 4); y = peq(peq(peq(y, 110, 5, 1), 2600, 5, 1.2), 400, -4, 0.8); return norm(fade_out(y, 0.08))
def circ(x, L):
    """Fold anything past L back to the start, so the result is exactly L-periodic."""
    y = np.zeros(L)
    for i in range(0, len(x), L): c = x[i:i + L]; y[:len(c)] += c
    return y
def loopx(x, L, xf):
    """Equal-power crossfade loop of exactly L samples."""
    y = x[:L].copy(); k = xf; r = np.linspace(0, np.pi / 2, k); y[:k] = x[:k] * np.sin(r) + x[L:L + k] * np.cos(r); return y
def circnoise(rng, L, fn):
    """Exactly periodic shaped noise."""
    X = np.fft.rfft(rng.standard_normal(L)); return norm(np.fft.irfft(X * fn(np.maximum(np.fft.rfftfreq(L, 1 / SR), 1)), L))

def master(x, drive=1.25, peak=-1.0, hp=28, tail=0.05, th=-62, amt=0.4, maxd=None, sharp=True):
    """Shared finishing chain: clean lows, lift the attack, clip softly, trim the dead tail."""
    x = HP(x - x.mean(), hp); x = punch(x, amt) if amt else x
    if drive > 1: x = sat(x, drive)
    if sharp: x = x[onset(x, 0.03):]
    if maxd: x = x[:n_(maxd)]
    e = env(norm(x), 0.001, 0.02); k = np.where(20 * np.log10(e + 1e-9) > th)[0]; x = x[:k[-1] + 1] if len(k) else x
    x = fade_out(x, min(tail, len(x) / SR * 0.5)); x = fade_in(x, 0.0003); return norm(x - 0, db(peak))
@functools.lru_cache(maxsize=60)
def _hits(slug, pat, gap):
    x = raw(slug, pat); h = 128; n = len(x) // h; e = np.abs(x[:n * h]).reshape(n, h).max(1); on = []; ref = e.max()
    for i in range(4, n):
        if e[i] > .035 * ref and e[i] > 3 * e[max(0, i - 6):i - 1].min() and (not on or i - on[-1] > gap * SR / h): on.append(i)
    out = []
    for k, i in enumerate(on):
        b = on[k + 1] * h - 400 if k + 1 < len(on) else len(x); s = x[max(0, i * h - 300):b]
        if len(s) > .25 * SR: out.append((np.abs(s).max() * min(1, len(s) / SR / .8), fade_out(s, .08)))
    return [norm(s) for p, s in sorted(out, key=lambda q: -q[0])]
def H(slug, pat, k=0, rate=1.0, hp=0, lp=0, dur=None, gap=.1):
    """k-th best single hit out of a long multi-hit recording."""
    USED.add(slug); q = _hits(slug, pat, gap); x = q[k % len(q)]; x = x[onset(x):]
    if rate != 1: x = pitch(x, rate)
    if dur: x = x[:n_(dur)]
    if hp: x = HP(x, hp)
    if lp: x = LP(x, lp)
    return norm(fade_out(x, min(.06, len(x) / SR * .3)))
BANDS = [(20, 150), (150, 600), (600, 2500), (2500, 6000), (6000, 18000)]
def shares(x, win=.25):
    y = x[:n_(win)] if win else x; X = np.abs(np.fft.rfft(y)) ** 2; f = np.fft.rfftfreq(len(y), 1 / SR)
    b = np.array([X[(f >= a) & (f < c)].sum() for a, c in BANDS]) + 1e-12; return b / b.sum()
def balance(x, target, win=.25, strength=.85, lim=11):
    """Steer the five-band energy split toward target (percent) with minimum-phase shelves and bells."""
    t = np.array(target, float); t /= t.sum(); tot = np.zeros(5); y = x
    for _ in range(4):
        g = 10 * np.log10(t / shares(y, win)) * strength * .6; tot = np.clip(tot + g, -lim, lim); tot -= np.median(tot) * .5
        y = shelf(x, 150, tot[0] - tot[1], False); y = shelf(y, 6000, tot[4] - tot[3]); y = peq(y, 300, tot[1], .7); y = peq(y, 1250, tot[2], .65); y = peq(y, 4200, tot[3], .8)
        y = y * 1.0
    return norm(y)
