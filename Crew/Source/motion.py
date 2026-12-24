"""Stage 7: put the motions on the 53-bone skeleton and store them as bone matrices for the graphics card.
Run: python3 motion.py OUT_DIR ANIMATION_LIBRARY.gltf CMU_DIR
Writes Crew-Motion.bin and Crew-Motion.json. Bones follow the order of the glTF skin.
Each frame is 16-bit: for every bone the turn against its parent since the rest pose (x, y, z, w times 32767), then the pelvis (x, y, z times 8192, 0)."""
import sys, os, json, struct, math, numpy as np; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Matrix, Quaternion
D, UAL, CMU = sys.argv[1:4]; FPS = 30; SOLE = .030
bpy.ops.wm.open_mainfile(filepath=D + '/levels.blend'); rig = bpy.data.objects['Rig']; sc = bpy.context.scene
BONES = [b.name for b in rig.data.bones]; REST = {b.name: b.matrix_local.copy() for b in rig.data.bones}; PARENT = {b.name: b.parent.name if b.parent else None for b in rig.data.bones}
HEAD = {k: m.translation.copy() for k, m in REST.items()}; RQ = {k: m.to_quaternion() for k, m in REST.items()}
NEXT = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'head'}
for s in 'lr':
    NEXT |= {f'clavicle_{s}': f'upperarm_{s}', f'upperarm_{s}': f'lowerarm_{s}', f'lowerarm_{s}': f'hand_{s}', f'hand_{s}': f'middle_01_{s}', f'thigh_{s}': f'calf_{s}', f'calf_{s}': f'foot_{s}', f'foot_{s}': f'ball_{s}'}
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        for i in (1, 2): NEXT[f'{f}_0{i}_{s}'] = f'{f}_0{i + 1}_{s}'
def tdir(b): return (HEAD[NEXT[b]] - HEAD[b]).normalized() if b in NEXT else (rig.data.bones[b].tail_local - HEAD[b]).normalized()

U = {'pelvis': 'DEF-hips', 'spine_01': 'DEF-spine.001', 'spine_02': 'DEF-spine.002', 'spine_03': 'DEF-spine.003', 'neck_01': 'DEF-neck', 'head': 'DEF-head'}
M = {'pelvis': 'Hips', 'spine_01': 'LowerBack', 'spine_02': 'Spine', 'spine_03': 'Spine1', 'neck_01': 'Neck', 'head': 'Head'}
for s, S, L in (('l', 'L', 'Left'), ('r', 'R', 'Right')):
    for a, b, c in (('clavicle', 'shoulder', 'Shoulder'), ('upperarm', 'upper_arm', 'Arm'), ('lowerarm', 'forearm', 'ForeArm'), ('hand', 'hand', 'Hand'), ('thigh', 'thigh', 'UpLeg'), ('calf', 'shin', 'Leg'), ('foot', 'foot', 'Foot'), ('ball', 'toe', 'ToeBase')):
        U[f'{a}_{s}'] = f'DEF-{b}.{S}'; M[f'{a}_{s}'] = L + c
    for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
        for i in (1, 2, 3): U[f'{f}_0{i}_{s}'] = f'DEF-{"f_" if f != "thumb" else ""}{f}.0{i}.{S}'
del M['hand_l'], M['hand_r']                                    # the capture has no usable wrists

def retarget(src, table, frames):
    """World rotations and pelvis position of our skeleton for each frame of the source action."""
    sb = src.data.bones; W = src.matrix_world; wq = W.to_quaternion(); align = {}; rest = {}
    for b, n in table.items():
        rest[b] = wq @ sb[n].matrix_local.to_quaternion(); nb = NEXT.get(b); kids = table.get(nb)
        d = (W @ sb[kids].head_local - W @ sb[n].head_local) if kids else (W @ sb[n].tail_local - W @ sb[n].head_local)
        if b in ('pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head') or b.startswith(('foot', 'ball', 'clavicle')) or d.length < 1e-4: align[b] = Quaternion()
        else: align[b] = tdir(b).rotation_difference(d.normalized())
    leg = lambda h, a: (h - a).length
    hs = W @ sb[table['pelvis']].head_local; thigh = W @ sb[table['thigh_l']].head_local; calf = W @ sb[table['calf_l']].head_local; ank = W @ sb[table['foot_l']].head_local
    k = (leg(HEAD['thigh_l'], HEAD['calf_l']) + leg(HEAD['calf_l'], HEAD['foot_l'])) / (leg(thigh, calf) + leg(calf, ank)); out = []
    for f in frames:
        sc.frame_set(int(f), subframe=f - int(f)); q = {}
        for b, n in table.items(): q[b] = (wq @ src.pose.bones[n].matrix.to_quaternion() @ rest[b].inverted() @ align[b] @ RQ[b]).normalized()
        p = W @ src.pose.bones[table['pelvis']].head - hs; out.append((q, HEAD['pelvis'] + p * k))
    return out

def solve(q, p):
    """Fill the bones the source lacks and return world matrices for the whole skeleton."""
    out = {}
    for b in BONES:
        a = PARENT[b]
        if b == 'Root' or a is None: out[b] = REST[b].copy(); continue
        local = REST[a].inverted() @ REST[b]; w = out[a] @ local
        if b in q: w = Matrix.LocRotScale(w.translation, q[b], None)
        if b == 'pelvis': w.translation = p
        out[b] = w
    return out
SOLES = [('foot_l', Vector((.19, .035, 0))), ('foot_r', Vector((-.19, .035, 0))), ('ball_l', Vector((.196, -.20, 0))), ('ball_r', Vector((-.196, -.20, 0))), ('ball_l', Vector((.19, -.135, 0))), ('ball_r', Vector((-.19, -.135, 0)))]
KNEES = [('calf_l', HEAD['calf_l'] + Vector((0, -.045, 0))), ('calf_r', HEAD['calf_r'] + Vector((0, -.045, 0)))]
def ground(poses, knees=False):
    """Lower or raise each frame so that the lowest contact point rests on the deck."""
    inv = {b: REST[b].inverted() for b in BONES}
    low = np.array([min((w[b] @ inv[b] @ v).z - (0 if b[0] != 'c' else .035) for b, v in SOLES + (KNEES if knees else [])) for w in poses])
    pad = np.r_[low[-6:], low, low[:6]]; low = np.convolve(pad, np.hanning(7) / np.hanning(7).sum(), 'same')[6:-6]
    for w, d in zip(poses, low):
        for m in w.values(): m.translation.z += SOLE - d
    return poses
def loop(fr, n):
    """Blend the last n frames into the frames before the start, so that the clip repeats without a jump."""
    m = len(fr) - n; out = fr[n:n + m]
    out = [(dict(q), p.copy()) for q, p in fr[n:]]; L = len(out)
    for i in range(n):
        t = (i + 1) / (n + 1); t = t * t * (3 - 2 * t); a, b = out[L - n + i], fr[i]
        out[L - n + i] = ({k: a[0][k].slerp(b[0][k], t) for k in a[0]}, a[1].lerp(b[1], t))
    return out
def face_front(fr):
    """Remove the average heading and drift of a captured take."""
    h = np.array([(q['pelvis'] @ RQ['pelvis'].inverted() @ Vector((0, -1, 0)))[:2] for q, _ in fr]).mean(0); a = math.atan2(h[0], -h[1]); r = Quaternion((0, 0, 1), -a)
    c = np.mean([p[:] for _, p in fr], 0); return [({k: r @ v for k, v in q.items()}, r @ Vector((p.x - c[0], p.y - c[1], 0)) + Vector((HEAD['pelvis'].x, HEAD['pelvis'].y, p.z))) for q, p in fr]

# --- Sources ---------------------------------------------------------------
before = set(bpy.data.objects); bpy.ops.import_scene.gltf(filepath=UAL); lib = next(o for o in set(bpy.data.objects) - before if o.type == 'ARMATURE')
for t in lib.animation_data.nla_tracks: t.mute = True
def library(name):
    act = bpy.data.actions[name]; lib.animation_data.action = act
    if hasattr(act, 'slots') and act.slots: lib.animation_data.action_slot = act.slots[0]
    a, b = act.frame_range; n = max(2, round((b - a) / 24 * FPS)); return retarget(lib, U, [a + (b - a) * i / n for i in range(n)])
def capture(take, start, secs, blend=15):
    bpy.ops.import_anim.bvh(filepath=f'{CMU}/{take}.bvh', global_scale=.056444, rotate_mode='NATIVE'); src = bpy.context.object
    n = int(secs * FPS) + blend; fr = retarget(src, M, [1 + (start + i / FPS) * 120 for i in range(n)]); bpy.data.objects.remove(src); return loop(face_front(fr), blend)

def cycle(take, start=.2, blend=4):
    """One stride pair of a captured walk or run, in place. Returns the frames and the speed over the deck."""
    bpy.ops.import_anim.bvh(filepath=f'{CMU}/{take}.bvh', global_scale=.056444, rotate_mode='NATIVE'); src = bpy.context.object; total = src.animation_data.action.frame_range[1] / 120
    fr = retarget(src, M, [1 + (start + i / FPS) * 120 for i in range(int((total - start - .1) * FPS))]); bpy.data.objects.remove(src)
    P = np.array([p[:] for _, p in fr]); go = P[-1] - P[0]; a = math.atan2(go[0], -go[1]); r = Quaternion((0, 0, 1), -a); fr = [({k: r @ v for k, v in q.items()}, r @ p) for q, p in fr]
    leg = np.array([[*(q[b] @ RQ[b].inverted() @ Vector((0, 0, -1)))] for q, _ in fr for b in ('thigh_l', 'thigh_r', 'calf_l', 'calf_r')]).reshape(len(fr), -1)
    best = None
    for n in range(14, 42):
        for i in range(blend, len(fr) - n):
            e = np.abs(leg[i] - leg[i + n]).sum() + np.abs(leg[i - 1] - leg[i + n - 1]).sum() + .4 * abs(i - (len(fr) - n) / 2) / len(fr)
            if best is None or e < best[0]: best = (e, i, n)
    e, i, n = best; p0, p1 = fr[i][1], fr[i + n][1]; d = (p1 - p0) / n; out = [(q, p - d * k - Vector((p0.x, p0.y, 0)) + Vector((HEAD['pelvis'].x, HEAD['pelvis'].y, 0))) for k, (q, p) in enumerate(fr[i - blend:i + n], -blend)]
    print(take, 'cycle', round(e, 2), n, 'speed', round(-d.y * FPS, 2)); return loop(out, blend), round(-d.y * FPS, 3)

from signals import Author
clips, extra = {}, {}
clips['idle'] = library('Idle_Loop')
def gaze(fr, deg):                                          # the library looks at the floor, people on deck look ahead
    for q, p in fr:
        side = (q['pelvis'] @ RQ['pelvis'].inverted() @ Vector((1, 0, 0))); side.z = 0
        for b, k in (('neck_01', .4), ('head', 1)): q[b] = Quaternion(side.normalized(), math.radians(-deg * k)) @ q[b]
gaze(clips['idle'], 14); idle = clips['idle']
def hands(fr):                                               # the captures have no wrists or fingers: take relaxed ones
    for q, p in fr:
        for b in BONES:
            if b not in q and b.startswith(('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')): e = f'lowerarm_{b[-1]}'; q[b] = q[e] @ idle[0][0][e].inverted() @ idle[0][0][b]
    return fr
def planted(fr):
    """Standing takes: hold each foot still while it carries weight, and let the leg follow."""
    W = [solve(q, p) for q, p in fr]
    for s in 'lr':
        A = np.array([w['foot_' + s].translation[:] for w in W]); v = np.r_[0, np.linalg.norm(np.diff(A[:, :2], axis=0), axis=1)] * FPS; still = v < .16; T = A.copy(); i = 0
        while i < len(A):
            if not still[i]: i += 1; continue
            j = i
            while j < len(A) and still[j]: j += 1
            T[i:j, :2] = A[i:j, :2].mean(0); i = j
        k = np.hanning(9); k /= k.sum(); pad = np.r_[T[-4:], T, T[:4]]; T = np.stack([np.convolve(pad[:, c], k, 'valid') for c in range(3)], 1)
        for f, (q, p) in enumerate(fr): author.leg(q, p, s, Vector((*T[f, :2], A[f, 2])), None)
    return fr
author = Author(BONES, REST, PARENT, tdir, idle, FPS)
clips['wait'] = planted(hands(capture(*json.loads(os.environ.get('WAIT', '["111_28", 6.6, 7.6]')), 20)))
clips['wait2'] = planted(hands(capture(*json.loads(os.environ.get('WAIT2', '["113_21", 0.7, 8.2]')), 20)))
clips['shift'] = planted(hands(capture('40_10', .2, 4.6, 24)))
clips['talk'] = library('Idle_Talking_Loop'); gaze(clips['talk'], 6)
clips['walk'], extra['walk'] = cycle(os.environ.get('WALK', '07_01')); hands(clips['walk'])
clips['jog'], extra['jog'] = cycle(os.environ.get('JOG', '16_35')); hands(clips['jog'])
clips['kneel'] = library('Fixing_Kneeling'); clips['brace'] = library('Crouch_Idle_Loop')
author.waiting = clips['wait']; clips |= author.signals()

order = list(clips); g = open(D + '/Crew-C01-web.glb', 'rb').read(); n = struct.unpack('<I', g[12:16])[0]; J = json.loads(g[20:20 + n]); joints = [J['nodes'][i]['name'] for i in J['skins'][0]['joints']]
Y = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); above = [joints.index(PARENT[b]) if PARENT[b] else -1 for b in joints]; assert all(a < i for i, a in enumerate(above))
def turns(w, last):
    """Turn of every bone against its parent, on the same side as in the frame before."""
    d = [(Y @ w[b] @ inv[b] @ Y.inverted()).to_quaternion() for b in joints]; out = []
    for i, a in enumerate(above):
        q = d[a].inverted() @ d[i] if a >= 0 else Quaternion(); q.normalize(); r = last[i] if last else (0, 0, 0, 1); v = [q.x, q.y, q.z, q.w]
        out.append([-x for x in v] if sum(x * y for x, y in zip(v, r)) < 0 else v)
    return out
inv = {b: REST[b].inverted() for b in BONES}
rows, meta, at = [], {}, 0
def slide(P):                                               # worst sideways speed of the foot that stands, metres per second
    out = []
    for i in range(len(P) - 1):
        z = {s: min((P[i][b] @ inv[b] @ v).z for b, v in SOLES if b[-1] == s) for s in 'lr'}; s = min(z, key=z.get); b = 'foot_' + s
        out.append((P[i + 1][b].translation - P[i][b].translation).xy.length * FPS)
    return round(float(np.percentile(out, 95)), 3)
for k in order:
    P = ground([solve(q, p) for q, p in clips[k]], k == 'kneel'); info = {'start': at, 'frames': len(P)}; at += len(P)
    if k in extra: info['speed'] = extra[k]
    info['slide'] = slide(P) if k not in extra else 0
    if k in author.once: info['once'] = True
    last = None
    for w in P: last = turns(w, last); rows.append([[x * 32767 for x in v] for v in last] + [[*[x * 8192 for x in Y @ w['pelvis'].translation], 0]])
    meta[k] = info; clips[k] = P
np.round(np.asarray(rows)).astype(np.int16).tofile(D + '/Crew-Motion.bin')
# Hand positions, for things people hold
json.dump({'fps': FPS, 'bones': joints, 'above': above, 'rest': [[round(x, 5) for x in Y @ HEAD[b]] for b in joints], 'neck': [round(v, 4) for v in (Y @ (HEAD['head'] + Vector((0, 0, -.02))))], 'grip': {s: [[round(v, 4) for v in Y @ x] for x in ((HEAD[f'hand_{s}'] * .42 + HEAD[f'middle_01_{s}'] * .58) + author.palm[s] * .032, (HEAD[f'index_01_{s}'] - HEAD[f'pinky_01_{s}']).normalized())] for s in 'lr'}, 'frames': at, 'clips': meta}, open(D + '/Crew-Motion.json', 'w'), separators=(',', ':')); print(at, meta, os.path.getsize(D + '/Crew-Motion.bin'))
if len(sys.argv) > 4:                                        # contact sheet of poses
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name != 'Crew_Near' and o.name != 'LookX': o.hide_render = True
    me = bpy.data.objects['Crew_Near']; me.hide_render = False; pb = rig.pose.bones
    m = bpy.data.materials.new('x'); m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.5, .4, .2, 1); me.data.materials.clear(); me.data.materials.append(m)
    only_ = os.environ.get('SHOW'); show = only_.split(',') if only_ else order; from PIL import Image, ImageDraw; S = Image.new('RGB', (6 * 230, len(show) * 290)); dr = ImageDraw.Draw(S)
    for j, k in enumerate(show):
        for i in range(6):
            w = clips[k][int((i + .5) / 6 * len(clips[k]))]
            for b in BONES: pb[b].matrix = w[b]; bpy.context.view_layer.update() if b in PARENT.values() else None
            bpy.context.view_layer.update(); look('/tmp/pose.jpg', size=(230, 290), frm=(1.7, -3.9, 1.6), target=(0, -.1, 1.0), lens=50, samples=5); S.paste(Image.open('/tmp/pose.jpg'), (i * 230, j * 290))
        dr.text((6, j * 290 + 4), k, fill=(0, 0, 0))
    S.save(sys.argv[4], quality=88)
