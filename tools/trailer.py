#!/usr/bin/env python3
"""Cuts the trailer from recorded takes. usage: python tools/trailer.py edit.json out.mp4
edit.json: {takes_dir, music, music_from, music_gain, segs:[{take, a, b, cap?, cap_at?, cap_len?, sfx?}], end:{img, secs}}"""
import json, subprocess, sys, os, tempfile
import numpy as np, soundfile as sf
from concurrent.futures import ThreadPoolExecutor
E = json.load(open(sys.argv[1])); out = sys.argv[2]; D = E['takes_dir']; R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); W, H = E.get('size', [1280, 720]); SR = 44100
T = tempfile.mkdtemp(dir=D); run = lambda *a: subprocess.run(a, check=True, capture_output=True)
caps = {s['cap']: f'{T}/c{i}.png' for i, s in enumerate(E['segs']) if s.get('cap')}
js = "import{createRequire}from'module';import fs from'fs';import{execSync}from'child_process';const{chromium}=createRequire('/')(execSync('npm root -g').toString().trim()+'/playwright');const C=JSON.parse(process.argv[2]);const f='data:font/woff2;base64,'+fs.readFileSync('assets/fonts/grenze-gotisch-latin-800-normal.woff2').toString('base64');const b=await chromium.launch();const p=await b.newPage({viewport:{width:%d,height:%d}});for(const[t,o]of Object.entries(C)){const big=t[0]==='!';await p.setContent(`<style>@font-face{font-family:P;src:url(${f})}body{margin:0;background:transparent}div{position:absolute;left:0;right:0;${big?'bottom:5%%':'bottom:13%%'};text-align:center;font:400 ${big?23:11}vh/.95 P;color:#fff6ee;-webkit-text-stroke:${big?3:1.7}vh #0a090c;paint-order:stroke fill}b{font-weight:400;color:${big?'#ff1028':'#fff6ee'}}</style><div>${t.replace('!','')}</div>`);await p.evaluate(()=>document.fonts.ready);await p.waitForTimeout(80);await p.screenshot({path:o,omitBackground:true});}await b.close();" % (W, H)
open(f'{T}/c.mjs', 'w').write(js); run('node', f'{T}/c.mjs', json.dumps(caps))
parts = []; jobs = []; CRF = str(E.get('crf', 19)); total = sum(s['b'] - s['a'] for s in E['segs']) + E['end']['secs']; mix = np.zeros((int(total * SR) + SR, 2)); t = 0
for i, s in enumerate(E['segs']):
    n = s['b'] - s['a']; d = f"{D}/{s['take']}"; o = f'{T}/s{i}.mp4'; a0 = round(s['a'] * 60); cmd = ['ffmpeg', '-v', 'error', '-y', '-framerate', '60', '-start_number', str(a0), '-i', f'{d}/%05d.jpg']
    vf = f'[0:v]scale={W}:{H}:flags=lanczos,setsar=1[v]'
    if s.get('cap'):
        ca, cl = s.get('cap_at', .25), s.get('cap_len', n - .5); cmd += ['-loop', '1', '-framerate', '60', '-i', caps[s['cap']]]; vf = f"[0:v]scale={W}:{H}:flags=lanczos,setsar=1[q];[1:v]format=rgba[c];[q][c]overlay=0:0:enable='between(t,{ca},{ca + cl})'[v]"
    jobs.append((*cmd, '-filter_complex', vf, '-map', '[v]', '-t', f'{n}', '-r', '60', '-c:v', 'libx264', '-preset', 'faster', '-crf', CRF, '-g', '60', '-pix_fmt', 'yuv420p', o)); parts.append(o)
    wav = f'{d}/sfx.wav'; lj = json.load(open(f'{d}/log.json')); lg = [e for e in lj['log'] if not str(e.get('type', '')).startswith('music')]; json.dump(lg, open(f'{d}/sfx.json', 'w')); os.path.exists(wav) and os.path.getmtime(wav) > os.path.getmtime(f'{d}/log.json') or run(sys.executable, f'{R}/tools/audio/mixdown.py', f'{d}/sfx.json', wav, '--duration', str(lj['duration'] + .6), '--t0', '0', '--no-music'); x, sr = sf.read(wav); x = x[int(s['a'] * sr):int((s['b'] + .35) * sr)]
    f = int(.006 * sr); x[:f] *= np.linspace(0, 1, f)[:, None]; g = int(.35 * sr); x[-g:] *= np.linspace(1, 0, g)[:, None]; p = int(t * SR); mix[p:p + len(x)] += x[:len(mix) - p] * s.get('sfx', 1); t += n
e = E['end']; jobs.append(('ffmpeg', '-v', 'error', '-y', '-loop', '1', '-framerate', '60', '-i', f"{R}/{e['img']}", '-t', str(e['secs']), '-vf', f"scale={W * 2}:{H * 2},zoompan=z='1.10-0.0006*on':x='iw/2-iw/zoom/2':y='ih/2-ih/zoom/2':d=1:s={W}x{H}:fps=60,setsar=1", '-r', '60', '-c:v', 'libx264', '-preset', 'faster', '-crf', CRF, '-g', '60', '-pix_fmt', 'yuv420p', f'{T}/end.mp4')); parts.append(f'{T}/end.mp4')
with ThreadPoolExecutor(3) as ex: list(ex.map(lambda j: run(*j), jobs))
run('ffmpeg', '-v', 'error', '-y', '-ss', str(E['music_from']), '-i', f"{R}/{E['music']}", '-t', str(total), '-ar', str(SR), '-ac', '2', f'{T}/m.wav'); m, _ = sf.read(f'{T}/m.wav'); env = np.sqrt(np.convolve((mix[:len(m)] ** 2).mean(1), np.ones(1500) / 1500, 'same')); duck = 1 - .45 * np.clip(env / .25, 0, 1); k = int(1.2 * SR); m[-k:] *= np.linspace(1, 0, k)[:, None]; mix[:len(m)] += m * E['music_gain'] * duck[:, None]
mix = mix[:int(total * SR)]; mix = np.tanh(mix * 1.15); mix *= .76 / np.abs(mix).max(); sf.write(f'{T}/a.wav', mix, SR); open(f'{T}/l.txt', 'w').write(''.join(f"file '{p}'\n" for p in parts))
run('ffmpeg', '-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', f'{T}/l.txt', '-i', f'{T}/a.wav', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-movflags', '+faststart', '-shortest', out)
un = sum(s['b'] - s['a'] for s in E['segs'] if not s.get('staged')); print(f'{out}: {total:.1f}s (limit 60) | plain bot-played gameplay {un:.1f}s (needs 30) |', round(os.path.getsize(out) / 1e6, 1), 'MB')
