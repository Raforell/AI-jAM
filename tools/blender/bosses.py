# Sculpts the three kings and writes assets/models/bosses.bin.  python tools/blender/bosses.py   (needs: bpy, numpy, scikit-image)
# Shapes are distance fields (so every part is one closed skin, which the slicer needs), meshed, then decimated and edge-split by Blender.
import bpy, json, struct, sys, numpy as np
from skimage.measure import marching_cubes
W, W2, BK, BN, IR, IR2, RD, DR, WH = 0xf3f0ea, 0xd9d4ca, 0x0b0b0e, 0xe9dfca, 0x3c3e46, 0x777b86, 0xa80016, 0x4a0008, 0xffffff
OUT = []
v = lambda *a: np.array(a, float)
class F:  # a field: distance + colour id
    def __init__(s, d, c): s.d, s.c = d, c
class Sculpt:
    def __init__(s, lo, hi, h): s.h = h; s.lo = np.array(lo, float); n = np.ceil((np.array(hi) - s.lo) / h).astype(int) + 1; s.P = np.stack(np.meshgrid(*[s.lo[i] + np.arange(n[i]) * h for i in range(3)], indexing='ij'), -1); s.x, s.y, s.z = s.P[..., 0], s.P[..., 1], s.P[..., 2]; s.f = None; s.col = None
    def ell(s, c, r): q = (s.P - v(*c)) / v(*r); k = np.linalg.norm(q, axis=-1); g = np.linalg.norm(q / v(*r), axis=-1) + 1e-9; return k * (k - 1) / g
    def cap(s, a, b, r0, r1=None): a, b = v(*a), v(*b); r1 = r0 if r1 is None else r1; d = b - a; t = np.clip(((s.P - a) @ d) / (d @ d), 0, 1); return np.linalg.norm(s.P - a - t[..., None] * d, axis=-1) - (r0 + (r1 - r0) * t)
    def box(s, c, b, r=.01, ry=0, rz=0, rx=0):
        q = s.P - v(*c)
        for an, (i, j) in ((ry, (2, 0)), (rx, (1, 2)), (rz, (0, 1))):
            if an: co, si = np.cos(an), np.sin(an); a, e = q[..., i].copy(), q[..., j].copy(); q = q.copy(); q[..., i] = co * a + si * e; q[..., j] = -si * a + co * e
        q = np.abs(q) - v(*b) + r; return np.linalg.norm(np.maximum(q, 0), axis=-1) + np.minimum(q.max(-1), 0) - r
    def tor(s, c, R, r, sc=(1, 1)): q = s.P - v(*c); return np.hypot(np.hypot(q[..., 0] / sc[0], q[..., 1] / sc[1]) - R, q[..., 2]) - r
    def cone(s, a, d, r, L): d = v(*d); d /= np.linalg.norm(d); a = v(*a) - d * L * .12; return s.cap(a, a + d * L * 1.1, r, .002)
    def add(s, d, c, k=.03):  # smooth union
        if s.f is None: s.f = d; s.col = np.full(d.shape, c); return s
        s.col = np.where(d < s.f, c, s.col); h = np.clip(.5 + .5 * (s.f - d) / max(k, 1e-6), 0, 1); s.f = s.f * (1 - h) + d * h - k * h * (1 - h); return s
    def sub(s, d, c=None, k=.01): # carve, colour the wound
        if c is not None: s.col = np.where(-d > s.f - .012, c, s.col)
        h = np.clip(.5 - .5 * (s.f + d) / max(k, 1e-6), 0, 1); s.f = s.f * (1 - h) - d * h + k * h * (1 - h); return s
    def bump(s, a): s.f = s.f + a; return s
    def paint(s, m, c): s.col = np.where(m, c, s.col); return s
def emit(name, s, tris=900, angle=38):
    f = np.pad(s.f, 1, constant_values=1.); V, T, _, _ = marching_cubes(f, 0.); V = (V - 1) * s.h + s.lo; idx = np.clip(np.round((V - s.lo) / s.h).astype(int), 0, np.array(s.f.shape) - 1)
    me = bpy.data.meshes.new(name); me.from_pydata(V.tolist(), [], T[:, ::-1].tolist()); ob = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(ob); bpy.context.view_layer.objects.active = ob
    m = ob.modifiers.new('sm', 'SMOOTH'); m.factor = .5; m.iterations = 2; m = ob.modifiers.new('dec', 'DECIMATE'); m.ratio = min(1, tris / len(T)); m.use_collapse_triangulate = True
    dg = bpy.context.evaluated_depsgraph_get(); e = ob.evaluated_get(dg).to_mesh(); e.calc_loop_triangles(); co = np.array([q.co[:] for q in e.vertices]); tr = np.array([t.vertices[:] for t in e.loop_triangles]); n = np.cross(co[tr[:, 1]] - co[tr[:, 0]], co[tr[:, 2]] - co[tr[:, 0]]); ar = np.linalg.norm(n, axis=1) + 1e-12; fn = n / ar[:, None]
    vol = np.einsum('ij,ij->i', co[tr[:, 0]], np.cross(co[tr[:, 1]], co[tr[:, 2]])).sum()
    if vol < 0: tr = tr[:, [0, 2, 1]]; fn = -fn
    by = [[] for _ in co]; [by[i].append(k) for k, t in enumerate(tr) for i in t]; ca = np.cos(np.radians(angle)); N = np.zeros((len(tr), 3, 3))
    for k, t in enumerate(tr):
        for j, i in enumerate(t): w = [q for q in by[i] if fn[q] @ fn[k] > ca]; q = (fn[w] * ar[w][:, None]).sum(0); N[k, j] = q / (np.linalg.norm(q) + 1e-12)
    cen = co[tr].mean(1); ci = np.clip(np.round((cen - fn * s.h * .6 - s.lo) / s.h).astype(int), 0, np.array(s.f.shape) - 1); C = s.col[ci[:, 0], ci[:, 1], ci[:, 2]]
    OUT.append((name, co[tr].astype('<f4'), np.round(N * 127).astype('i1'), C)); bpy.data.objects.remove(ob); print(f'{name:10s} {len(T):7d} -> {len(tr)}')

def gorge():
    s = Sculpt((-.75, -.15, -.6), (.75, 1.0, .6), .016)  # torso: rolls of fat, a hump, no neck
    s.add(s.ell((0, .36, .04), (.5, .36, .38)), W); s.add(s.ell((0, .6, .15), (.42, .27, .3)), W, .1)
    for q in (-1, 1): s.add(s.ell((q * .43, .55, .02), (.23, .21, .22)), W, .08).add(s.ell((q * .2, .35, -.27), (.21, .17, .16)), W, .05); s.add(s.ell((q * .2, .28, -.41), (.035, .03, .03)), W2, .02)
    s.bump(.012 * np.sin(s.y * 46 + np.abs(s.x) * 5) * (s.z > -.05)); s.add(s.tor((0, .74, -.03), .17, .055, (1.1, .5)), W2, .05)
    for i in range(6): s.add(s.cone((0, .16 + i * .11, .37 - .9 * (i * .11 - .3) ** 2), (0, .5, 1), .045, .16), W2, .03)  # spine
    for x, y, z, rz, L in ((-.22, .78, .2, .35, .62), (.12, .84, .18, -.12, .74), (.33, .7, .2, -.5, .55)):  # swords of everyone who tried
        d = v(-np.sin(rz), np.cos(rz), .35); d /= np.linalg.norm(d); a = v(x, y, z) - d * .15; s.P.size
        if L: SW.append((a, d, L))
    emit('g_torso', s, 1500)
    for q, nm in ((-1, 'g_bl'), (1, 'g_br')):  # the belly is two doors of meat with rib teeth down the middle
        s = Sculpt((-.85, -.65, -1.0), (.85, .85, .5), .018); s.add(s.ell((0, .08, -.2), (.65, .62, .66)), W); s.add(s.ell((0, -.2, -.26), (.58, .36, .58)), W, .12); s.add(s.ell((q * .38, .0, .0), (.25, .34, .34)), W, .1); s.bump(.014 * np.sin(s.y * 24 + 1) * (np.abs(s.x) > .22))
        y = (s.y - .04) / .56; w = .15 * np.clip(1 - y * y, 0, 1); inner = s.ell((0, .05, -.2), (.5, .46, .5)); s.sub(inner, DR, .03); s.sub(np.maximum(np.abs(s.x) - w, s.z + .1), RD, .05)
        s.sub(q * s.x + .004, None, .001)
        for i in range(11):  # teeth grow from the lip, and cross
            yy = -.42 + i * .094; yn = (yy - .04) / .56; wx = .15 * max(0, 1 - yn * yn); zz = -.2 - .66 * np.sqrt(max(.02, 1 - ((yy - .02) / .66) ** 2)); s.add(s.cone((q * (wx + .03), yy + q * .022, zz + .035), (-q * 1, .1 * np.sin(i * 3), -.22), .042, .17 + .07 * ((i * 5) % 3)), BN, .008)
        emit(nm, s, 1500)
    s = Sculpt((-.62, -.6, -.85), (.62, .7, .35), .0185); s.add(s.ell((0, .06, -.2), (.5, .5, .5)), DR); s.bump(.016 * np.sin(np.arctan2(s.y - .06, s.x) * 9)); s.sub(s.ell((0, .08, -.72), (.3, .36, .42)), BK, .05)
    for R, zz, n, L in ((.33, -.6, 15, .24), (.24, -.42, 11, .2)):
        for i in range(n): a = i / n * 6.283 + R; s.add(s.cone((R * np.cos(a), .07 + R * 1.2 * np.sin(a), zz), (-np.cos(a), -np.sin(a), -.5), .036, L), BN, .01)
    s.add(s.cap((0, -.12, -.35), (.02, -.24, -.66), .11, .085), RD, .05).add(s.cap((.02, -.24, -.66), (.06, -.42, -.8), .085, .05), RD, .04); emit('g_gut', s, 1300)
    s = Sculpt((-.3, -.1, -.35), (.3, .5, .3), .0105)  # a tiny face that is still crying
    s.add(s.ell((0, .17, 0), (.16, .18, .17)), W).add(s.ell((0, .06, -.05), (.19, .12, .15)), W, .06); s.add(s.cap((-.11, .215, -.13), (.11, .215, -.13), .03), W, .03)
    for q in (-1, 1): s.sub(s.ell((q * .065, .175, -.16), (.04, .022, .05)), BK, .015); s.add(s.ell((q * .1, .09, -.13), (.06, .06, .05)), W, .03); s.sub(s.cap((q * .065, .15, -.18), (q * .085, .05, -.19), .009), RD, .006)
    s.add(s.cone((0, .17, -.15), (0, -.4, -1), .03, .07), W2, .02); s.sub(s.ell((0, .055, -.2), (.06, .034, .07)), BK, .012); emit('g_head', s, 900)
    s = Sculpt((-.3, -.62, -.3), (.3, .25, .3), .0125); s.add(s.cap((0, .02, 0), (0, -.36, .02), .2, .15), W).add(s.ell((0, -.2, .09), (.17, .2, .13)), W, .06); s.bump(.01 * np.sin(s.y * 40)); emit('g_ua', s, 480)
    s = Sculpt((-.32, -1.0, -.34), (.32, .2, .3), .0135); s.add(s.cap((0, 0, 0), (0, -.38, 0), .15, .12), W).add(s.ell((0, -.16, .04), (.17, .2, .15)), W, .05); s.add(s.ell((0, -.52, -.01), (.17, .15, .11)), W, .05); s.add(s.tor((0, 0, 0), 9, .01), W)
    for i, (x, z) in enumerate(((-.12, -.03), (-.04, -.06), (.05, -.06), (.13, -.03))): s.add(s.cap((x, -.6, z), (x * 1.25, -.76, z - .05), .05, .042), W, .02); s.add(s.cone((x * 1.25, -.78, z - .05), (0, -1, -.35), .035, .13), BK, .006)
    s.add(s.cap((.13, -.48, -.06), (.2, -.62, -.14), .045, .035), W, .03); d = np.hypot(s.x, s.z); s.add(np.maximum(d - .155, np.abs(s.y + .38) - .045), IR, .004); emit('g_la', s, 900)
    s = Sculpt((-.32, -.6, -.32), (.32, .2, .32), .0135); s.add(s.cap((0, .02, 0), (0, -.38, 0), .235, .17), W).add(s.ell((0, -.12, .06), (.23, .22, .22)), W, .05); s.bump(.01 * np.sin(s.y * 38)); emit('g_ul', s, 480)
    s = Sculpt((-.3, -.62, -.45), (.3, .2, .3), .013); s.add(s.cap((0, 0, 0), (0, -.34, 0), .17, .135), W); s.add(s.ell((0, -.44, -.08), (.19, .1, .26)), W, .07); s.sub(s.y + .505, W2, .004)
    for i in range(4): x = (i - 1.5) * .085; s.add(s.ell((x, -.465, -.31 + abs(x) * .3), (.05, .045, .07)), W, .015); s.add(s.cone((x, -.455, -.36 + abs(x) * .3), (0, -.1, -1), .026, .07), BK, .005)
    emit('g_ll', s, 620)
    s = Sculpt((-.62, -.5, -.6), (.62, .3, .55), .0165); s.add(s.ell((0, 0, .02), (.5, .27, .42)), W); r = np.hypot(s.x / 1.15, s.z - .02); s.add(np.maximum(np.abs(r - .43) - .045, np.maximum(np.abs(s.y + .03) - .06, -s.z - .12)), IR, .01)
    for i in range(6): a = (1 if i % 2 else -1) * (1.25 + .42 * (i // 2)); x, z = np.sin(a) * .5, -np.cos(a) * .43; s.add(s.ell((x, -.16, z), (.075, .085, .07)), BN, .008); [s.sub(s.ell((x + e * .028 * np.cos(a), -.155, z - .06 * np.cos(a) + e * .028 * np.sin(a)), (.018, .02, .03)), BK, .004) for e in (-1, 1)]
    for i in range(9): a = (i / 8 - .5) * 1.5; s.add(s.box((np.sin(a) * .42, -.32, -np.cos(a) * .34), (.05, .15, .018), .008, ry=-a), W2, .006)
    emit('g_hips', s, 1100)

def throat():
    s = Sculpt((-.8, -.8, -.62), (.8, .8, .75), .018)  # one torso of the centipede: ribs, collarbones, a mouth where the throat was
    s.add(s.ell((0, .12, .02), (.5, .46, .34)), W).add(s.ell((0, -.42, .02), (.34, .26, .24)), W, .12); s.add(s.cap((-.55, .42, 0), (.55, .42, 0), .15), W, .1)
    for i in range(6):
        y = .28 - i * .115
        for q in (-1, 1): s.add(s.cap((q * .06, y, -.33 + .02 * i), (q * .34, y - .1, -.22 + .02 * i), .034), W2, .03); s.add(s.cap((q * .34, y - .1, -.22 + .02 * i), (q * .47, y - .04, .05), .03), W2, .03)
    s.sub(s.ell((0, .42, -.3), (.17, .2, .2)), BK, .03)
    for i in range(10): a = i / 10 * 6.283; s.add(s.cone((.155 * np.cos(a), .42 + .185 * np.sin(a), -.29), (-np.cos(a), -np.sin(a), -.45), .024, .12), BN, .006)
    for i in range(5): s.add(s.cone((0, -.45 + i * .23, .3), (0, .25, 1), .07, .34), IR, .02)
    emit('t_body', s, 1300)
    for q, nm in ((-1, 't_al'), (1, 't_ar')):  # elbow up, like a spider
        s = Sculpt((min(0, q * 1.75), -1.5, -.4), (max(0, q * 1.75), .9, .4), .022); s.add(s.cap((q * .42, .3, 0), (q * .98, .52, .04), .125, .085), W); s.add(s.cap((q * .98, .52, .04), (q * 1.22, -.55, -.04), .085, .055), W, .03); s.add(s.ell((q * 1.0, .55, .04), (.1, .1, .1)), W2, .03); s.add(s.ell((q * 1.24, -.66, -.05), (.09, .13, .065)), W, .03); s.add(s.cone((q * 1.0, .58, .08), (q * .3, .7, .5), .06, .24), IR, .01)
        for i in range(4): x = q * 1.24 + (i - 1.5) * .05; s.add(s.cap((x, -.74, -.05), (x + (i - 1.5) * .025, -.93, -.1), .03, .024), W, .01); s.add(s.cone((x + (i - 1.5) * .025, -.94, -.1), ((i - 1.5) * .1, -1, .05), .024, .34), BK, .005)
        emit(nm, s, 620)
    s = Sculpt((-1.0, -1.0, -.95), (1.0, 1.1, 1.0), .024)  # head: a skull with nothing in front but throat
    s.add(s.ell((0, .08, .18), (.72, .8, .74)), W).add(s.ell((0, .45, .1), (.5, .45, .5)), W, .15); s.sub(s.ell((0, 0, -.62), (.56, .6, .7)), DR, .05); s.sub(s.ell((0, 0, -.35), (.34, .36, .6)), BK, .04)
    for R, zz, n, L in ((.5, -.33, 16, .3), (.36, -.08, 12, .24)):
        for i in range(n): a = i / n * 6.283 + R; s.add(s.cone((R * np.cos(a), R * 1.06 * np.sin(a), zz), (-np.cos(a), -np.sin(a), -.55), .045, L), BN, .01)
    for i in range(4):
        for q in (-1, 1): x, y, z = q * (.3 + .1 * i), .62 - .13 * i, -.3 + .09 * i; s.add(s.ell((x, y, z + .03), (.1, .09, .09)), W2, .03); s.sub(s.ell((x + q * .02, y, z - .06), (.055, .055, .06)), BK, .01)
    for i in range(7): a = (i / 6 - .5) * 2.7; s.add(s.cone((np.sin(a) * .62, .12 + np.cos(a) * .7, .3), (np.sin(a), np.cos(a) * .9, .75), .1, .75 + .35 * np.cos(a)), IR, .02)
    emit('t_head', s, 1900)
    s = Sculpt((-.5, -.2, -1.35), (.5, .35, .2), .016)  # one petal of the jaw, hinged at the origin, growing toward -z
    u = np.clip(-s.z / 1.2, 0, 1); wd = .36 * np.sin(np.clip(u * 1.02, 0, 1) ** .7 * np.pi * .94 + .12) + .02; th = .07 * (1 - u * .6); yc = .16 * np.sin(u * 2.4); base = np.maximum(np.maximum(np.abs(s.x) - wd, np.abs(s.y - yc - .25 * s.x ** 2 / .13 * .3) - th), np.maximum(s.z - .02, -1.2 - s.z)); s.add(base * .7, W); s.paint((s.y < yc + .6 * s.x ** 2 - .005), RD)
    for i in range(9):
        uu = .14 + i * .095
        for q in (-1, 1): ww = .36 * np.sin(min(1, uu * 1.02) ** .7 * np.pi * .94 + .12); s.add(s.cone((q * (ww - .02), .16 * np.sin(uu * 2.4) + .1 * ww, -uu * 1.2), (q * .1, -1, -.25), .032, .2 - .008 * i), BN, .006)
    s.add(s.cone((0, .16 * np.sin(2.3), -1.15), (0, -.35, -1), .055, .26), IR, .01); s.add(s.cap((0, .07, 0), (0, .2, -.9), .045, .02), W2, .03); emit('t_petal', s, 850)

def white():
    WA = WH
    s = Sculpt((-.62, -.12, -.5), (.62, .95, .5), .0125)  # cuirass: pinched waist, keel, flutes, gorget
    t = np.clip(s.y / .62, 0, 1); rx = .2 + .2 * np.sin(np.clip(t * 1.15, 0, 1) * 1.57) ** 1.4; rz = .15 + .1 * np.sin(t * 2.4) ** 1; ang = np.arctan2(s.x, -s.z); d = (np.hypot(s.x / rx, s.z / rz) - 1) * np.minimum(rx, rz); d = np.maximum(d, np.maximum(-s.y - .02, s.y - .66 + .25 * np.abs(s.x))); s.add(d, WA); keel = .05 * np.clip(1 - np.abs(s.x) / .09, 0, 1) * (s.z < 0); s.bump(-keel); s.bump(.009 * np.cos(ang * 13) * (np.abs(ang) < 1.5) * np.clip(t * 2, 0, 1)); s.paint(np.abs(s.x) < .016, IR)
    for i in range(3): s.add(np.maximum(np.abs(np.hypot(s.x / (.235 - .005 * i), s.z / (.19 - .005 * i)) - 1) * .2 - .02, np.abs(s.y - .02 - i * .075) - .026), IR2 if i % 2 else WA, .003)
    r = np.hypot(s.x, s.z); s.add(np.maximum(np.abs(r - .145 - .25 * (s.y - .6)) - .018, np.abs(s.y - .7) - .09), IR2, .01); s.add(s.cap((0, .5, 0), (0, .74, 0), .09), BK, .01)
    for q in (-1, 1):
        for i in range(4): cx, cy = q * (.37 + .035 * i), .63 - .07 * i; R = .2 - .012 * i; e = s.ell((cx, cy - .05, 0), (R, R * .82, R * 1.02)); s.add(np.maximum(np.maximum(e, -s.ell((cx, cy - .05, 0), (R - .03, R * .82 - .03, R * 1.02 - .03))), -(s.y - cy + .03)), WA if i % 2 == 0 else IR2, .003)
        for i in range(3): s.add(s.cone((q * (.4 + .07 * i), .8 - .075 * i, 0), (q * (.45 + .4 * i), 1, 0), .035, .42 - .1 * i), WA, .008)
    emit('w_torso', s, 2300, 30)
    s = Sculpt((-.3, -.14, -.32), (.3, .66, .3), .0072)  # helm: a blank white face, tall as a tombstone, with one cross of darkness
    r = np.hypot(s.x, s.z * .9); t = np.clip(s.y / .42, 0, 1); R = .158 + .032 * np.sin(t * 2.5); chin = .1 * np.clip(-s.z * 6, 0, 1); s.add(np.maximum(r - R, np.maximum(-s.y - .015 - chin, s.y - .36)), WA); s.add(s.cone((0, .33, 0), (0, 1, 0), .165, .24), WA, .02); s.bump(-.05 * np.clip(1 - np.abs(s.x) / .07, 0, 1) * (s.z < 0) * (s.y < .4))
    s.sub(np.maximum(np.maximum(np.abs(s.y - .2 - .22 * np.abs(s.x)) - .019, np.abs(s.x) - .135), s.z), BK, .002); s.sub(np.maximum(np.maximum(np.abs(s.x) - .0125, np.abs(s.y - .1) - .12), s.z + .05), BK, .002)
    s.add(np.maximum(np.abs(np.hypot(s.x, s.z * .9) - .192) - .012, np.abs(s.y - .315) - .026), IR2, .002)
    for i in range(12): a = i / 12 * 6.283; s.add(s.cone((np.sin(a) * .19, .33, -np.cos(a) * .2), (np.sin(a) * .35, 1, -np.cos(a) * .35), .026, .3 if i % 3 == 0 else .17), IR2, .004)
    for q in (-1, 1): s.add(s.cone((q * .17, .2, .03), (q * 1, .9, .1), .034, .3), WA, .006)
    emit('w_head', s, 2400, 32)
    s = Sculpt((-1.0, -.72, -.08), (1.0, 1.1, .12), .0155); s.add(s.tor((0, .2, .02), .42, .026), IR, .01); s.add(s.tor((0, .2, .02), .34, .014), IR2, .01)  # the black sun he wears
    for i in range(20): a = i / 20 * 6.283; L = .5 if i % 2 == 0 else .27; s.add(s.cone((np.sin(a) * .41, .2 + np.cos(a) * .41, .02), (np.sin(a), np.cos(a), 0), .034, L), IR if i % 2 == 0 else WA, .006)
    for i in range(10): a = (i + .5) / 10 * 6.283; s.add(s.cap((np.sin(a) * .12, .2 + np.cos(a) * .12, .03), (np.sin(a) * .36, .2 + np.cos(a) * .36, .02), .012), IR2, .006)
    emit('w_halo', s, 1500, 30)
    def limb(nm, L, r0, r1, extra, tr):
        s = Sculpt((-.26, -L - .32, -.4), (.26, .2, .26), .0095); s.add(s.cap((0, 0, 0), (0, -L, 0), r0 * .8, r1 * .8), IR); t = np.clip(-s.y / L, 0, 1); R = r0 + (r1 - r0) * t + .018 * np.sin(t * 3.14); r = np.hypot(s.x, s.z); s.add(np.maximum(r - R, np.abs(s.y + L * .5) - L * .36), WA, .004); s.bump(-.016 * np.clip(1 - np.abs(s.x) / .03, 0, 1) * (s.z < 0) * (np.abs(s.y + L * .5) < L * .36)); extra(s, L); emit(nm, s, tr, 30)
    def ua(s, L):
        for i in range(2): s.add(np.maximum(np.hypot(s.x, s.z) - .098 + .01 * i, np.abs(s.y + .05 + .06 * i) - .03), WA if i else IR2, .003)
    def la(s, L):
        s.add(s.ell((0, 0, 0), (.088, .08, .088)), WA, .006); s.add(s.cone((0, .0, .07), (0, .2, 1), .04, .17), WA, .006); r = np.hypot(s.x, s.z); s.add(np.maximum(r - .07 - .35 * np.clip(s.y + L - .08 + .08, 0, .12), np.abs(s.y + L - .1) - .07), WA, .004); s.add(s.box((0, -L - .05, -.01), (.055, .06, .045), .02), IR, .01)
        for i in range(4): x = (i - 1.5) * .029; s.add(s.cap((x, -L - .1, -.02), (x, -L - .15, -.065), .017, .015), IR2, .004); s.add(s.cap((x, -L - .15, -.065), (x, -L - .11, -.1), .015, .012), WA, .004)
    def ul(s, L):
        for i in range(3): s.add(np.maximum(np.abs(np.hypot(s.x, s.z) - .125 + .006 * i) - .012, np.maximum(np.abs(s.y + .06 + .07 * i) - .045, s.z - .03)), WA if i % 2 == 0 else IR2, .003)
    def ll(s, L):
        s.add(s.ell((0, .0, -.02), (.098, .1, .1)), WA, .006); s.add(s.cone((0, .0, -.09), (0, .5, -1), .035, .15), WA, .006); [s.add(s.box((q * .1, 0, 0), (.02, .07, .06), .012), IR2, .006) for q in (-1, 1)]; s.add(s.cap((0, -L - .01, .03), (0, -L - .03, -.16), .062, .045), IR, .01)
        for i in range(4): s.add(np.maximum(s.cap((0, -L + .0 - .008 * i, .02 - .07 * i), (0, -L - .02 - .005 * i, -.04 - .07 * i), .074 - .006 * i), -(s.y + L + .05)), WA if i % 2 else IR2, .003)
        s.add(s.cone((0, -L - .035, -.2), (0, .1, -1), .04, .2), WA, .008); s.sub(s.y + L + .065, IR, .002)
    limb('w_ua', .42, .085, .07, ua, 620); limb('w_la', .44, .078, .062, la, 1000); limb('w_ul', .45, .105, .085, ul, 760); limb('w_ll', .44, .08, .062, ll, 1000)
    s = Sculpt((-.5, -.62, -.42), (.5, .22, .42), .0115); s.add(s.ell((0, 0, 0), (.22, .13, .17)), IR); r = np.hypot(s.x / 1.15, s.z); s.add(np.maximum(np.abs(r - .175) - .02, np.abs(s.y - .04) - .035), IR2, .006)
    for i in range(10):  # tassets and torn skirt
        a = (i + .5) / 10 * 6.283; L = .2 if i % 2 == 0 else .15; s.add(s.box((np.sin(a) * .25, -.1 - L * .5, -np.cos(a) * .215), (.072, L, .012), .006, ry=-a, rx=0), WA if i % 2 == 0 else IR2, .003)
    s.add(s.box((0, -.3, -.245), (.06, .26, .01), .005), IR, .003); emit('w_hips', s, 1000, 30)

SW = []; only = sys.argv[1:] or ['gorge', 'throat', 'white']
for o in ob if (ob := list(bpy.data.objects)) else []: bpy.data.objects.remove(o)
for k in only: globals()[k]()
head = {'sw': [[*a.tolist(), *d.tolist(), L] for a, d, L in SW], 'parts': []}; blob = b''; pal = sorted({int(c) for *_, C in OUT for c in np.unique(C)}); head['pal'] = pal
for n, P, N, C in OUT:
    m = np.abs(P).max(); q = np.round(P / m * 32767).astype('<i2').tobytes(); c = np.array([pal.index(int(x)) for x in C], 'u1').tobytes(); head['parts'].append([n, len(C), float(m), len(blob)]); blob += q + N.tobytes() + c; blob += b'\0' * (-len(blob) % 4)
h = json.dumps(head, separators=(',', ':')).encode(); h += b' ' * (-len(h) % 4); open('assets/models/bosses.bin', 'wb').write(struct.pack('<I', len(h)) + h + blob); print('bytes', 4 + len(h) + len(blob), 'tris', sum(len(o[3]) for o in OUT))
