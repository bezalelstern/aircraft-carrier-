"""Stage 3: boots, gloves, float coat, helmet, ear cups and goggles around the draped body.
Shapes follow DVIDS photos 8710278, 9455136 and 8710280 (References/). Run: python3 outfit.py GARMENTS.blend OUT.blend [LOOK.jpg]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
import bmesh
from mathutils.geometry import convex_hull_2d
bpy.ops.wm.open_mainfile(filepath=sys.argv[1])
O = bpy.data.objects; body, skin, tights, rig = O['Body'], O['Skin'], O['Tights'], O['Rig']
ss = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((np.asarray(x, float) - a) / (b - a), 0, 1))
PARTS = []                                                   # (object, part name)
def add(ob, part): ob['part'] = part; ob.hide_render = False; PARTS.append(ob); return ob
def weight(ob, names):
    idx = {ob.vertex_groups[n].index for n in names}
    return np.array([sum(g.weight for g in v.groups if g.group in idx) for v in ob.data.vertices])
def smooth(ob, f, n): m = ob.modifiers.new('S', 'SMOOTH'); m.factor = f; m.iterations = n; bake_modifiers(ob)
def subdivide(ob, n): m = ob.modifiers.new('S', 'SUBSURF'); m.levels = n; bake_modifiers(ob)
def shell(ob, t, off=-1): m = ob.modifiers.new('S', 'SOLIDIFY'); m.thickness = t; m.offset = off;  bake_modifiers(ob)
def offset(ob, d): put(ob, coords(ob) + normals(ob) * np.asarray(d, float).reshape(-1, 1))
def bone(ob, names):                                         # rigid parts follow one bone
    ob.vertex_groups.clear(); g = ob.vertex_groups.new(name=names); g.add(range(len(ob.data.vertices)), 1, 'REPLACE'); return ob
def grid(name, f, nu, nv, close=False):
    """Mesh from f(u,v), u and v from 0 to 1."""
    V = [f(i / (nu if close else nu - 1), j / (nv - 1)) for j in range(nv) for i in range(nu)]
    F = [(j * nu + i, j * nu + (i + 1) % nu, (j + 1) * nu + (i + 1) % nu, (j + 1) * nu + i) for j in range(nv - 1) for i in range(nu if close else nu - 1)]
    return data(name, V, F)
def outward(ob, centre):
    bm = bmesh.new(); bm.from_mesh(ob.data); f = max(bm.faces, key=lambda f: f.calc_area())
    if (f.calc_center_median() - Vector(centre)).dot(f.normal) < 0: bmesh.ops.reverse_faces(bm, faces=bm.faces)
    bm.to_mesh(ob.data); bm.free(); return ob

# --- Clothing from stage 2 -------------------------------------------------
c = coords(O['Jersey']); j = cut(O['Jersey'], (np.abs(c[:, 0]) > .125) | (c[:, 2] > 1.37), 'P_Jersey')
c = coords(j)                                                # gather the cuffs around the gloves
for s in (1, -1):
    a, b = Vector(rig.data.bones['lowerarm_' + ('l' if s > 0 else 'r')].head_local), Vector(rig.data.bones['hand_' + ('l' if s > 0 else 'r')].head_local); e = np.array((b - a).normalized()); a = np.array(a)
    k = c[:, 0] * s > .3; t = (c[k] - a) @ e; ctr = a + t[:, None] * e; end = t.max(); f = 1 - .30 * ss(end - .05, end - .015, t); c[k] = ctr + (c[k] - ctr) * f[:, None]
put(j, c)
for s in (1, -1):                                            # a straight hem in place of the ragged edge
    a, b = Vector(rig.data.bones['lowerarm_' + ('l' if s > 0 else 'r')].head_local), Vector(rig.data.bones['hand_' + ('l' if s > 0 else 'r')].head_local); e = (b - a).normalized()
    bm = bmesh.new(); bm.from_mesh(j.data); t = max((v.co - a).dot(e) for v in bm.verts if v.co.x * s > .3); g = [v for v in bm.verts if v.co.x * s > .3]; g = g + list({x for v in g for x in v.link_edges}) + list({x for v in g for x in v.link_faces})
    bmesh.ops.bisect_plane(bm, geom=g, plane_co=a + e * (t - .013), plane_no=e, clear_outer=True); bm.to_mesh(j.data); bm.free()
add(j, 'jersey')
add(O['Trousers'], 'trousers')

# --- Boots: smooth leather upper, thick sole ---------------------------------
c = coords(tights); b = cut(tights, c[:, 2] < .215, 'P_Boots'); smooth(b, .5, 3)
z = coords(b)[:, 2]; offset(b, .010 + .004 * ss(.05, .1, z)); p = coords(b); p[:, 2] = np.maximum(p[:, 2], .004); put(b, p); subdivide(b, 2)
q = coords(b); n = normals(b); fr = (n[:, 1] < -.35) * ss(.045, .07, q[:, 2]) * (q[:, 1] > -.17)
near = np.abs(np.abs(q[:, 0]) - .193); offset(b, .0022 * fr * ss(.022, .016, near) * (1 + np.sin(q[:, 2] * 2 * np.pi / .013)) + .0012 * np.sin(q[:, 2] * 260 + q[:, 1] * 60) * ss(.13, .10, q[:, 2]) * ss(.05, .08, q[:, 2])); add(b, 'boots')
for side in (1, -1):
    q = p[(p[:, 2] < .06) & (p[:, 0] * side > 0)][:, :2]; h = q[convex_hull_2d([Vector(v) for v in q])]; m = h.mean(0)
    n = 56; d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[h, h[:1]], axis=0), axis=1))]; t = np.linspace(0, d[-1], n, endpoint=False); r = np.c_[np.interp(t, d, np.r_[h[:, 0], h[0, 0]]), np.interp(t, d, np.r_[h[:, 1], h[0, 1]])]
    prof = [(.80, -.030), (.965, -.030), (.995, -.026), (1.0, -.004), (.985, .002), (.80, .004)]
    V = [(*(m + (r[i] - m) * s), zz) for s, zz in prof for i in range(n)]
    F = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(len(prof) - 1) for i in range(n)] + [tuple(range(n))[::-1]]
    s = outward(data('P_Sole', V, F), (*m, 0)); L = 'l' if side > 0 else 'r'
    gf, gb = s.vertex_groups.new(name='foot_' + L), s.vertex_groups.new(name='ball_' + L)
    for v in s.data.vertices: w = float(ss(-.10, -.15, v.co.y)); gf.add([v.index], 1 - w, 'REPLACE'); gb.add([v.index], w, 'REPLACE')
    add(s, 'sole')

# --- Gloves -----------------------------------------------------------------
c = coords(skin); hands = ['hand_', 'index_01_', 'index_02_', 'index_03_', 'middle_01_', 'middle_02_', 'middle_03_', 'pinky_01_', 'pinky_02_', 'pinky_03_', 'ring_01_', 'ring_02_', 'ring_03_', 'thumb_01_', 'thumb_02_', 'thumb_03_']
w = weight(skin, [h + s for h in hands for s in 'lr']); tips = weight(skin, [h + s for h in hands[1:] for s in 'lr']); g = cut(skin, ((np.abs(c[:, 0]) > .438) & (w > .02)) | (tips > .3), 'P_Gloves'); smooth(g, .5, 2)
x = np.abs(coords(g)[:, 0]); offset(g, .0035 + .013 * ss(.485, .455, x)); subdivide(g, 1); add(g, 'gloves')

# --- Face and neck, the rest of the head is under the helmet ------------------
c = coords(skin); f = cut(skin, (c[:, 2] > 1.425) & (c[:, 2] < 1.64) & (np.abs(c[:, 0]) < .1) & ((c[:, 1] < -.055) | (c[:, 2] < 1.545)), 'P_Face'); subdivide(f, 1); add(f, 'face')

# --- Float coat: padded, sleeveless, collar open at the front, pockets ---------
c = coords(tights); arms = weight(tights, [n + s for n in ('upperarm_', 'lowerarm_', 'hand_') for s in 'lr'])
v = cut(tights, (c[:, 2] > .845) & (c[:, 2] < 1.475) & (np.abs(c[:, 0]) < .222) & (arms < .72) , 'P_Vest')
z = coords(v)[:, 2]; smooth(v, .5, 26); offset(v, .034 + .012 * ss(1.02, .9, z) + .020 * np.exp(-((z - 1.12) / .10) ** 2) - .010 * ss(1.40, 1.46, z)); smooth(v, .5, 6)
p = coords(v); ax = np.abs(p[:, 0]); low = ss(1.0, .87, p[:, 2]); p[:, 1] = p[:, 1] * (1 + .10 * low); p[:, 0] *= 1 + .05 * low; put(v, p)
subdivide(v, 3); p = coords(v); n = normals(v); x, z = p[:, 0], p[:, 2]; ax = np.abs(x); front = ss(.1, -.35, n[:, 1] * 1.0) ; front = (n[:, 1] < -.2) * 1.; back = (n[:, 1] > .2) * 1.
box = lambda a, b, lo, hi, e=.006: ss(a - e, a + e, ax) * ss(b + e, b - e, ax) * ss(lo - e, lo + e, z) * ss(hi + e, hi - e, z)
d = front * (.013 * box(.035, .158, .940, 1.035) + .005 * box(.030, .163, 1.02, 1.05, .004) + .009 * box(.045, .135, 1.095, 1.20) + .004 * box(.040, .14, 1.185, 1.21, .003))
d += front * (.004 * ss(.020, .016, ax) - .004 * np.exp(-((ax - .021) / .003) ** 2))        # zip flap and its seams
for zz in (1.072, 1.245): d -= .0035 * np.exp(-((z - zz) / .0035) ** 2)                       # stitched seams around the coat
d -= back * .004 * np.exp(-((ax - .075) / .004) ** 2) * ss(1.24, 1.22, z)
rng = np.random.default_rng(5)
for _ in range(60):                                                                       # soft creases in the padding
    q = p[rng.integers(len(p))]; a = rng.uniform(-.7, .7) + (np.pi / 2 if rng.random() < .3 else 0); r = p - q; u = r[:, 0] * np.cos(a) + r[:, 2] * np.sin(a); t = -r[:, 0] * np.sin(a) + r[:, 2] * np.cos(a)
    d += rng.uniform(-.0035, .0025) * np.exp(-(u / rng.uniform(.03, .07)) ** 2 - (t / rng.uniform(.005, .011)) ** 2 - (r[:, 1] / .05) ** 2)
put(v, p + n * d[:, None]); smooth(v, .3, 1)
bm = bmesh.new(); bm.from_mesh(v.data); bmesh.ops.bisect_plane(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:], plane_co=(0, 0, .922), plane_no=(0, 0, 1), clear_inner=True); bm.to_mesh(v.data); bm.free()
shell(v, .016); add(v, 'vest')
for s in 'lr':                                               # the padded shoulder stays on the body when the arm goes down
    ga, gb = v.vertex_groups['upperarm_' + s], v.vertex_groups['clavicle_' + s]
    for q in v.data.vertices:
        w = {g.group: g.weight for g in q.groups}; a = w.get(ga.index, 0)
        if a: ga.add([q.index], a * .30, 'REPLACE'); gb.add([q.index], w.get(gb.index, 0) + a * .70, 'REPLACE')

# --- Helmet: cloth liner, front and back shells, cups, bracket, goggles, strap ----
C = np.array([0, -.054, 1.592]); A = np.array([.082, .106, .117])
def ell(th, z, k=0., low=0.):
    """Point on the head ellipsoid, th=0 is the front, grown by k metres. Below the middle it stays wide."""
    a = A + k; h = np.clip((z - C[2]) / a[2], -.999, .999); r = np.sqrt(1 - h * h) if h > 0 else 1 - .22 * h * h
    return np.array([C[0] + a[0] * r * np.sin(th), C[1] - a[1] * r * np.cos(th), z])
def dome(name, k, front_half, t):
    top = C[2] + A[2] + k
    def f(u, v):
        s = -1 if front_half else 1; th = (u - .5) * np.radians(196 if front_half else 164) + (0 if front_half else np.pi)
        fr = (1 + np.cos(th)) / 2; lo = 1.628 + .006 * fr + .012 * (1 - fr) if front_half else 1.560 + .062 * ss(.0, .42, fr)
        a = v ** 1.0 * np.pi / 2; zz = lo + (top - lo) * np.sin(a) if v < 1 else top - 1e-5
        return ell(th, zz, k)
    o = outward(grid(name, f, 49, 25), C); shell(o, t); return add(bone(o, 'head'), 'helmet')
def liner(u, v):
    th = (u - .5) * 2 * np.pi; fr = (1 + np.cos(th)) / 2; lo = 1.50 + .118 * ss(.60, .74, fr) + .02 * ss(.6, .2, fr); top = C[2] + A[2] + .004
    return ell(th, lo + (top - lo) * np.sin(v * np.pi / 2) if v < 1 else top - 1e-5, .004)
o = outward(grid('P_Liner', liner, 72, 28, True), C); shell(o, .004); add(bone(o, 'head'), 'liner')
dome('P_ShellF', .013, True, .006); dome('P_ShellB', .013, False, .006)
for s in (1, -1):
    at = np.array([s * .098, -.040, 1.585])
    def cup(u, v, k=1., bulge=.030):
        a = u * 2 * np.pi; r = np.cos(v * np.pi / 2) ** .8 if v < 1 else 0
        return at + np.array([s * bulge * np.sin(v * np.pi / 2) ** .8, .034 * r * np.cos(a), .044 * r * np.sin(a)])
    add(bone(outward(grid('P_Cup', cup, 36, 14, True), at), 'head'), 'cup')
    def ring(u, v): a, b = u * 2 * np.pi, v * 2 * np.pi; return at + np.array([s * (-.010 + .012 * np.sin(b)), (.031 + .008 * np.cos(b)) * np.cos(a), (.041 + .008 * np.cos(b)) * np.sin(a)])
    add(bone(outward(grid('P_Ring', ring, 32, 9, True), at), 'head'), 'black')
    o = outward(grid('P_Bracket', lambda u, v: ell(s * np.radians(86 + (u - .5) * (26 - 10 * v)), 1.612 + v * .062, .021), 9, 9), C); shell(o, .005); add(bone(o, 'head'), 'cup')
    path = [ell(s * np.radians(80), 1.552, .012), ell(s * np.radians(66), 1.515, .0), np.array([s * .036, -.118, 1.472]), np.array([0, -.128, 1.466])]
    def strap(u, v):
        t = u * 3; i = min(int(t), 2); q = path[i] * (1 - t + i) + path[i + 1] * (t - i); return q + np.array([0, (v - .5) * .016, 0]) + np.array([s * .003, 0, -.002])
    o = outward(grid('P_Chin', strap, 22, 3), (0, -.09, 1.52)); shell(o, .003); add(bone(o, 'head'), 'black')
def gog(th, z, k=0.):                                             # front of the goggles, th from the middle of the face
    return np.array([(.083 + k) * np.sin(th), -.082 - (.092 + k) * np.cos(th) + .0, z])
Z0, H = 1.592, .036
nose = lambda th: .016 * np.exp(-(th / .22) ** 2)
def lens(u, v): th = (u - .5) * 2 * 1.16; e = 1 - .25 * abs(u * 2 - 1) ** 4; lo, hi = Z0 - H * e + nose(th), Z0 + H * e; return gog(th, lo + (hi - lo) * v, .004 + .003 * np.sin(v * np.pi))
add(bone(outward(grid('P_Lens', lens, 41, 11), (0, -.05, Z0)), 'head'), 'lens')
def frame(u, v):                                                  # tube around the lens, wide enough to reach the face
    a = u * 2 * np.pi; cu, cv = np.cos(a), np.sin(a); q = max(abs(cu) ** 5 + abs(cv) ** 5, 1e-9) ** (-1 / 5); U, W = cu * q, cv * q; b = v * 2 * np.pi
    th = U * 1.2; zz = Z0 + W * (H + .003) * (1 - .25 * abs(U) ** 4) + (nose(th) if W < 0 else 0); o = gog(th, zz, 0.); out = np.array([0, 0, W * .008]) + np.array([np.sin(th), 0, 0]) * abs(U) ** 6 * .008
    d = np.array([np.sin(th), -np.cos(th), 0]); return o + d * (-.010 + .019 * np.sin(b)) + out * np.cos(b) * .8
o = outward(grid('P_Frame', frame, 64, 11, True), (0, -.05, Z0)); bpy.context.view_layer.objects.active = o; add(bone(o, 'head'), 'black')
def band(u, v): th = np.radians(66) + u * np.radians(228); q = ell(th, 1.600 + .020 * np.sin(u * np.pi) + (v - .5) * .026, .0185); return q
o = outward(grid('P_Strap', band, 61, 4), C); shell(o, .003); add(bone(o, 'head'), 'strap')

# --- Things that only some people wear. Each has a number, the viewer hides the others -----------
def gear(ob, part, n): ob['gear'] = n; return add(ob, part)
def tube(name, path, r, n=8, close=False):
    P = [Vector(p) for p in path]; V, F = [], []
    if len(P) > 3 and not close and not callable(r):                              # a cord bends softly
        Q = [P[0]] + P + [P[-1]]; P = [(Q[i + 1] * 2 + (Q[i + 2] - Q[i]) * u + (Q[i] * 2 - Q[i + 1] * 5 + Q[i + 2] * 4 - Q[i + 3]) * u * u + (Q[i + 1] * 3 - Q[i] - Q[i + 2] * 3 + Q[i + 3]) * u ** 3) * .5 for i in range(len(Q) - 3) for u in (0, .25, .5, .75)] + [P[-1]]
    up = Vector((.13, .21, .97))
    for i, p in enumerate(P):
        d = (P[(i + 1) % len(P)] - P[i - 1]) if close or 0 < i < len(P) - 1 else (P[1] - P[0] if i == 0 else P[-1] - P[-2]); d.normalize(); a = d.cross(up).normalized(); b = d.cross(a); k = r(i / (len(P) - 1)) if callable(r) else r
        V += [p + (a * math.cos(t) + b * math.sin(t)) * k for t in np.arange(n) * 2 * math.pi / n]
    m = len(P); F = [(i * n + j, i * n + (j + 1) % n, ((i + 1) % m) * n + (j + 1) % n, ((i + 1) % m) * n + j) for i in range(m if close else m - 1) for j in range(n)]
    if not close: F += [tuple(range(n))[::-1], tuple((m - 1) * n + j for j in range(n))]
    ob = data(name, V, F); bm = bmesh.new(); bm.from_mesh(ob.data); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(ob.data); bm.free(); return ob
def block(name, at, size, turn=0., bevel=.004):
    ob = data(name, [(x, y, z) for x in (-.5, .5) for y in (-.5, .5) for z in (-.5, .5)], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
    p = coords(ob) * np.array(size); c_, s_ = np.cos(turn), np.sin(turn); put(ob, np.c_[p[:, 0] * c_ - p[:, 1] * s_, p[:, 0] * s_ + p[:, 1] * c_, p[:, 2]] + np.array(at)); m = ob.modifiers.new('B', 'BEVEL'); m.width = bevel; m.segments = 2; bake_modifiers(ob); return ob
from mathutils.bvhtree import BVHTree
vb = BVHTree.FromObject(v, bpy.context.evaluated_depsgraph_get())
def worn(ob, rigid=True):
    """Follow the coat: rigid things take the weights of one place, straps those of the nearest place at every point."""
    ob.vertex_groups.clear(); c = coords(ob); names = {g.index: g.name for g in v.vertex_groups}; groups = {}; vc = coords(v)
    for i, q in enumerate([c.mean(0)] if rigid else c):
        n = int(np.argmin(((vc - q) ** 2).sum(1))); w = [(names[g.group], g.weight) for g in v.data.vertices[n].groups if names[g.group].startswith(('spine', 'pelvis', 'clavicle'))]; t = sum(x for _, x in w) or 1
        for k, x in w:
            g = groups.get(k) or groups.setdefault(k, ob.vertex_groups.new(name=k)); g.add(range(len(c)) if rigid else [i], x / t, 'REPLACE')
    return ob
def on_coat(x, z, side=-1, up=0.):                              # a point on the front (or back) of the coat, and its normal
    h = vb.ray_cast(Vector((x, side * .6, z)), Vector((0, -side, 0))); return np.array(h[0] + h[1] * up), np.array(h[1])
# 1 gaiter: knitted tube over mouth and neck
c = coords(skin); g = cut(skin, (c[:, 2] > 1.44) & (c[:, 2] < 1.583) & (np.abs(c[:, 0]) < .1) & ((c[:, 1] < .0) | (c[:, 2] < 1.535)), 'P_Gaiter'); smooth(g, .5, 40)
p = coords(g); mid = np.array([0, -.045]); r = p[:, :2] - mid; L = np.linalg.norm(r, axis=1); th = np.arctan2(r[:, 0], -r[:, 1]); src = coords(skin); src = src[(src[:, 2] > 1.43) & (src[:, 2] < 1.60) & (np.abs(src[:, 0]) < .1)]; sr = src[:, :2] - mid; sL = np.linalg.norm(sr, axis=1); sth = np.arctan2(sr[:, 0], -sr[:, 1])
for i in range(len(p)):                                      # outside of every part of the face it covers
    m = (np.abs(sth - th[i]) < .30) & (np.abs(src[:, 2] - p[i, 2]) < .020); L[i] = max(L[i], sL[m].max() if m.any() else 0)
p[:, :2] = mid + np.c_[np.sin(th), -np.cos(th)] * (L + .005)[:, None]; put(g, p); smooth(g, .5, 5); subdivide(g, 2); p = coords(g); n = normals(g); offset(g, .0022 * np.sin(p[:, 2] * 190 + 3 * np.sin(p[:, 0] * 30)) * ss(1.52, 1.49, p[:, 2]) + .0012 * np.sin(p[:, 2] * 420 + p[:, 0] * 60)); gear(g, 'gaiter', 1)
# 2 boom microphone from the left cup to the mouth
m = tube('P_Boom', [(.112, -.050, 1.560), (.112, -.075, 1.545), (.104, -.110, 1.530), (.085, -.142, 1.517), (.060, -.162, 1.509), (.040, -.170, 1.507)], .0026, 6); gear(bone(m, 'head'), 'black', 2)
m = tube('P_Mic', [(.046, -.169, 1.507), (.040, -.171, 1.507), (.026, -.173, 1.507), (.020, -.173, 1.507)], lambda u: .0085 * math.sin(.35 + 2.4 * u), 10); gear(bone(m, 'head'), 'black', 2)
# 3 radio in a pouch at the left of the chest, with antenna and cord
a, n = on_coat(.128, 1.235, -1, .016); t = math.atan2(n[0], -n[1]); m = block('P_Radio', a, (.058, .034, .125), t, .006); gear(worn(m), 'radio', 3)
m = tube('P_Antenna', [a + np.array([.018, .0, .06]), a + np.array([.021, .004, .13]), a + np.array([.022, .012, .20])], lambda u: .0055 - .002 * u, 7); gear(worn(m), 'radio', 3)
m = tube('P_Cord', [a + np.array([-.012, -.004, .06]), a + np.array([-.03, .0, .10]), a + np.array([-.035, .022, .145]), a + np.array([-.020, .05, .185])], .0028, 6); gear(worn(m), 'radio', 3)
# 4 tie-down chain, carried from the right shoulder to the left hip
o, e1, e2 = Vector((0, -.012, 1.21)), Vector((-.52, 0, .85)).normalized(), Vector((0, 1, 0)); pts = []
for t in np.linspace(0, 2 * np.pi, 240, endpoint=False):
    d = e1 * math.cos(t) + e2 * math.sin(t); h = vb.ray_cast(o + d * .7, -d); q = h[0] if h[0] else (o + d * .2); pts.append(np.array(q + d * .010))
pts = np.array(pts)
for _ in range(14): pts = np.maximum(0, 1) * (pts * .5 + (np.roll(pts, 1, 0) + np.roll(pts, -1, 0)) * .25)
pts = pts + (pts - np.array(o)) / np.linalg.norm(pts - np.array(o), axis=1)[:, None] * .006
gear(worn(tube('P_ChainLow', pts[::4], .0125, 6, True), False), 'chain', 4)
s_ = np.r_[0, np.cumsum(np.linalg.norm(np.diff(np.r_[pts, pts[:1]], axis=0), axis=1))]; n = int(s_[-1] / .021); links = []
for i in range(n):
    q = np.array([np.interp((i + k) / n * s_[-1], s_, np.r_[pts[:, a], pts[:1, a]]) for k in (0, .5) for a in range(3)]).reshape(2, 3); d = Vector(q[1] - q[0]).normalized(); out_ = Vector(q[0] - np.array(o)).normalized(); w = d.cross(out_).normalized(); w = (w + out_ * .55).normalized() if i % 2 else (out_ - w * .55).normalized()
    links.append(tube(f'L{i}', [Vector(q[0]) + d * (.0165 * math.cos(t)) + w * (.0095 * math.sin(t)) for t in np.arange(14) * 2 * math.pi / 14], .0034, 6, True))
only(*links); bpy.ops.object.join(); ch = bpy.context.view_layer.objects.active; ch.name = 'P_ChainHigh'; ch.hide_render = True; O['P_ChainLow']['bake'] = 'P_ChainHigh'
# 5 tool pouch at the right hip, with a screwdriver and a pair of pliers
a = np.array([-.186, -.035, .895]); m = block('P_Pouch', a, (.045, .105, .135), 0., .010); gear(bone(m, 'pelvis'), 'canvas', 5)
m = tube('P_Tool1', [a + np.array([0, -.022, .05]), a + np.array([-.004, -.024, .115])], .0085, 8); gear(bone(m, 'pelvis'), 'canvas', 5); m = tube('P_Tool2', [a + np.array([0, .018, .05]), a + np.array([-.002, .021, .10])], .0065, 8); gear(bone(m, 'pelvis'), 'canvas', 5)
# 6 torch clipped to the right of the chest
a, n = on_coat(-.088, 1.205, -1, .013); m = tube('P_Torch', [a + np.array([0, 0, -.055]), a + np.array([0, 0, .025]), a + np.array([0, -.002, .032]), a + np.array([0, -.004, .058])], lambda u: .0125 if u < .5 else .0175, 12); gear(worn(m), 'radio', 6)
# Turtleneck collar
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2])

if len(sys.argv) > 3:
    COL = dict(face=(.45, .26, .17), jersey=(.85, .55, .02), vest=(.55, .36, .02), trousers=(.03, .04, .08), boots=(.015, .015, .015), sole=(.02, .02, .02), gloves=(.42, .31, .2), helmet=(.75, .48, .02), liner=(.35, .24, .03), cup=(.62, .52, .35), gaiter=(.02, .02, .025), radio=(.02, .02, .02), chain=(.25, .24, .22), canvas=(.12, .10, .05), black=(.012, .012, .012), strap=(.03, .03, .03), lens=(.01, .01, .012))
    for o in bpy.data.objects: o.hide_render = o.type == 'MESH' and o not in PARTS
    for o in PARTS:
        k = o['part']; m = bpy.data.materials.get(k) or bpy.data.materials.new(k); s = m.node_tree.nodes['Principled BSDF'].inputs; s[0].default_value = (*COL[k], 1); s['Roughness'].default_value = .12 if k == 'lens' else .45 if k in ('helmet', 'cup', 'boots') else .85
        o.data.materials.clear(); o.data.materials.append(m)
    J = sys.argv[3]
    look(J, size=(640, 1000), frm=(1.1, -3.4, 1.3), target=(0, -.03, .84), lens=64)
    look(J.replace('.jpg', 'b.jpg'), size=(640, 1000), frm=(-1.1, 3.4, 1.3), target=(0, -.03, .84), lens=64)
    look(J.replace('.jpg', 'c.jpg'), size=(900, 1000), frm=(.55, -1.0, 1.6), target=(0, -.05, 1.45), lens=62)
