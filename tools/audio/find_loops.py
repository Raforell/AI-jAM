#!/usr/bin/env python3
"""Find bar-aligned loop points: the longest k-bar jump whose surroundings sound most alike.
usage: find_loops.py file.mp3:BPM ..."""
import sys, subprocess
import numpy as np
from scipy import signal
SR, HOP = 44100, 441
def load(p):
    r = subprocess.run(['ffmpeg', '-v', 'error', '-i', p, '-ac', '2', '-ar', '44100', '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(r, np.float32).reshape(-1, 2).astype(float)
for a in sys.argv[1:]:
    p, bpm = a.rsplit(':', 1); bpm = float(bpm); X = load(p); x = X.mean(1)
    f, t, Z = signal.stft(x, SR, nperseg=2048, noverlap=2048 - HOP, boundary=None); ed = np.geomspace(40, 14000, 49)
    M = np.stack([np.log1p(300 * np.abs(Z[(f >= u) & (f < max(v, u + 22))]).mean(0)) for u, v in zip(ed[:-1], ed[1:])]); fl = np.maximum(0, np.diff(M, axis=1, prepend=0)); low = fl[:12].sum(0)
    F = np.concatenate([M - M.mean(1, keepdims=True), fl * 2]); F /= F.std(); bar = 240 / bpm; n = F.shape[1]
    fr = lambda s: int(round((s - 1024 / SR) * SR / HOP))
    # downbeat phase: the 16th offset whose bar comb collects the most low-end onset energy
    ph = max((np.mean([low[fr(o + k * bar) - 1:fr(o + k * bar) + 2].max() for k in range(1, int(n * HOP / SR / bar) - 1)]), o) for o in np.arange(0, bar, .005))[1]
    w = int(2 * bar * SR / HOP); res = []; rms = np.array([np.sqrt((x[max(0, i * HOP - SR // 2):i * HOP + SR // 2] ** 2).mean()) for i in range(n)]); med = np.median(rms)
    for i in range(1, int(50 / bar)):
        s = ph + i * bar; A = F[:, max(0, fr(s) - w):fr(s) + w]
        for k in range(8, int((n * HOP / SR - s) / bar), 4):
            e = s + k * bar
            if fr(e) + w >= n or fr(s) - w < 0 or rms[fr(e) - w:fr(e)].min() < .55 * med: continue
            B = F[:, fr(e) - w:fr(e) + w]; c = (A * B).sum() / np.sqrt((A ** 2).sum() * (B ** 2).sum()); res.append((c + .0012 * k * bar / 10 + .0, c, s, e, k))
    res.sort(reverse=True); print(p, 'bar', round(bar, 4), 'phase', round(ph, 3)); best = [r for r in res if r[3] - r[2] > 60][:6]
    for sc, c, s, e, k in best:
        # sample-accurate alignment of the jump
        i, j, q, m = int(s * SR), int(e * SR), int(.35 * SR), int(.03 * SR); u = x[i - q:i + q]; v = x[j - q - m:j + q + m]; cc = signal.fftconvolve(v, u[::-1], 'valid'); en = np.sqrt(np.convolve(v ** 2, np.ones(len(u)), 'valid') * (u ** 2).sum()); d = int(np.argmax(cc / en)) - m
        print(f'  sim {c:.3f} wavecorr {(cc / en).max():.3f} start {s:.4f} end {e + d / SR:.4f} bars {k} len {e - s:.1f}s shift {d / SR * 1000:.1f}ms')
