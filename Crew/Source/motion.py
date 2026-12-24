"""Stage 7: put the motions on the 53-bone skeleton and store them as bone matrices for the graphics card.
Run: python3 motion.py OUT_DIR ANIMATION_LIBRARY.gltf CMU_DIR
Writes Crew-Motion.bin (half floats: frame, bone, 3x4 matrix) and Crew-Motion.json. Bones follow the order of the glTF skin."""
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

def frame3(d, n): d = d.normalized(); n = (n - d * n.dot(d)).normalized(); return Matrix((d, n, d.cross(n))).transposed().to_quaternion()
def arm(q, s, up, fore, roll=0., wrist=0.):
    """Aim one arm. up and fore are directions for the left side, mirrored for the right."""
    sg = 1 if s == 'l' else -1; up, fore = Vector((up[0] * sg, *up[1:])), Vector((fore[0] * sg, *fore[1:]))
    a, b, h = f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}'; n0 = tdir(a).cross(tdir(b)); n1 = up.normalized().cross(fore.normalized())
    q[a] = frame3(up, n1) @ frame3(tdir(a), n0).inverted() @ RQ[a]; tw = Quaternion(fore.normalized(), roll * sg)
    q[b] = Quaternion(fore.normalized(), roll * sg * .5) @ frame3(fore, n1) @ frame3(tdir(b), n0).inverted() @ RQ[b]
    q[h] = Quaternion(n1.normalized(), wrist) @ tw @ frame3(fore, n1) @ frame3(tdir(b), n0).inverted() @ RQ[h]
def fingers(q, bend):
    for s in 'lr':
        H = q[f'hand_{s}'] if f'hand_{s}' in q else None
        if H is None: continue
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            ax = (HEAD[f'pinky_01_{s}'] - HEAD[f'index_01_{s}']).normalized() * (1 if s == 'l' else -1)
            for i in (1, 2, 3): b = f'{f}_0{i}_{s}'; k = bend * i * (.35 if f == 'thumb' else 1); q[b] = H @ RQ[f'hand_{s}'].inverted() @ Quaternion(ax, k) @ RQ[b]

clips = {}
clips['idle'] = library('Idle_Loop'); clips['walk'] = library('Walk_Loop'); clips['kneel'] = library('Fixing_Kneeling'); clips['brace'] = library('Crouch_Idle_Loop')
clips['direct'] = capture(*json.loads(os.environ.get('DIRECT', '["14_25", 13.4, 9.4]')))
idle = clips['idle']
def gaze(fr, deg):                                          # the library looks at the floor, people on deck look ahead
    for q, p in fr:
        side = (q['pelvis'] @ RQ['pelvis'].inverted() @ Vector((1, 0, 0))); side.z = 0
        for b, k in (('neck_01', .4), ('head', 1)): q[b] = Quaternion(side.normalized(), math.radians(-deg * k)) @ q[b]
gaze(idle, 14); gaze(clips['walk'], 10)
for q, p in clips['direct']:
    for b in BONES:                                          # hands rest as in the idle clip
        if b not in q and b.startswith(('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')):
            s = b[-1]; e = f'lowerarm_{s}'; q[b] = q[e] @ idle[0][0][e].inverted() @ idle[0][0][b]
# Come ahead: upper arms at shoulder height, forearms beckon towards the head
base = idle * 3; come = []; N = len(base); beats = 7
for i, (q, p) in enumerate(base):
    q = dict(q); t = i / N * beats * 2 * math.pi; a = .5 - .5 * math.cos(t + .35 * math.sin(t)); lag = .5 - .5 * math.cos(t - .55)
    for s in 'lr':
        e = .03 * math.sin(i / N * 2 * math.pi * (2 if s == 'l' else 3)); arm(q, s, (.90, -.36, .02 + .09 * a + e), (.22 - .10 * a, -.72 + .92 * a, .62 + .42 * a), 2.7, .10 - .34 * lag)
    fingers(q, .10 + .16 * lag); come.append((q, p))
clips['come'] = come

order = ['idle', 'walk', 'come', 'direct', 'kneel', 'brace']; g = open(D + '/Crew-C01-web.glb', 'rb').read(); n = struct.unpack('<I', g[12:16])[0]; J = json.loads(g[20:20 + n]); joints = [J['nodes'][i]['name'] for i in J['skins'][0]['joints']]
Y = Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1))); inv = {b: REST[b].inverted() for b in BONES}
rows, meta, at = [], {}, 0
for k in order:
    P = ground([solve(q, p) for q, p in clips[k]], k == 'kneel'); info = {'start': at, 'frames': len(P)}; at += len(P)
    if k == 'walk':                                          # deck speed: how fast the planted foot moves back
        v = [];
        for i in range(len(P)):
            a, b = P[i], P[(i + 1) % len(P)]; s = min('lr', key=lambda s: (a['foot_' + s] @ inv['foot_' + s] @ SOLES['lr'.index(s)][1]).z + (a['ball_' + s] @ inv['ball_' + s] @ SOLES[2 + 'lr'.index(s)][1]).z); v.append((b['foot_' + s].translation.y - a['foot_' + s].translation.y) * FPS)
        info['speed'] = round(float(np.median(v)), 3)
    for w in P: rows.append([[x for r in (Y @ w[b] @ inv[b] @ Y.inverted())[:3] for x in r] for b in joints])
    meta[k] = info; clips[k] = P
np.asarray(rows, np.float16).tofile(D + '/Crew-Motion.bin')
# Hand positions, for things people hold
json.dump({'fps': FPS, 'bones': joints, 'neck': [round(v, 4) for v in (Y @ (HEAD['head'] + Vector((0, 0, -.02))))], 'frames': at, 'clips': meta}, open(D + '/Crew-Motion.json', 'w'), separators=(',', ':')); print(at, meta, os.path.getsize(D + '/Crew-Motion.bin'))
if len(sys.argv) > 4:                                        # contact sheet of poses
    for o in list(bpy.data.objects):
        if o.type == 'MESH' and o.name != 'Crew_Near' and o.name != 'LookX': o.hide_render = True
    me = bpy.data.objects['Crew_Near']; me.hide_render = False; pb = rig.pose.bones
    m = bpy.data.materials.new('x'); m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (.5, .4, .2, 1); me.data.materials.clear(); me.data.materials.append(m)
    im = []
    for k in order:
        for t in (0, .22, .45, .7):
            w = clips[k][int(t * len(clips[k]))]
            for b in BONES: pb[b].matrix = w[b]; bpy.context.view_layer.update() if b in PARENT.values() else None
            bpy.context.view_layer.update(); f = f'/tmp/w/pose{len(im)}.jpg'; look(f, size=(300, 380), frm=(1.6, -3.4, 1.5), target=(0, 0, .95), lens=52, samples=6); im.append(f)
    from PIL import Image; S = Image.new('RGB', (2400, 1140))
    for i, f in enumerate(im): S.paste(Image.open(f), (i % 8 * 300, i // 8 * 380))
    S.save(sys.argv[4], quality=88)
