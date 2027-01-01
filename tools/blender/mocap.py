# Turns recorded human motion into the few channels the rigs need, and writes assets/models/moves.json
# python tools/blender/mocap.py <folder with CMU .fbx files>   (source and terms: docs/CREDITS.md)
import bpy, sys, os, json, pickle, numpy as np
D = sys.argv[1]
# name: (clip, first, end of wind-up, impact, last)
CUTS = {'diag': ('02_07', 194, 210, 225, 240), 'back': ('02_07', 331, 357, 369, 383), 'rise': ('02_07', 289, 298, 312, 324), 'over': ('02_07', 253, 264, 284, 296), 'deep': ('02_07', 431, 440, 463, 481), 'guard': ('02_07', 536, 541, 552, 561), 'pound': ('80_49', 126, 139, 150, 219), 'heavy': ('17_08', 190, 0, 0, 290), 'run': ('09_01', 4, 0, 0, 999)}
def load(n):
    f = os.path.join(D, n + '.fbx'); c = f + '.pkl'
    if os.path.exists(c): return (lambda d: {**d['J'], **{k + '_': v for k, v in d['T'].items()}})(pickle.load(open(c, 'rb')))
    bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); a = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]; r = a.animation_data.action.frame_range; J = {b.name: [] for b in a.pose.bones}; T = {b.name: [] for b in a.pose.bones}
    for k in range(int(r[0]), int(r[1]) + 1): bpy.context.scene.frame_set(k); [(J[b.name].append((a.matrix_world @ b.head)[:]), T[b.name].append((a.matrix_world @ b.tail)[:])) for b in a.pose.bones]
    J = {k: np.array(v) for k, v in J.items()}; T = {k: np.array(v) for k, v in T.items()}; pickle.dump({'J': J, 'T': T}, open(c, 'wb')); return {**J, **{k + '_': v for k, v in T.items()}}
def smooth(x, k=1):
    for _ in range(k): x = np.concatenate([x[:1], (x[:-2] + 2 * x[1:-1] + x[2:]) / 4, x[-1:]])
    return x
nm = lambda v: v / (np.linalg.norm(v, axis=-1, keepdims=True) + 1e-9)
out = {}
for name, (clip, a, b, c, e) in CUTS.items():
    J = {k: smooth(v) for k, v in load(clip).items()}; e = min(e, len(J['hip']) - 2); hip0 = np.percentile(J['hip'][:, 2], 90); s = .93 / hip0; R = (J['rThigh'] - J['lThigh'])[a:e + 1]; R[:, 2] = 0; r = nm(nm(R).mean(0)); up = np.array([0, 0, 1.]); f = np.cross(up, r)  # forward: right is r, up is up
    if np.dot(np.cross(r, f), up) < 0: f = -f
    if name == 'heavy': h = nm(R); w = np.hanning(61)[:, None]; P = np.pad(h, ((30, 30), (0, 0)), mode='edge'); r = nm(np.stack([(P[i:i + 61] * w).sum(0) for i in range(len(h))])); f = np.cross(up, r)  # he walks in a circle: follow him
    hip = J['hip'] * np.array([1, 1, 0]); dot = lambda v, q: (v * q).sum(-1); L = lambda k: np.stack([dot((J[k] - hip)[a:e + 1], r), J[k][a:e + 1, 2], -dot((J[k] - hip)[a:e + 1], f)], -1) * s
    G = {k: L(k) for k in ('hip', 'neck', 'rShldr', 'lShldr', 'rForeArm', 'lForeArm', 'rHand', 'lHand', 'rMid1', 'lMid1', 'rIndex1', 'rPinky1', 'rFoot', 'lFoot', 'rThigh', 'lThigh', 'rFoot_', 'lFoot_')}
    y = nm(G['neck'] - G['hip']); x = G['rShldr'] - G['lShldr']; x = nm(x - y * (x * y).sum(-1, keepdims=True)); z = np.cross(x, y); rx = np.arcsin(np.clip(-z[:, 1], -1, 1)); ry = np.arctan2(z[:, 0], z[:, 2]); rz = np.arctan2(x[:, 1], y[:, 1])
    hand = lambda q: G[q + 'Hand'] + .6 * (G[q + 'Mid1'] - G[q + 'Hand']); knuckle = nm(G['rIndex1'] - G['rPinky1']); fing = nm(G['rMid1'] - G['rHand']); sd = nm(knuckle + .5 * fing); ank = min(G['rFoot'][:, 1].min(), G['lFoot'][:, 1].min()); foot = lambda q: np.stack([G[q + 'Foot'][:, 0], np.maximum(0, G[q + 'Foot'][:, 1] - ank), G[q + 'Foot'][:, 2]], -1)
    toe = lambda q: (lambda w: np.arctan2(w[:, 1], -w[:, 2]))(G[q + 'Foot_'] - G[q + 'Foot'])
    ch = np.concatenate([np.stack([G['hip'][:, 1], -rx, ry, rz], -1), hand('l'), hand('r'), G['lForeArm'], G['rForeArm'], foot('l'), foot('r'), sd, np.stack([toe('l'), toe('r')], -1)], -1); k = [0, b - a, c - a, e - a]
    if name == 'run': ch = ch[7:31]; ch = ch - np.linspace(0, 1, len(ch))[:, None] * (ch[-1] - ch[0]); k = [0, 0, 0, len(ch) - 1]; ch[:, 25:] -= np.percentile(ch[:, 25:], 60); print('toe', np.round(ch[:, 26], 2).tolist(), 'lean', np.round(ch[:, 1], 2).tolist(), 'twist', np.round(ch[:, 2], 2).tolist())  # from right heel to right heel
    if name == 'heavy':  # one cycle, from right toe-off to right toe-off
        q = ch[:, 21]; m = [i for i in range(3, len(q) - 3) if q[i] == q[i - 3:i + 4].max()]; m = [i for n, i in enumerate(m) if n == 0 or i - m[n - 1] > 15]; i, j = m[0], m[1]; ch = ch[i:j + 1]; w = np.linspace(0, 1, len(ch))[:, None]; ch = ch - w * (ch[-1] - ch[0]); k = [0, 0, 0, len(ch) - 1]; print('cycle', i + a, j + a)
    out[name] = {'k': k, 'n': len(ch), 'd': np.round(ch * 1000).astype(int).ravel().tolist()}; print(name, len(ch), 'hip', np.round([ch[:, 0].min(), ch[:, 0].max()], 2), 'lean', np.round(np.degrees([ch[:, 1].min(), ch[:, 1].max()])), 'twist', np.round(np.degrees([ch[:, 2].min(), ch[:, 2].max()])), 'grip gap', round(float(np.median(np.linalg.norm(hand('l') - hand('r'), axis=-1))), 2))
json.dump(out, open('assets/models/moves.json', 'w'), separators=(',', ':')); print(os.path.getsize('assets/models/moves.json'), 'bytes')
