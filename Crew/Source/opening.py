"""The clips of the opening match, as key poses. The order and the numbers are those of the animation list.
python3 opening.py            solves and measures every clip and writes Crew/Web/Crew-Opening.bin and .json
python3 opening.py NAME ...   solves and measures these only and writes nothing
Space: metres, Y up, the person faces +Z, left hand at +X. Times are seconds of the film, 0 is where the shot starts.
Hand places are given for the left hand. The same key on the right hand is mirrored."""
import json, os, sys
from opening_rig import *
CLIPS = {}; MESH = Mesh()
def clip(item, length, loop=False, speed=0., name=None, **about):
    def deco(f): CLIPS[name or f.__name__] = (f, item, length, loop, speed, about); return f
    return deco
def build(name):
    f, item, length, loop, speed, about = CLIPS[name]; w = WAYS.get(name)
    if loop and w: return round_trip(f, name, w)
    c = Clip(name, length, loop, speed, item=item, **about); r = f(c)
    if isinstance(r, Clip) and r is not c: return r
    return finish(c, w)

# ---------------------------------------------------------------------------- the way in, the hold and the way back
# In the film a clip is cut. In the deck story the same person is seen before and after it, so a clip starts from a
# pose that everybody can be in, holds, and goes back. STAND is close to `wait`, KNEEL is the first frame of kneelSweep.
REST_ = dict(
    stand=dict(hip=(0, -.012, -.035), body=(0, 1, 0), chest=(0, 2, 0), look=(0, 2, 0), l=DOWN, r=DOWN, feet=dict(l=(.172, -.074, 4.5), r=(-.172, -.074, -4.5)), thigh=None),
    kneel=dict(hip=(-.005, -.43, .02), body=(0, 5, 0), chest=(-2, 7, -1), look=(6, -2, 0), l=H((.30, .885, .02), 'relaxed', palm=(-1, 0, -.1), flex=8), r=DOWN, feet=dict(l=None, r=(-.13, .33, -10)), thigh='r', knee=('l', .10, -.16, 4)))
REST_['kneelR'] = dict(hip=(.005, -.43, .02), body=(0, 5, 0), chest=(2, 7, 1), look=(-6, -2, 0), l=DOWN, r=REST_['kneel']['l'], feet=dict(r=None, l=(.13, .33, 10)), thigh='l', knee=('r', -.10, -.16, -4))
def rest_pose(base):
    """World turns and places of a base pose."""
    k = rest_pose.__dict__.setdefault('seen', {})
    if base not in k:
        if base == 'kneelR': m = Clip('kneel0', 1.); m.D, m.p = (x[None] for x in rest_pose('kneel')); m.route = np.zeros((1, 3)); m.time, m.bend = np.zeros(1), {}; m = mirror(m, 'kneelR0'); k[base] = (m.D[0], m.p[0]); return k[base]
        b = REST_[base]; c = Clip(base + '0', 1.); c.still = 0
        for n in ('hip', 'body', 'chest', 'look', 'l', 'r'): c.keys(n, (0, b[n]))
        for s, f in b['feet'].items():
            if f: c.stand(s, *f)
        if base == 'kneel': c.knee('l', -9, 99, *b['knee'][1:3], back=b['knee'][3]); c.stand('l', .10, -.58); c.hold('r', -9, 99, on_thigh('r'))
        c.settle(MESH); k[base] = (c.D[10], c.p[10])
    return k[base]
def way_of(at_): a = np.asarray(at_, float) - np.array([.175, 1.40, 0]); return unit(a), np.linalg.norm(a)
def between(a, b):
    """A hand that goes a long way takes the way round the outside, not through the body."""
    if a.get('world') or b.get('world'): return None
    (u, n), (v, m) = way_of(a['at']), way_of(b['at'])
    if float(u @ v) > .35: return None
    d = unit(u + v + np.array([.55, 0, .75])); return H(tuple(np.array([.175, 1.40, 0]) + d * min(.50, .5 * (n + m) * .97 + .01)), 'loose', palm=(-.7, -.6, .1), elbow=(.8, -.6, -.5))
def placed(b, place):
    """A base pose at another place: (left, ahead, heading)."""
    if not b or not place: return b
    x, z, g = place; k, s = math.cos(rad(g)), math.sin(rad(g)); at_ = lambda u, v: (x + u * k + v * s, z - u * s + v * k); h = at_(b['hip'][0], b['hip'][2]); return {**b, 'hip': (h[0], b['hip'][1], h[1]), **{n: (b[n][0] + g, *b[n][1:]) for n in ('body', 'chest', 'look')}, 'feet': {n: f and (*at_(f[0], f[1]), f[2] + g) for n, f in b['feet'].items()}}
def weave(c, w):
    """Puts the way in before the shot, and the hold and the way back behind it, into the keys of a clip."""
    L, a = c.length, w.get('into', PAD); start, stop = w.get('start', 'stand'), w.get('stop', w.get('start', 'stand')); h0 = w.get('at', L + .10) if 'loop' not in w else 0.; h1 = h0 + w.get('hold', 0.) if 'loop' not in w else w['loop']; back = w.get('back', .8); E = (h1 + back + .12) if stop in REST_ and back else max(h1, L) + PAD; A, B = placed(REST_.get(start), w.get('begin')), placed(REST_.get(stop), w.get('end')) if back else None
    for n, k in w.get('during', {}).items(): c.K[n] = [(-.05, k), (h1, k)]
    c.window(-a, E); keep = h1 if 'loop' in w else w.get('keep', h0); sx, sz = w.get('shift', (0, 0)); c.hold_ = (round(h0 * FPS) / FPS, round(h1 * FPS) / FPS) if h1 > h0 else None
    if sx or sz:
        c.K['hip'] = [(t, (v[0] + sx, v[1], v[2] + sz)) for t, v in c.K['hip']] or [(0, (sx, 0, sz))]; c.kneels = [(*k[:3], k[3] + sx, k[4] + sz, *k[5:]) for k in c.kneels]
        for s in 'lr':
            f = c.feet[s]; f['start'] = f['start'] and (f['start'][0] + sx, f['start'][1] + sz, f['start'][2]); f['steps'] = [(t0, t1, (q[0] + sx, q[1] + sz, q[2]), *r_) for t0, t1, q, *r_ in f['steps']]; c.K[s] = [(t, {**k, 'at': (k['at'][0] + sx, k['at'][1], k['at'][2] + sz)} if k['world'] else k) for t, k in c.K[s]]
    for n in ('hip', 'body', 'chest', 'look', 'l', 'r'):
        late = {'hip': 0., 'body': .02, 'chest': .06, 'look': .0}.get(n, .12); ks = sorted(c.K[n] or [(0, DOWN if n in 'lr' else (0, 2, 0) if n == 'chest' and False else (0, 0, 0))], key=lambda k: k[0])
        if A: ks = [k for k in ks if k[0] > -a * .45] or [(-.01, ks[-1][1])]; first = ks[0]; via = between(A[n], first[1]) if n in 'lr' else None; ks = [(-a - .6, A[n]), (-a + late * min(1, a), A[n])] + ([(-a + late + (first[0] + a - late) * .52, via)] if via else []) + ks
        for t, k in w.get('pre', {}).get(n, ()): ks = sorted([q for q in ks if abs(q[0] - t) > .04] + [(t, k)], key=lambda q: q[0])
        if B:
            ks = [k for k in ks if k[0] <= keep + 1e-6]; last = ks[-1][1]; end = E - .10; ks += [(h1, last)] if h1 > ks[-1][0] + .02 else []; via = between(last, B[n]) if n in 'lr' else None; go = h1 + late * .8
            if go > ks[-1][0] + .01: ks.append((go, last))
            post = [(h1 + t, k) for t, k in w.get('post', {}).get(n, ())]
            ks += ([(go + (end - go) * .48, via)] if via and not post else []) + post + [(end, B[n]), (end + .6, B[n])]
        c.K[n] = ks
    holds = []
    for s, t0, t1, fn, fin, fout in c.holds:
        if sx or sz: fn = moved(fn, sx, sz)
        rest = lambda R: bool(R) and R['thigh'] == s == getattr(fn, 'rest', None)
        if t0 <= -8 and A and not rest(A): t0, fin = w.get('take', {}).get(s, (-.22 * a, a * .46))
        if t1 >= 90 and B and not rest(B): t1, fout = h1 + w.get('leave', {}).get(s, (.03, 0))[0], w.get('leave', {}).get(s, (0, back * .55))[1]
        holds.append((s, t0, t1, fn, fin, fout))
    for R, side in ((A, 0), (B, 1)):
        if R and R['thigh']:
            s = R['thigh']; mine = [h for h in holds if h[0] == s and (h[1] <= -8 if side == 0 else h[2] >= 90)]
            if not mine: holds = ([(s, -9, -a + .10, on_thigh(s), .1, a * .50)] + holds) if side == 0 else holds + [(s, E - .16, 99, on_thigh(s), back * .5, .1)]
    c.holds = holds
    for s in 'lr':
        f = c.feet[s]; first = f['start'] or ((.115 if s == 'l' else -.115), .015, (9 if s == 'l' else -9)); knee = [k for k in c.kneels if k[0] == s]; order = 0 if s == w.get('lead', 'r') else 1
        def go(p, q, t0, t1): d = math.hypot(q[0] - p[0], q[1] - p[1]); f['steps'].append((t0, t1, q, .028 + .07 * min(1, d / .5), 10 + 44 * min(1, d / .6), -3 - 8 * min(1, d / .5), .08, .12, .6))
        if A and A['feet'][s] and not any(k[1] <= -8 for k in knee):
            p = A['feet'][s]; f['start'] = p
            if math.hypot(first[0] - p[0], first[1] - p[1]) > .010 or abs(first[2] - p[2]) > 4: d = min(.36, (a - .30) * .5); t0 = w.get('steps_in', (-a + .27, -a + .27 + d * 1.02))[order]; go(p, first, t0, t0 + d)
        h = f['heel'][0][1] if f['heel'] and not knee else 0.; early = [q for q in f['steps'] if q[1] < 0 and A] if h else []
        if B and B['feet'][s] and not any(k[2] >= 90 for k in knee):
            q = B['feet'][s]; p = sorted(f['steps'])[-1][2] if f['steps'] else f['start']
            if math.hypot(q[0] - p[0], q[1] - p[1]) > .010 or abs(q[2] - p[2]) > 4: d = min(.36, (back - .20) * .5); t0 = h1 + w.get('steps_out', (.15, .15 + d * 1.02))[1 - order if w.get('swap_out') else order]; go(p, q, t0, t0 + d)
        if h:                                               # toes up or heel up in the pose: it turns while the boot is in the air
            late = [q for q in f['steps'] if q[0] >= h1]; a0, a1 = (early[-1][0], early[-1][1]) if early else (-a * .7, -a * .25); b0, b1 = (late[0][0], late[0][1]) if late else (h1 + .1, E - .30)
            f['heel'] = ([(-a, 0.), (a0, 0.), (a1, h)] if A else f['heel'][:1]) + [q for q in f['heel'][1:] if q[0] < h1] + ([(b0, f['heel'][-1][1]), (b1, 0.)] if B else [])
    c.back_ = h1
    c.path_end, c.path_begin = w.get('end') or (B and (0, 0, 0)), w.get('begin') or (A and (0, 0, 0))
    c.about.update({'in': start, 'out': stop}); return c
def moved(fn, x, z):
    def g(t, c):
        o = fn(t, c); return {k: (v + np.array([x, 0, z]) if k in ('palm', 'bar', 'wrist') and getattr(fn, 'fixed', False) else v) for k, v in o.items()}
    return g
def nudge(c, i, D, p, w):
    """Adds what frame i lacks to be the pose (D, p), by the weight w around it. Small differences only: the movement stays."""
    on = np.where(w > 0)[0]; q = relative(c.D); d = qmul(qinv(q[i]), relative(D[None])[0]); d = d * np.where(d[..., 3:] < 0, -1, 1); k = np.repeat(w[on][:, None], NB, 1).reshape(-1); e = slerp(np.broadcast_to((0, 0, 0, 1.), (len(k), 4)), np.broadcast_to(d, (len(on), NB, 4)).reshape(-1, 4), k).reshape(len(on), NB, 4)
    c.D[on], c.p[on] = chain_up(qmul(q[on], e), c.p[on, 1] + (p[1] - c.p[i, 1]) * w[on][:, None]); return c
def loop_hold(c):
    """The hold may repeat: by its end it has come back to the pose of its start."""
    if not c.hold_: return c
    h0, h1 = c.hold_; i0, i1 = (int(np.abs(c.time - h).argmin()) for h in (h0, h1)); t = c.time; m = min(.8, (h1 - h0) * .7); w = np.where(t <= h1 + 1e-6, ease((t - (h1 - m)) / m), 1 - ease((t - h1) / .5)); old = c.route.copy(); c.route = old + (old[i0] - old[i1]) * w[:, None]
    shift = np.array([1, 0, 1.]) * (old[i1] - old[i0])[[0, 0, 1]] * 0; D, p = c.D[i0].copy(), c.p[i0].copy(); g = np.radians(old[:, 2]); wx = (old - c.route); dx = wx[:, 0] * np.cos(g) - wx[:, 1] * np.sin(g); dz = wx[:, 0] * np.sin(g) + wx[:, 1] * np.cos(g); c.p[:, 1:] += np.stack([dx, 0 * dx, dz], 1)[:, None]; return nudge(c, i1, D, p, w)
def finish(c, w=None):
    """Solves a clip with its ways, and lets its ends go over into the base poses."""
    if w is None: return c.settle(MESH)
    if w.get('fixed'): c.about.update({'in': w['start'], 'out': w['stop']}); c.path_begin = c.path_end = (0, 0, 0)
    else: weave(c, w)
    c.settle(MESH); loop_hold(c)
    if c.about['in'] in REST_: melt(c, rest_pose(c.about['in']), 1 - ease((c.time - c.time[0]) / .15))
    if c.about['out'] in REST_ and w.get('back', .8): melt(c, rest_pose(c.about['out']), ease((c.time - (c.time[-1] - .16)) / .14))
    return c
def round_trip(f, name, w):
    """A loop with the way into it before its first row and the way out of it behind its last one."""
    _, item, L, _l, speed, about = CLIPS[name]; c = Clip(name, L, True, 0., item=item, **about); f(c); sh = w.get('shift', (0, 0))
    if sh != (0, 0): v = {'shift': sh, 'loop': L, 'back': 0, 'start': None, 'stop': None}; T0, fr, sp = c.T0, c.frames, c.span; weave(c, v); c.T0, c.frames, c.span, c.hold_ = T0, fr, sp, None
    c.settle(MESH); b = Clip(name, L, False, 0., item=item, **about); f(b)
    for n, ks in b.K.items():
        if ks: ks = sorted(ks, key=lambda k: k[0]); b.K[n] = ks + [(ks[0][0] + L, ks[0][1])]
    weave(b, {**w, 'loop': L}); b.hold_ = None; b.settle(MESH); n0 = round(-b.time[0] * FPS); i = np.arange(b.frames) - n0; on = (i >= 0) & (i < c.frames)
    for k, w_ in ((n0, np.where(i < 0, ease((b.time + .5) / .5), 0.)), (n0 + c.frames, np.where(i >= c.frames, 1 - ease((b.time - L) / .5), 0.))): nudge(b, k, c.D[0], c.p[0], w_)
    b.D[on], b.p[on] = c.D, c.p
    melt(b, rest_pose(b.about['in']), 1 - ease((b.time - b.time[0]) / .15)); melt(b, rest_pose(b.about['out']), ease((b.time - (b.time[-1] - .16)) / .14)); b.about.update(way_in=n0, way_out=b.frames - n0 - c.frames, whole=c.frames); return b
WAYS = {}
def kneeling(c, side='l', knee=(.10, -.16), front=(-.13, .33), back=4, out=-7, down=(-9, 99), low=0.):
    """On one knee with the other boot flat ahead: the pose of most of these shots."""
    o = 'r' if side == 'l' else 'l'; c.knee(side, *down, *knee, back=back); c.stand(side, knee[0], knee[1] - .42, 0); c.stand(o, *front, out); return c

# ---------------------------------------------------------------------------- 1 to 8: hand signals
def sweep(c, up, out):
    kneeling(c, out=-10); c.hold('r', -9, 99, on_thigh('r'))
    c.hip((0, (-.005, 0, .02)), (.14, (-.012, 0, .012)), (.62, (.022, 0, .035)), (.95, (.016, 0, .03)))
    c.body((0, (0, 5, 0)), (.18, (-3, 5, -1.5)), (.66, (5, 4, 3)), (1.0, (4, 4, 2.4)))
    c.chest((0, (-2, 7, -1)), (.20, (-7, 9, -3)), (.70, (10, 5, 15)), (.98, (8, 5, 12.5)))
    c.look((0, (6, -2, 0)), (.30, (10, 0, 0)), (.72, (27, -5, 4)), (1.2, (24, -4, 3)))
    c.hands('l', (-.2, H((.30, .885, .02), 'relaxed', palm=(-1, 0, -.1), flex=8)), (.17, H((.285, .90, -.05), 'fist', thumb=(.25, 0, 1), flex=10, dev=4)), (.34, H((.40, .93, .02), 'thumbUp', thumb=(.1, .55, 1))),
            (.50, H((.645, 1.24, .12), 'thumbUp', thumb=(-.2, 1, .3), elbow=(.1, -1, -1))), (.70, H((out - .03, up + .055, .13), 'thumbUp', thumb=(-.6, 1, .05), elbow=(.2, -.8, -1), dev=6)), (.90, H((out, up, .13), 'thumbUp', thumb=(-.55, 1, .05), elbow=(.2, -.8, -1), dev=2)))
@clip(1, .9, jersey='green', view=160, shots='rc17, rc18', rank='A')
def kneelSweep(c):
    """Kneeling, the arm sweeps out and up to a thumb, 30 degrees above level."""
    sweep(c, 1.755, .525)
@clip(1, .9, jersey='green', view=200, shots='rc18', rank='A')
def kneelSweepR(c):
    """The right arm, on its way up when the shot opens: 15 degrees below level at 0.1 s, 35 above at 0.75 s, without overshoot."""
    b = Clip('kneelSweep35', c.length, **c.about); T, E = [-.32, -.12, .10, .25, .38, .50, .63, .75, .95], np.array([-78, -48, -15, 5, 20, 28, 32, 35, 35.]); fix = np.zeros(len(T)); S = np.repeat([[.19, 1.33, .0]], len(T), 0)
    for turn_ in range(5):
        b = Clip('kneelSweep35', c.length, **c.about); kneeling(b, knee=(.10, -.16), front=(-.13, .33), out=-10); b.hold('r', -9, 99, on_thigh('r')); b.spring['reach'] = (5.2, 1., .02); reach_ = .997 * (A1 + A2)
        b.hip((-.5, (-.005, 0, .02)), (-.2, (-.012, 0, .012)), (.45, (.02, 0, .034)), (.95, (.016, 0, .03))); b.body((-.5, (0, 5, 0)), (-.2, (-3, 5, -1)), (.5, (4, 4, 2.4)), (1., (4, 4, 2.4))); b.chest((-.5, (-2, 7, -1)), (-.2, (-6, 9, -2)), (.30, (5, 6, 8)), (.75, (8, 5, 11)), (1., (8, 5, 11))); b.look((-.5, (6, -2, 0)), (.1, (-3, -2, 0)), (.6, (-8, -3, 1)), (1., (-8, -3, 1)))
        a = np.radians(E + fix); az = np.radians(np.interp(E, [-78, -15, 35], [40, 68, 76])); P = S + reach_ * np.c_[np.cos(a) * np.sin(az), np.sin(a), np.cos(a) * np.cos(az)]
        b.hands('l', *[(t, H(tuple(q), 'thumbUp' if e > -50 else 'fist', thumb=(-.15 if e > 0 else .1, 1, .25 if e > -40 else 1.), elbow=(.15, -1, -.8), world=True)) for t, q, e in zip(T, P, E)])
        if turn_ == 4: return mirror(finish(b, WAYS['kneelSweepR']), c.name)
        b.settle(MESH); s, h = b.p[:, ID['upperarm_l']], b.p[:, ID['hand_l']]; d = h - s; now = np.degrees(np.arcsin(d[:, 1] / np.linalg.norm(d, axis=1))); fix += .8 * (E - np.interp(T, b.time, now)) * (np.array(T) >= -.12); S = np.stack([np.interp(T, b.time, s[:, k]) for k in range(3)], 1)
@clip(56, 1.2, jersey='green', view=60, shots='', rank='A')
def kneelDown(c):
    """From standing to one knee: the right boot goes ahead, the left one back, the knee touches the deck at 0.9 s, the hand comes to the thigh."""
    a, b = REST_['stand'], REST_['kneel']; c.stand('l', *a['feet']['l']); c.stand('r', *a['feet']['r']); c.step('r', .06, .40, *b['feet']['r'], lift=.07, off=26, on=-8); c.step('l', .40, .78, *kneel_place('l', .10, -.16, 4, 66), lift=.05, off=34, on=34, mid=.8, flat=.05)
    c.knee('l', .92, 99, .10, -.16, back=4, drop=.44); c.hip((-.5, a['hip']), (.02, a['hip']), (.24, (.028, -.03, .02)), (.46, (-.045, -.12, .10)), (.72, (-.03, -.30, .05)), (.95, (-.006, -.43, .025)), (1.2, b['hip']), (1.7, b['hip'])); c.body((-.5, a['body']), (.05, a['body']), (.40, (0, 9, 0)), (.75, (0, 16, 0)), (1.18, b['body']), (1.7, b['body']))
    c.chest((-.5, a['chest']), (.05, a['chest']), (.40, (2, 17, -1)), (.74, (-2, 26, -2)), (.98, (-3, 16, -1)), (1.24, b['chest']), (1.7, b['chest'])); c.look((-.5, a['look']), (.02, a['look']), (.35, (3, 22, 0)), (.75, (4, 18, 0)), (1.18, b['look']), (1.7, b['look']))
    c.hands('l', (-.5, DOWN), (.08, DOWN), (.45, H((.33, .96, .10), 'relaxed', palm=(-1, -.2, 0), flex=8)), (.80, H((.37, 1.00, .10), 'relaxed', palm=(-1, -.4, 0), flex=6)), (1.24, b['l']), (1.7, b['l'])); c.hands('r', (-.5, DOWN), (.10, DOWN), (.5, H((.28, 1.0, .22), 'relaxed', palm=(-.5, -1, 0)))); c.hold('r', .74, 99, on_thigh('r'), fin=.42); c.swing = {'l': .2, 'r': .1}
@clip(57, 1.3, jersey='green', view=60, shots='', rank='A')
def kneelUp(c):
    """Back to standing: the weight goes over the front boot, the hand pushes on the thigh, the left boot comes up, then the right one goes back."""
    a, b = REST_['kneel'], REST_['stand']; c.knee('l', -9, .20, .10, -.16, back=4, up=.42); c.stand('r', *a['feet']['r']); x, z, o = kneel_place('l', .10, -.16, 4, 66); c.stand('l', x, z, o); c.step('l', .50, .88, *b['feet']['l'], lift=.07, off=44, on=-4, rise=.10, mid=.7); c.step('r', .86, 1.20, *b['feet']['r'], lift=.05, off=16, on=8, flat=.08)
    c.hip((-.5, a['hip']), (.02, a['hip']), (.20, (-.01, -.42, .10)), (.46, (-.055, -.24, .16)), (.74, (-.09, -.07, .13)), (.98, (.0, -.03, .02)), (1.26, b['hip']), (1.8, b['hip'])); c.body((-.5, a['body']), (.0, a['body']), (.25, (0, 22, 0)), (.55, (0, 17, 0)), (.95, (0, 4, 0)), (1.28, b['body']), (1.8, b['body']))
    c.chest((-.5, a['chest']), (-.02, a['chest']), (.22, (-4, 36, -1)), (.50, (-3, 32, -2)), (.85, (0, 12, 0)), (1.28, b['chest']), (1.8, b['chest'])); c.look((-.5, a['look']), (.18, (3, 14, 0)), (.55, (2, 14, 0)), (1.1, b['look']), (1.8, b['look']))
    c.hands('l', (-.5, a['l']), (.05, a['l']), (.36, H((.33, 1.0, .20), 'relaxed', palm=(-1, -.3, 0), flex=6)), (.80, H((.29, .95, .02), 'relaxed', palm=(-1, 0, 0), flex=6)), (1.3, DOWN), (1.8, DOWN)); c.hands('r', (.5, H((.29, 1.0, .24), 'relaxed', palm=(-.6, -1, 0))), (.88, H((.29, .96, .10), 'relaxed', palm=(-1, -.2, 0))), (1.3, DOWN), (1.8, DOWN)); c.hold('r', -9, .52, on_thigh('r'), fout=.30)
WAYS.update(kneelDown=dict(start='stand', stop='kneel', fixed=True), kneelUp=dict(start='kneel', stop='stand', fixed=True), kneelSweep=dict(start='kneel', into=PAD, hold=2.0, back=.75), kneelSweepR=dict(start='kneel', into=PAD, hold=2.0, back=.75))

# ---------------------------------------------------------------------------- 9 to 13, 32: work with hands and loads
def stride(c, P, swing, ahead, width, start=.05, out=6., **step):
    """Steps of one stride pair at the speed of the clip. ahead: how far in front of the hips a boot lands."""
    for s, t0 in (('l', start), ('r', start + P / 2)): c.step(s, t0, t0 + swing, width * (1 if s == 'l' else -1), c.speed * (t0 + swing) + ahead, out * (1 if s == 'l' else -1), **step)
CART = dict(speed=1.2, pair=1.1)
@clip(9, 1.1, loop=True, speed=1.2, jersey='red', shots='rc35', rank='A', grips='palms at (+-0.215, 0.70, 0.72) on the tails of the two bombs of the cart in Stores, facing ahead and down, measured from the clip origin that moves at 1.2 m/s')
def pushLow(c):
    """Pushes a cart with long steps on the balls of the feet, the body 30 degrees above level."""
    stride(c, 1.1, .42, .20, .105, lift=.07, off=52, on=8, flat=.12, rise=.26, mid=.8)
    c.hip((0, (0, -.10, .0)), (.26, (0, -.078, .012)), (.55, (0, -.10, .0)), (.81, (0, -.078, .012))); c.body((0, (0, 40, 0))); c.chest((0, (0, 60, 0)), (.27, (0, 57.5, 0)), (.55, (0, 60, 0)), (.82, (0, 57.5, 0))); c.look((0, (0, 74, 0)), (.3, (0, 70, 1)), (.6, (-1, 74, 0)), (.85, (1, 71, -1)))
    for s, g in (('l', 1), ('r', -1)): c.hold(s, -9, 99, fixed(s, (.215 * g, .70, .72), hand_turn(s, (-.05 * g, .42, .90), palm=(0, -.90, .42)), grip='open', elbow=(.9 * g, -.55, -.1), speed=1.2))
@clip(10, 1.1, loop=True, speed=1.2, jersey='red', view=60, shots='rc35, rc36', rank='A', grips='left palm at (0.50, 0.712, 0.53) on top of a bomb, middle of the cart 0.715 m to the left, facing down, measured from the moving clip origin')
def pushSide(c):
    """Walks beside the cart, deeply bent and half turned to it, one hand flat on the bomb."""
    stride(c, 1.1, .42, .27, .13, start=.33, out=14, lift=.075, off=42, on=-8, flat=.10, rise=.20)
    c.hip((0, (0, -.13, 0)), (.27, (0, -.108, .01)), (.55, (0, -.13, 0)), (.82, (0, -.108, .01))); c.body((0, (17, 34, 0))); c.chest((0, (30, 62, 6)), (.27, (32, 59, 6)), (.55, (29, 62, 6)), (.82, (27, 59, 6))); c.look((0, (22, 48, 0)), (.55, (26, 51, 0)))
    c.hold('l', -9, 99, fixed('l', (.50, .712, .53), hand_turn('l', (.62, 0, .78), palm=(.12, -1, 0)), grip='open', elbow=(.4, .5, -1), speed=1.2))
    c.swing['r'] = .22; c.hands('r', (0, H((.27, .98, .20), 'relaxed', palm=(-1, -.1, -.2), elbow=(.7, .2, -1), flex=8)))
@clip(10, 1.1, loop=True, speed=1.2, jersey='red', view=60, shots='rc35', rank='A', grips='left palm at (0.44, 1.02, 0.30), facing down, measured from the moving clip origin')
def pushUpright(c):
    """Walks upright beside the cart with a hand on the load and looks ahead."""
    stride(c, 1.1, .40, .30, .10, start=.33, lift=.055, off=48, on=-16, rise=.24)
    c.hip((0, (0, -.028, 0)), (.27, (0, -.012, 0)), (.55, (0, -.028, 0)), (.82, (0, -.012, 0))); c.body((0, (5, 7, 0))); c.chest((0, (8, 13, 4))); c.look((0, (3, 3, 0)), (.6, (-2, 5, 0)))
    c.hold('l', -9, 99, fixed('l', (.44, 1.02, .30), hand_turn('l', (.35, .05, 1), palm=(0, -1, .05)), grip='open', elbow=(.7, -.2, -1), speed=1.2)); c.swing['r'] = .30
PHONE = dict(at_=(.168, 1.552, .060), fingers=(-.12, .97, -.02), palm=(-1, -.05, -.05), grip='phone', elbow=(.45, -1, .75))
@clip(12, 4., loop=True, jersey='white', view=205, shots='rc55, rc68, rc53', rank='A', grips='handset in the left palm at (0.168, 1.552, 0.060) of the head at rest, long axis from the ear cup to the mouth')
def handset(c):
    """Stands with a telephone handset at the left ear and follows a jet with the head by 5 degrees."""
    c.stand('l', .125, .06, 14); c.stand('r', -.12, -.02, -16); c.hip((0, (-.022, -.012, 0)), (2., (-.012, -.012, .006))); c.body((0, (0, 1, -1.5))); c.chest((0, (2, 4, 1.5)), (2.1, (3.5, 4.5, 2)))
    c.look((0, (4, 4, 5)), (1.2, (9, 2.5, 5.5)), (2.3, (8.5, 3, 5)), (3.5, (4, 4, 5))); c.hold('l', -9, 99, palm_on_head('l', **PHONE)); c.hands('r', (0, DOWN), (2., H((.262, .905, .045), 'relaxed', palm=(-1, 0, -.15), elbow=(.55, 0, -1), flex=9)))

@clip(32, 2.3, jersey='yellow', view=60, shots='rc03', rank='A', grips='right hand: a bar of 1 m, 3 to 4 cm thick; the hand works at (-0.13, 0.175, 0.43), the far end 0.62 m ahead of it on the deck')
def shuttleReach(c):
    """Steps in with a bar, bends until the back is level, works at the shuttle, straightens and leaves to the left."""
    c.stand('r', -.12, -.55, -6); c.stand('l', .11, -.95, 6); c.step('l', -.42, -.02, .13, -.16, 8); c.step('r', .06, .44, -.15, .10, -14); c.step('l', 1.66, 2.02, .42, -.02, 62, off=30, on=-10); c.step('r', 1.98, 2.36, .62, .20, 70, off=38, on=-14); c.step('l', 2.32, 2.72, 1.02, .05, 80, off=36)
    c.hip((-.5, (.02, -.02, -.80)), (-.2, (-.015, -.02, -.52)), (.1, (.02, -.025, -.25)), (.42, (0, -.05, -.10)), (1., (.02, -.385, -.18)), (1.5, (.025, -.39, -.18)), (1.85, (.12, -.09, -.08)), (2.15, (.36, -.03, .0)), (2.8, (.88, -.02, .10)))
    c.body((-.5, (0, 5, 0)), (.3, (0, 10, 0)), (1., (4, 54, 0)), (1.55, (4, 53, 0)), (2.0, (40, 12, 0)), (2.5, (76, 4, 0))); c.chest((-.5, (0, 8, 0)), (.35, (-3, 20, 0)), (1., (13, 85, 3)), (1.3, (11, 87, 4)), (1.55, (13, 84, 3)), (1.95, (32, 28, 2)), (2.4, (72, 8, 0)))
    c.look((-.5, (0, 12, 0)), (.2, (-4, 28, 0)), (.8, (-4, 66, 0)), (1.5, (-5, 68, 0)), (1.85, (35, 25, 0)), (2.3, (82, 4, 0)))
    c.swing = {'l': .3, 'r': .12}; carry = H((.28, .93, .10), 'grip3', palm=(-1, 0, 0), fingers=(0, -.9, .35), elbow=(.5, .1, -1))
    work = lambda t: np.c_[-.13 + .018 * np.sin((t - 1.) * 15), .175 + .010 * np.sin((t - 1.) * 15 + 1.2), .43 + .022 * np.sin((t - 1.) * 7.5)]
    c.hands('r', (-.5, carry), (.45, carry), (1.9, H((.27, .95, .16), 'grip3', palm=(-1, 0, 0), fingers=(0, -.8, .5), elbow=(.5, .1, -1))), (2.4, carry)); c.hold('r', 1.02, 1.56, fixed('r', work, bar_turn('r', (.12, -.20, .97), (1, .1, -.1)), 'bar', 'grip3', (-.7, .5, -.5)), fin=.42, fout=.34)
    c.hands('l', (-.4, DOWN), (.5, H((.27, .93, .12), 'relaxed', palm=(-1, 0, -.1), flex=8)), (2., H((.27, .93, .10), 'relaxed', palm=(-1, 0, -.1), flex=8)), (2.4, DOWN)); c.hold('l', .92, 1.52, on_thigh('l', along=.80, front=.092), fin=.38, fout=.34)

# ---------------------------------------------------------------------------- 14, 15, 17, 26, 27, 35: whole body
@clip(14, 1.3, jersey='black', view=-70, shots='rc29', rank='A')
def blastSit(c):
    """Sits on one heel with the other leg stretched along the deck, the rear arm swings over the head and points at the foot."""
    c.knee('l', -9, 99, .13, .315, back=4, toe=66); c.stand('l', .13, -.1); c.stand('r', -.13, .80, -10, heel=-54); c.out('r', (0, -2))
    c.hip((-.3, (0, 0, -.035)), (.10, (0, 0, -.030)), (.5, (0, 0, -.012)), (1.3, (0, 0, -.018))); c.body((0, (4, -14, 0)), (.18, (2, -15, 0)), (.55, (-3, 4, 0)), (1.2, (-3, 3, 0)))
    c.chest((-.2, (12, -20, 2)), (.12, (14, -23, 3)), (.36, (0, -4, 0)), (.60, (-16, 22, -3)), (1.05, (-14, 24, -3)), (1.35, (-10, 20, -2))); c.look((-.2, (-6, -12, 0)), (.2, (-6, -12, 0)), (.6, (-10, 18, 0)), (1.3, (-9, 20, 0)))
    spread = H((.665, 1.36, -.08), 'open', palm=(0, -1, .2), elbow=(0, -.6, -1))
    c.hands('l', (-.3, spread), (.0, spread), (.17, H((.40, 1.76, -.06), 'open', palm=(-.5, -.2, 1), elbow=(1, 0, -.6))), (.31, H((.20, 1.835, .16), 'open', palm=(-.2, -.6, 1), elbow=(1, 0, -.4))), (.46, H((.13, 1.50, .47), 'open', palm=(-.1, -1, .2), elbow=(1, -.4, 0))), (.62, H((.0, 1.265, .49), 'open', palm=(-.1, -1, -.3), elbow=(1, -.5, 0), flex=-6)), (1.05, H((.005, 1.25, .485), 'open', palm=(-.1, -1, -.3), elbow=(1, -.5, 0), flex=-4)), (1.5, H((-.03, 1.18, .42), 'relaxed', palm=(-.1, -1, -.3), elbow=(1, -.6, 0))))
    c.hands('r', (-.3, spread), (.05, spread), (.36, H((.54, 1.10, .10), 'open', palm=(-.6, -.6, .2), elbow=(.4, -.4, -1))), (.62, H((.36, .93, .06), 'relaxed', palm=(-.8, -.4, 0), elbow=(.5, 0, -1))), (1.4, H((.35, .92, .07), 'relaxed', palm=(-.8, -.4, 0), elbow=(.5, 0, -1))))
    c.hold('l', 1.26, 99, on_thigh('l', 'r', along=.86, front=.085, across=.6, out=-.2), fin=.24)
@clip(15, 1.3, jersey='green', view=165, shots='rc29', rank='A')
def blastKneel(c):
    """On one knee, upright: two thumbs, arms in, hand to the edge of the helmet, hand to the thigh."""
    kneeling(c, 'r', knee=(-.10, -.16), front=(.13, .33), back=-4, out=10); c.hip((-.3, (.01, 0, .03)), (.4, (0, 0, .02)), (.8, (-.008, 0, .02)), (1.4, (0, 0, .018))); c.body((0, (0, 4, 0)))
    c.chest((-.3, (-5, 2, -4)), (.08, (-6, 1, -5)), (.42, (3, 7, 1)), (.75, (6, 6, -3)), (1.15, (3, 9, 0))); c.look((-.3, (-8, -6, 0)), (.3, (0, -2, 0)), (.65, (8, 4, 2)), (1.2, (5, 6, 0)))
    c.hands('r', (-.3, H((.50, 1.56, .10), 'thumbUp', thumb=(-.2, 1, 0), fingers=(-.25, .35, 1), elbow=(.8, -1, -.2))), (.10, H((.505, 1.60, .10), 'thumbUp', thumb=(-.2, 1, 0), fingers=(-.25, .35, 1), elbow=(.8, -1, -.2))), (.36, H((.31, 1.36, .27), 'loose', thumb=(-.3, 1, .1), elbow=(1, -.6, -.2))), (.7, H((.30, 1.50, .20), 'flat', palm=(-.4, -.4, 1), elbow=(1, -.3, -.2))), (1.14, H((.34, 1.24, .30), 'relaxed', palm=(-.5, -1, .2), elbow=(1, -.4, -.3))), (1.32, H((.23, .90, .12), 'relaxed', palm=(-.6, -.3, -1), elbow=(1, -.1, -.6))))
    c.hold('r', .56, .99, palm_on_head('r', (.146, 1.640, .085), (-.34, .75, .18), (-.72, -.10, -.10), 'flat', (1, -.15, .0)), fin=.22, fout=.24)
    c.hands('l', (-.3, H((.56, 1.16, .16), 'thumbUp', thumb=(0, 1, -.1), elbow=(.3, -.4, -1))), (.10, H((.575, 1.18, .17), 'thumbUp', thumb=(0, 1, -.1), elbow=(.3, -.4, -1))), (.42, H((.32, 1.04, .30), 'loose', thumb=(-.3, 1, .1), elbow=(1, -.3, -.5))), (.9, H((.26, .98, .30), 'relaxed', palm=(-.3, -1, 0), elbow=(1, -.2, -.5))))
    c.hold('l', .66, 99, on_thigh('l'), fin=.26); c.hold('r', 1.30, 99, on_thigh('r', along=.10, front=.105, across=.25), fin=.20)
MEET = np.array([.0, 1.56, .45])
def five(c, first):
    """0.9 m apart, face to face. The palms meet at 0.30 s in the middle, 1.56 m up, and go on together for 0.1 s."""
    c.stand('r', -.13, .03 if first else -.03, -8); c.stand('l', .13, -.10 if first else .02, 14); up = lambda t: MEET + np.c_[-.02 * 0 * t, .10 * ease((t - .30) / .16), 0 * t] - (0, 0, .004)
    c.hip((-.4, (0, -.02, -.02)), (.05, (0, -.026, -.02)), (.30, (-.01, -.012, .045)), (.5, (0, -.016, .02)), (.8, (.01, -.018, -.005))); c.body((-.4, (-6, 1, 0)), (.05, (-9, 0, 0)), (.30, (9, 3, 0)), (.7, (2, 1, 0)))
    c.chest((-.4, (-14, 0, -2)), (.06, (-20, -1, -3)), (.30, (18, 6, 2)), (.5, (12, 4, 2)), (.75, (6 if first else 14, 3, 0))); c.look((-.4, (0, -3, 0)), (.3, (0, -7, 0)), (.7, (0, 1, 0)))
    c.hands('r', (-.4, H((.40, 1.63, .06), 'open', palm=(-.1, 0, 1), fingers=(.05, 1, -.10), elbow=(1, -.6, -.4))), (.05, H((.41, 1.66, .02), 'open', palm=(-.1, 0, 1), fingers=(.05, 1, -.2), elbow=(1, -.6, -.4))), (.30, H((.12, 1.60, .40), 'open', palm=(0, 0, 1), fingers=(0, 1, .0), elbow=(1, -.8, 0))), (.44, H((.12, 1.58, .36), 'open', palm=(0, 0, 1), fingers=(0, 1, .0), elbow=(1, -.8, 0))),
            (.57, H((.07, 1.40, .37), 'loose', palm=(-.2, -1, .2), fingers=(-.75, .25, .55), elbow=(1, -.7, .1))), (.75, H((-.055, 1.21, .285), 'relaxed', palm=(0, .1, -1), fingers=(-1, -.10, -.35), elbow=(1, -.75, .25))))
    c.hold('r', .30, .405, fixed('r', up, hand_turn('r', (.04, 1, .0), palm=(0, 0, 1)), 'palm', 'open', (-1, -.8, 0)), fin=.11, fout=.11)
@clip(17, .7, jersey='yellow', view=90, shots='rc74', rank='A', pair='highFiveB', gap=.9, grips='palms meet at (0, 1.56, 0.45) at 0.30 s')
def highFiveA(c):
    """The left person of a hand clap: afterwards folds the arms."""
    five(c, True); c.hands('l', (-.4, DOWN), (.15, H((.27, .93, .08), 'relaxed', palm=(-1, 0, -.1), flex=10)), (.42, H((.22, 1.05, .27), 'relaxed', palm=(-.6, 0, -1), elbow=(1, -.5, -.3))), (.74, H((-.075, 1.165, .25), 'relaxed', palm=(0, .15, -1), fingers=(-1, .12, -.45), elbow=(1, -.75, .25))))
@clip(17, .7, jersey='yellow', view=90, shots='rc74', rank='A', pair='highFiveA', gap=.9)
def highFiveB(c):
    """The right person: afterwards pulls the arm across the chest."""
    five(c, False); c.hands('l', (-.4, DOWN), (.3, H((.29, .92, .02), 'relaxed', palm=(-1, 0, -.1), flex=10)), (.7, DOWN))
@clip(27, .5, jersey='yellow', view=150, shots='rc23, rc47', rank='A')
def touchPoint(c):
    """Low on the front leg, the hand comes up from the deck to a level point with two fingers."""
    c.stand('l', .13, .33, 10); x, z, g = kneel_place('r', -.10, -.16, -4, 66); c.stand('r', x, z, g, heel=56); c.knee('r', -9, -.66, -.10, -.16, back=-4, up=.42); c.knee('r', 3.05, 99, -.10, -.16, back=-4, drop=.50); c.out('r', (0, 2)); c.out('l', (0, 10))
    c.hip((-.3, (.02, -.43, .02)), (.0, (.02, -.435, .03)), (.25, (.02, -.405, .0)), (.5, (.02, -.40, -.01))); c.body((-.3, (-4, 34, 0)), (.02, (-5, 34, 0)), (.32, (4, 20, 0)), (.55, (4, 19, 0)))
    c.chest((-.3, (6, 62, 0)), (.02, (7, 63, 0)), (.33, (20, 33, -2)), (.52, (17, 35, -2))); c.look((-.3, (0, 20, 0)), (.05, (0, 18, 0)), (.3, (0, 4, 0)), (.55, (0, 5, 0)))
    c.hands('r', (-.3, H((-.20, .335, .62), 'open', palm=(-.1, -1, -.2), elbow=(1, .3, -.5), world=True)), (.0, H((-.20, .325, .64), 'open', palm=(-.1, -1, -.2), elbow=(1, .3, -.5), world=True)), (.15, H((-.27, .55, .76), 'loose', palm=(-.2, -1, -.1), elbow=(1, -.2, -.4), world=True)), (.31, H((-.215, 1.035, .83), 'two', palm=(-.35, -1, 0), elbow=(1, -.8, 0), world=True, flex=-4)), (.50, H((-.20, 1.01, .84), 'two', palm=(-.35, -1, 0), elbow=(1, -.8, 0), world=True)))
    c.hold('l', -9, 99, on_thigh('l', along=.80, front=.088))
@clip(35, .7, loop=True, speed=4.5, jersey='green', view=90, shots='rc81, rc31', rank='A')
def runLow(c):
    """Runs low and fast with long flat strides, one hand free for a bar. 4.5 m/s, 3.15 m for a stride pair."""
    stride(c, .7, .55, .24, .075, start=.02, out=4, lift=.20, off=50, on=-6, flat=.06, rise=.16, mid=1.4)
    c.hip(*[(t, (0, y, z)) for t, y, z in ((.06, -.075, 0), (.19, -.115, -.01), (.30, -.095, .01), (.41, -.075, 0), (.54, -.115, -.01), (.65, -.095, .01))]); c.body((0, (0, 14, 0))); c.chest((.06, (0, 25, 0)), (.19, (0, 27, 0)), (.41, (0, 25, 0)), (.54, (0, 27, 0))); c.look((0, (0, 5, 0)))
    c.couple = .75; c.still = .5; c.swing = {'l': .30, 'r': .16}
    c.hands('l', (0, H((.235, 1.065, .20), 'loose', thumb=(-.2, 1, .1), elbow=(.45, -.3, -1)))); c.hands('r', (0, H((.255, 1.01, .20), 'grip3', thumb=(-.1, .6, .8), elbow=(.45, -.2, -1))))

# ---------------------------------------------------------------------------- 41: people who watch
def watcher(c, lean=0.):
    c.stand('l', .135, .03, 14); c.stand('r', -.13, .0, -13); c.hip((0, (-.024, -.012, 0)), (2.1, (-.018, -.012, .004)), (3.3, (.022, -.013, 0)), (5.2, (.016, -.012, .003))); c.body((0, (0, 0, -1.6)), (3.3, (0, 0, 1.5))); c.look((0, (0, 1, 0)), (3., (2, 0, 1)))
@clip(41, 6., loop=True, jersey='green', view=20, shots='rc24, rc30, rc60, rc68, rc78', rank='A')
def watchArms(c):
    """Stands with the arms crossed."""
    watcher(c); c.chest((0, (0, -1, .8)), (3.3, (1, -1.5, -.8)))
    c.hands('l', (0, H((-.075, 1.165, .245), 'relaxed', palm=(0, .15, -1), fingers=(-1, .12, -.45), elbow=(1, -.75, .25)))); c.hands('r', (0, H((-.055, 1.205, .285), 'relaxed', palm=(0, .1, -1), fingers=(-1, -.10, -.35), elbow=(1, -.75, .25))))
@clip(41, 6., loop=True, jersey='yellow', view=20, shots='rc24, rc30, rc60, rc68, rc78', rank='A')
def watchVest(c):
    """Stands with the thumbs hooked in the vest."""
    watcher(c); c.chest((0, (0, 0, 1)), (3.3, (0, -1, -1)))
    for s in 'lr': c.hands(s, (0, H((.185, 1.215, .215), 'hook', palm=(-.30, -.05, -1), fingers=(-.62, -.10, .02), elbow=(1, -.8, -.2))))
@clip(41, 6., loop=True, jersey='blue', view=20, shots='rc24, rc30, rc60, rc68, rc78', rank='A')
def watchSides(c):
    """Stands with the hands at the sides."""
    watcher(c); c.chest((0, (0, 1, .8)), (3.3, (0, .5, -.8)))
    for s in 'lr': c.hands(s, (0, DOWN), (3., H((.262, .902, .045), 'relaxed', palm=(-1, 0, -.2), elbow=(.55, 0, -1), flex=9)))
@clip(41, 1.6, jersey='green', view=20, shots='rc24, rc30, rc60, rc68, rc78', rank='A', overlay=True)
def followJet(c):
    """Only spine, neck and head: they follow a jet from the left to the right by 70 degrees in 0.6 s, then one sway in its wind."""
    c.still = 0; c.chest((-.1, (7, 0, 0)), (.05, (7.5, 0, 0)), (.72, (-7.5, 0, 0)), (.92, (-8, 3.2, 1.2)), (1.18, (-7.5, -1.2, -.4)), (1.5, (-7.5, 0, 0))); c.look((-.1, (35, 0, 0)), (0, (35, 0, 0)), (.30, (2, -4, 0)), (.60, (-35, 0, 0)), (.86, (-35.5, 3, 0)), (1.2, (-35, -.5, 0)), (1.6, (-35, 0, 0)))

# ---------------------------------------------------------------------------- 2 to 8: hand signals, the rest
def low(c):
    kneeling(c, knee=(.10, -.16), front=(-.13, .33), out=-10); c.hold('l', -9, 99, on_thigh('l', 'r', along=.97, front=.088, across=.75, out=-.1)); c.body((0, (0, 22, 0))); c.look((0, (-3, 24, 0)), (.8, (-6, 22, 0)), (1.5, (-5, 23, 0)))
@clip(2, 1.4, jersey='green', view=50, shots='rc76', rank='A')
def kneelThumb(c):
    """Low on one knee, bent over the front thigh, a thumb held out level."""
    low(c); c.hip((0, (-.01, 0, .02)), (.7, (-.014, 0, .032)), (1.4, (-.01, 0, .026))); c.chest((0, (8, 55, 0)), (.65, (10, 57.5, 0)), (1.4, (9, 56, 0)))
    c.hands('r', *[(t, H((-.215, y, z), 'thumbUp', thumb=(0, 1, -.15), elbow=(1, -.7, 0), world=True)) for t, y, z in ((-.2, .745, .83), (.35, .760, .845), (.75, .775, .865), (1.1, .765, .855), (1.4, .755, .845))])
@clip(2, 1.4, jersey='green', view=50, shots='rc69', rank='A')
def kneelThumbSwing(c):
    """The same person, the arm drops to 40 degrees below level and comes back three times."""
    low(c); P = 1.4 / 3; c.hip((0, (-.01, 0, .024)), (1.4, (-.012, 0, .028))); c.chest(*[(k * P + d, (8 + 3 * u, 55 - 3.5 * u, 1.5 * u)) for k in range(-1, 5) for d, u in ((-.05, 1), (P * .45, 0))])
    up, dn = H((-.225, .785, .845), 'thumbUp', thumb=(0, 1, -.15), elbow=(1, -.6, 0), world=True, dev=5), H((-.25, .44, .70), 'thumbUp', thumb=(0, .85, .5), elbow=(1, -.4, 0), world=True, dev=-6); c.hands('r', *[(k * P + d, h) for k in range(-1, 5) for d, h in ((0, up), (P * .5, dn))])
@clip(3, .9, jersey='white', view=10, shots='rc17', rank='B')
def lungeThumb(c):
    """Low lunge to the side, one arm from level to nearly straight up with a thumb. Play the second person 0.15 s later."""
    c.stand('l', .24, .02, 24); c.stand('r', -.70, -.02, -12); c.out('l', (0, 14)); c.hip((-.2, (.02, -.30, 0)), (.15, (.05, -.335, 0)), (.55, (.075, -.32, 0)), (1., (.07, -.322, 0))); c.body((-.2, (4, 14, -4)), (.5, (0, 10, 5)), (1., (0, 10, 4)))
    c.chest((-.2, (10, 18, 4)), (.16, (14, 19, 2)), (.56, (-4, 6, 21)), (.85, (-3, 7, 19))); c.look((-.2, (6, 4, 2)), (.5, (-4, -6, 10)), (1., (-3, -5, 9)))
    c.hands('l', (-.2, H((.63, 1.30, .14), 'thumbUp', thumb=(0, 1, .1), elbow=(.1, -1, -.6))), (.08, H((.63, 1.27, .15), 'thumbUp', thumb=(0, 1, .1), elbow=(.1, -1, -.6))), (.30, H((.56, 1.60, .12), 'thumbUp', thumb=(-.6, 1, 0), elbow=(.6, -.6, -.8))), (.52, H((.25, 1.845, .07), 'thumbUp', thumb=(-.25, 1, -.45), fingers=(-.45, .55, .75), elbow=(1, 0, -.6))), (.75, H((.27, 1.838, .07), 'thumbUp', thumb=(-.25, 1, -.45), fingers=(-.45, .50, .75), elbow=(1, 0, -.6))))
    c.hands('r', (-.2, H((.36, .98, .14), 'relaxed', palm=(-.7, -.6, 0), flex=8)), (.55, H((.40, 1.02, .02), 'open', palm=(-.6, -.8, 0), flex=0))); c.hold('r', -9, .05, on_thigh('r', along=.55), fout=.3)
@clip(4, 2.2, jersey='green', view=90, shots='rc16', rank='A')
def walkInThumb(c):
    """Walks in with a slight stoop, straightens, turns the head to the jet and shows a thumb at the chest. 1.2 m."""
    c.stand('r', -.10, -1.62, -6); c.stand('l', .10, -1.20, 6); c.step('r', -.47, -.07, -.10, -.70, -6); c.step('l', .02, .42, .10, -.24, 6); c.step('r', .52, .90, -.115, .16, -9, off=30); c.step('l', .98, 1.30, .12, .10, 12, off=22, on=-6, lift=.05)
    c.hip((-.5, (0, -.03, -1.32)), (-.05, (0, -.035, -.90)), (.42, (0, -.035, -.43)), (.85, (-.01, -.03, -.06)), (1.15, (.0, -.012, .085)), (1.45, (.012, -.006, .115)), (2.3, (.016, -.006, .12))); c.body((-.5, (0, 7, 0)), (.8, (0, 7, 0)), (1.3, (3, 1, 0)), (2.2, (4, 0, 0)))
    c.chest((-.5, (0, 21, 0)), (.75, (0, 20, 0)), (1.28, (6, 1, 0)), (1.55, (9, 2, -1)), (1.9, (10, 4, -1)), (2.3, (9, 3, -1))); c.look((-.5, (0, 22, 0)), (.72, (4, 18, 0)), (1.24, (42, -4, 2)), (2.3, (44, -5, 2))); c.swing = {'l': .30, 'r': .30}
    c.hands('l', (0, H((.265, .915, .09), 'relaxed', palm=(-1, 0, -.1), flex=8))); rest = H((.265, .915, .09), 'relaxed', palm=(-1, 0, -.1), flex=8)
    c.hands('r', (-.5, rest), (1.16, rest), (1.46, H((.255, 1.12, .27), 'loose', thumb=(-.1, 1, .1), elbow=(.4, -1, -.4))), (1.74, H((.215, 1.245, .285), 'thumbUp', thumb=(-.1, 1, -.1), fingers=(-.45, .25, 1), elbow=(.45, -1, -.4))), (1.92, H((.205, 1.25, .325), 'thumbUp', thumb=(-.1, 1, -.05), fingers=(-.4, .2, 1), elbow=(.45, -1, -.4))), (2.3, H((.21, 1.245, .305), 'thumbUp', thumb=(-.1, 1, -.05), fingers=(-.4, .2, 1), elbow=(.45, -1, -.4))))
@clip(5, .6, jersey='green', view=0, shots='rc45', rank='A')
def thumbHip(c):
    """Stands with the legs apart, a thumb beside the hip pushes 3 cm forward."""
    c.stand('l', .27, .02, 18); c.stand('r', -.27, .02, -18); c.hip((0, (0, -.055, 0)), (.32, (-.004, -.058, .008))); c.body((0, (0, 1, 0)), (.32, (4, 2, 0))); c.chest((0, (-3, 2, 0)), (.33, (4, 3.5, 0)), (.5, (3, 3, 0))); c.look((0, (5, 2, 0)))
    c.hands('r', *[(t, H((x, 1.095, z), 'thumbUp', thumb=(-.1, 1, 0), fingers=(.45, .06, 1), elbow=(.1, -.9, -.6))) for t, x, z in ((-.3, .385, .185), (.16, .383, .180), (.33, .390, .222), (.48, .388, .212))]); c.hands('l', (0, DOWN), (.4, H((.262, .902, .045), 'relaxed', palm=(-1, 0, -.15), elbow=(.55, 0, -1), flex=9)))
@clip(6, .5, jersey='green', view=20, shots='rc77', rank='A')
def thumbHigh(c):
    """A thumb climbs 15 cm over the heads, the forearm 15 degrees from upright, the wrist straight."""
    c.stand('l', .13, .03, 10); c.stand('r', -.12, -.03, -12); c.hip((-.2, (0, -.03, 0)), (.45, (-.01, -.002, .01))); c.body((0, (0, 0, 0))); c.chest((-.2, (-2, 1, 1)), (.45, (3, -3, -3)), (.7, (3, -2, -3))); c.look((0, (4, -6, 0)), (.5, (4, -9, 0)))
    c.hands('r', *[(t, H((x, y, .19), 'thumbUp', thumb=(-.15, 1, -.45), fingers=(-.45, .50, .80), elbow=(1, -.45, .0))) for t, x, y in ((-.35, .335, 1.58), (.0, .325, 1.625), (.45, .285, 1.775), (.7, .288, 1.768))]); c.hands('l', (0, DOWN))
@clip(7, .6, jersey='yellow', view=205, shots='rc25', rank='B')
def thumbOver(c):
    """A thumb ahead at the height of the chin, then the wind of the jet pushes the body and the hand sinks 5 cm."""
    c.stand('l', .14, .06, 12); c.stand('r', -.13, -.10, -14); c.hip((0, (0, -.02, .01)), (.33, (0, -.02, .01)), (.50, (.012, -.03, -.022)), (.75, (.008, -.028, -.012))); c.body((0, (0, 1, 0)), (.33, (0, 1, 0)), (.5, (3, -2, 1)))
    c.chest((0, (-4, 2, 0)), (.33, (-4, 2, 0)), (.49, (1, -5, 2.5)), (.72, (-1, -3, 1.5))); c.look((-.1, (10, 0, 0)), (.55, (-10, 0, 1)), (.9, (-11, 0, 0)))
    a = lambda y, z: H((.315, y, z), 'thumbUp', thumb=(-.1, 1, -.1), elbow=(1, -.35, 0)); c.hands('r', (-.2, a(1.455, .515)), (.35, a(1.455, .515)), (.55, a(1.365, .51)), (.8, a(1.37, .512))); c.hands('l', (0, DOWN), (.5, H((.30, .92, .02), 'relaxed', palm=(-1, 0, -.1), flex=10)))
@clip(8, .9, jersey='green', view=180, shots='rc19', rank='A')
def fingerUp(c):
    """The hand comes from the chin past the ear, the arm goes up with one finger."""
    c.stand('l', .13, .02, 10); c.stand('r', -.13, .0, -12); c.hip((-.2, (0, -.012, 0)), (.30, (.008, -.02, 0)), (.5, (-.012, .0, .004)), (1., (-.01, -.003, .004))); c.chest((-.2, (2, 4, 0)), (.28, (-6, 3, 3)), (.5, (2, -1, -5)), (.9, (2, 0, -4))); c.look((-.2, (0, 6, 0)), (.3, (-3, 0, 2)), (.52, (0, -6, 0)), (1., (0, -4, 0)))
    c.hands('r', (-.3, H((.11, 1.44, .27), 'loose', palm=(-.3, .1, -1), elbow=(1, -.8, 0))), (.02, H((.12, 1.46, .265), 'loose', palm=(-.3, .1, -1), elbow=(1, -.8, 0))), (.20, H((.255, 1.52, .20), 'point', palm=(-.8, 0, -.4), elbow=(1, -.7, -.2))), (.36, H((.30, 1.635, .085), 'point', palm=(-.8, 0, -.5), elbow=(1, -.4, -.2))), (.51, H((.262, 1.845, .055), 'point', palm=(-.9, 0, -.5), elbow=(1, 0, -.4))), (.70, H((.268, 1.835, .055), 'point', palm=(-.9, 0, -.5), elbow=(1, 0, -.4)))); c.hands('l', (0, DOWN))
def fists(c, late):
    c.stand('l', .14, .03, 12); c.stand('r', -.13, -.02, -14); L = late; c.hip((-.2 + L, (.01, -.012, 0)), (.40 + L, (-.012, -.018, .004)), (.8 + L, (-.008, -.014, .004))); c.chest((-.3 + L, (-8, -2, -6)), (.05 + L, (-9, -2, -7)), (.38 + L, (3, 1, -1)), (.7 + L, (2, 0, -2))); c.look((-.2, (-2, -8, 0)), (.45 + L, (2, -5, 0)))
    c.hands('r', (-.3 + L, H((.545, 1.655, .06), 'spread', palm=(-.1, 0, 1), elbow=(.6, -1, -.4))), (.02 + L, H((.555, 1.67, .05), 'spread', palm=(-.1, 0, 1), elbow=(.6, -1, -.4))), (.20 + L, H((.50, 1.66, .10), 'spread', palm=(-.2, 0, 1), elbow=(.9, -1, -.2))), (.36 + L, H((.415, 1.615, .15), 'open', palm=(-.25, 0, 1), fingers=(0, 1, .02), elbow=(1, -.62, .1))), (.47 + L, H((.41, 1.60, .155), 'fist', palm=(-.25, 0, 1), fingers=(0, 1, .06), elbow=(1, -.62, .1))), (.7 + L, H((.412, 1.605, .15), 'fist', palm=(-.25, 0, 1), fingers=(0, 1, .05), elbow=(1, -.62, .1)))); c.hands('l', (0, DOWN))
@clip(16, .7, jersey='yellow', view=0, shots='rc39', rank='A', pair='fistsCloseR', note='fistsCloseR starts 0.1 s later')
def fistsClose(c):
    """An open hand wide apart from the head comes in and closes to a fist. Right arm."""
    fists(c, 0)
@clip(19, .7, jersey='yellow', view=215, shots='rc73', rank='A')
def fistSwing(c):
    """A fist at the visor swings across and out, like a cheer, then two steps away."""
    c.stand('l', .12, .05, 8); c.stand('r', -.13, -.05, -10); c.step('l', .24, .54, .11, .42, 6); c.step('r', .56, .88, -.11, .86, -6); c.step('l', .92, 1.26, .10, 1.24, 4)
    c.hip((-.2, (.01, -.02, 0)), (.08, (.015, -.03, .01)), (.30, (-.01, -.012, .10)), (.55, (0, -.025, .34)), (.9, (0, -.02, .75)), (1.2, (0, -.02, 1.1))); c.body((-.2, (4, 2, 0)), (.08, (9, 2, 0)), (.30, (-7, 3, 0)), (.7, (0, 5, 0)))
    c.chest((-.2, (12, 2, 3)), (.07, (24, 3, 4)), (.29, (-22, -3, -4)), (.5, (-8, 5, 0)), (.75, (0, 8, 0))); c.look((-.2, (6, -4, 0)), (.1, (8, -2, 0)), (.3, (-10, -6, 0)), (.7, (0, 3, 0))); c.swing = {'l': .28, 'r': .1}
    c.hands('r', (-.25, H((.235, 1.60, .235), 'fist', palm=(-.5, -.3, -.8), elbow=(1, .15, .1))), (.0, H((.20, 1.605, .25), 'fist', palm=(-.5, -.3, -.8), elbow=(1, .2, .1))), (.125, H((-.02, 1.575, .335), 'fist', palm=(-.2, -.3, -.9), elbow=(1, .1, .4))), (.215, H((.40, 1.51, .42), 'fist', palm=(-.6, -.7, -.2), elbow=(1, -.4, .1))), (.305, H((.66, 1.475, .06), 'fist', palm=(-.2, -1, .3), elbow=(.4, -.8, -.6))), (.44, H((.43, 1.24, .12), 'fist', palm=(-.7, -.6, -.2), elbow=(.6, -.5, -1))), (.60, H((.27, 1.06, .14), 'loose', palm=(-1, -.1, -.2), elbow=(.5, -.2, -1))), (.8, H((.265, .93, .09), 'relaxed', palm=(-1, 0, -.1), elbow=(.5, 0, -1), flex=8)))
    c.hands('l', (-.2, H((.29, .97, .11), 'relaxed', palm=(-1, 0, -.1), flex=8)), (.3, H((.33, .95, -.04), 'loose', palm=(-1, 0, 0), flex=8)), (.7, H((.27, .94, .08), 'relaxed', palm=(-1, 0, -.1), flex=8)))
@clip(21, 1.4, jersey='green', view=0, shots='rc41', rank='A')
def waveSalute(c):
    """Rises into the picture with one wave, looks into the lens, salutes, drops the hand and nods."""
    c.stand('l', .15, .04, 10); c.stand('r', -.14, -.02, -12); c.hip((-.3, (0, -.36, -.03)), (-.05, (0, -.33, -.03)), (.30, (0, -.02, .005)), (.5, (0, -.012, 0)), (.9, (0, -.006, 0)), (1.2, (0, -.014, .004))); c.body((-.2, (0, 16, 0)), (.3, (0, 2, 0)), (.6, (0, 0, 0)))
    c.chest((-.2, (-6, 26, -2)), (.02, (-8, 22, -4)), (.30, (7, 3, 2)), (.55, (1, 0, 0)), (.75, (2, -2, 0)), (.95, (2, -2, 0)), (1.25, (0, 4, 0))); c.look((-.2, (-3, 8, 0)), (.30, (2, -2, 0)), (.55, (0, 0, 0)), (.92, (0, 0, 0)), (1.20, (0, 20, 0)), (1.5, (0, 18, 0)))
    c.hands('r', (-.2, H((.42, 1.72, .14), 'open', palm=(-.1, 0, 1), elbow=(1, -.5, -.3))), (.04, H((.42, 1.765, .13), 'open', palm=(-.1, 0, 1), elbow=(1, -.5, -.3), dev=-8)), (.17, H((.30, 1.63, .38), 'open', palm=(-.1, -.5, 1), elbow=(1, -.7, 0), flex=14)), (.30, H((.18, 1.27, .39), 'open', palm=(0, -1, .3), elbow=(1, -.7, 0), flex=10)), (.52, H((.235, 1.21, .32), 'relaxed', palm=(-.3, -1, 0), elbow=(1, -.7, -.2))), (.76, H((.29, 1.52, .26), 'flat', palm=(-.4, -.7, .4), elbow=(1, -.4, 0))), (1.0, H((.29, 1.45, .27), 'flat', palm=(-.5, -.8, .1), elbow=(1, -.4, 0))), (1.24, H((.27, .97, .12), 'relaxed', palm=(-1, 0, -.1), flex=8)), (1.45, DOWN))
    c.hold('r', .78, .93, palm_on_head('r', (.135, 1.652, .105), (-.62, .55, .15), (-.35, -.62, .50), 'flat', (1, -.35, .05)), fin=.19, fout=.17); c.hands('l', (-.2, H((.29, .95, .14), 'relaxed', palm=(-1, 0, -.1), flex=10)), (.5, DOWN), (1.4, DOWN))

# ---------------------------------------------------------------------------- 22 to 25: directors
def waves(t0, n, P, grip='open', hi=0., phase=0.):
    """The hand beckons: from an upright forearm it folds back towards the ear."""
    o = []
    for k in range(n): t = t0 + (k + phase) * P; o += [(t, H((.262, 1.63 + hi, .335), grip, palm=(-.12, .05, -1), fingers=(0, 1, .22), elbow=(1, -.55, .15))), (t + .44 * P, H((.255, 1.655 + hi, .235), grip, palm=(-.12, -.55, -1), fingers=(-.02, .80, -.52), elbow=(1, -.45, .1)))]
    return o
@clip(22, 2.0, jersey='yellow', view=180, shots='rc06', rank='A')
def beckonOne(c):
    """One arm level, the other beckons twice, then the first comes up and both beckon."""
    c.stand('l', .17, .05, 14); c.stand('r', -.16, -.05, -16); c.hip((-.3, (-.012, -.02, 0)), (.9, (.004, -.024, .004)), (1.3, (.01, -.016, 0)), (2., (-.006, -.02, 0))); c.body((0, (3, 1, 0)), (1.2, (-1, 1, 0))); c.chest((-.4, (5, 1, 1)), (0, (4, 2, 1)), (.17, (6, 0, 1)), (.37, (4, 2, 1)), (.54, (6, 0, 1)), (.95, (0, 1, 0)), (1.25, (-2, 2, 0)), (1.43, (-1, -1, 0)), (1.7, (-1, 2, 0)), (1.9, (0, -1, 0))); c.look((0, (2, -2, 0)), (1.2, (-3, -3, 0)), (2., (0, -2, 0)))
    c.hands('r', *waves(-.37, 3, .37), *waves(.76, 5, .40)); lvl = H((.672, 1.375, .07), 'open', palm=(0, -.25, 1), elbow=(0, -.7, -1)); c.hands('l', (-.4, lvl), (.35, H((.670, 1.36, .08), 'open', palm=(0, -.25, 1), elbow=(0, -.7, -1))), (.66, lvl), (.92, H((.50, 1.47, .30), 'open', palm=(-1, .1, .15), elbow=(.7, -1, 0))), *waves(1.14, 4, .42))
def point_beckon(c, grip, hold_, hi=0.):
    c.stand('l', .25, .04, 16); c.stand('r', -.25, -.04, -18); c.hip((0, (-.01, -.05, 0)), (1.6, (.012, -.052, 0))); c.body((0, (-2, 1, 0)), (1.6, (3, 1, 0))); c.chest((0, (-4.5, 1, 1)), (1.6, (5.5, 1, 1))); c.look((0, (1, -2, 0)), (1.6, (13, -2, 0)))
    c.hands('r', *waves(0, 4, .8, grip, hi)); c.hands('l', (0, H((.668, 1.372, .11), hold_, palm=(0, -1, .1), elbow=(0, -.7, -1))), (1.6, H((.668, 1.385, .10), hold_, palm=(0, -1, .1), elbow=(0, -.7, -1))))
@clip(23, 3.2, loop=True, jersey='yellow', view=195, shots='rc33, rc07', rank='A')
def pointBeckon(c):
    """One arm points level with the index finger, the other beckons every 0.8 s, the body turns 10 degrees with the jet."""
    point_beckon(c, 'open', 'point')
@clip(23, 3.2, loop=True, jersey='yellow', view=195, shots='rc07', rank='A', grips='wands')
def pointBeckonW(c):
    """The same with closed hands for wands."""
    point_beckon(c, 'grip3', 'grip3', -.03)
@clip(24, 3., loop=True, jersey='yellow', view=20, shots='rc31', rank='B')
def armHigh(c):
    """Stands on one leg's weight with one arm curved over the head, the palm to the front, swaying by 10 cm."""
    c.stand('l', .16, .06, 18); c.stand('r', -.12, -.02, -10); c.hip((0, (-.045, -.008, 0)), (1.5, (-.036, -.008, .004))); c.body((0, (0, 0, -3.5))); c.chest((0, (2, 0, 2.5)), (1.5, (-1, 0, -1.5))); c.look((0, (0, -4, 1)), (1.5, (3, -4, -1)))
    c.hands('r', (0, H((.262, 1.803, .10), 'open', palm=(-.1, -.25, 1), fingers=(-.62, .75, .12), elbow=(1, -.05, -.2))), (1.5, H((.09, 1.838, .115), 'open', palm=(-.1, -.3, 1), fingers=(-.82, .55, .15), elbow=(1, .05, -.2)))); c.hands('l', (0, DOWN), (1.5, H((.263, .905, .045), 'relaxed', palm=(-1, 0, -.15), elbow=(.55, 0, -1), flex=9)))
def up_two(t0, tilt): return H((.275, 1.60, .135), 'two', palm=(-.25 + tilt, 0, 1), fingers=(-.08 + .22 * tilt, 1, -.05), elbow=(1, -.75, .0)), t0
@clip(25, 4., loop=True, jersey='green', view=0, shots='rc03, rc14', rank='B')
def handsUp(c):
    """Both forearms upright beside the head with two fingers up, the hands turn now and then, not together."""
    watcher(c); c.chest((0, (0, 0, 1)), (2.2, (0, -1, -1)))
    c.hands('r', *[(t, up_two(t, k)[0]) for t, k in ((0, 0), (.9, 0), (1.25, .9), (1.6, -.1), (3.2, 0))]); c.hands('l', *[(t, up_two(t, k)[0]) for t, k in ((0, 0), (2.1, 0), (2.4, -.7), (2.75, .5), (3.1, 0))])
@clip(25, 4., loop=True, jersey='green', view=0, shots='rc14', rank='B')
def handsUpOne(c):
    """The same with one arm, for the people at the sides."""
    watcher(c); c.chest((0, (0, 0, 1)), (2.2, (0, -1, -1))); c.hands('r', *[(t, up_two(t, k)[0]) for t, k in ((0, 0), (1.4, 0), (1.75, .9), (2.1, -.1), (3.4, 0))]); c.hands('l', (0, DOWN), (2., H((.263, .905, .045), 'relaxed', palm=(-1, 0, -.15), elbow=(.55, 0, -1), flex=9)))

# ---------------------------------------------------------------------------- 11, 13, 18, 20, 28 to 31, 33: hands on things
@clip(11, .8, jersey='green', view=70, shots='rc34', rank='A', grips='hose 6 cm thick, the gloves close around it 0.10 m ahead of and behind the middle of hoseDrag, see Opening-Moves.json')
def pullHose(c):
    """Lifts a hose from knee height, leans back and takes two steps to the right with stretched arms."""
    c.stand('l', .17, .16, 10); c.stand('r', -.16, -.12, -24); c.step('r', .28, .53, -.44, -.22, -26, off=22, on=6, lift=.06); c.step('l', .52, .78, -.10, .10, 6, off=30, on=4, lift=.06); c.step('r', .80, 1.08, -.72, -.32, -28, off=26, on=6)
    c.hip((-.3, (0, -.25, -.16)), (.02, (0, -.24, -.16)), (.35, (-.03, -.10, -.15)), (.6, (-.20, -.12, -.21)), (.85, (-.36, -.12, -.27)), (1.2, (-.44, -.13, -.32))); c.body((-.3, (-2, 40, 0)), (.05, (-3, 38, 0)), (.38, (-12, -4, -5)), (.8, (-16, -11, -8)))
    c.chest((-.3, (-2, 72, 0)), (.05, (-4, 70, 0)), (.38, (-42, -1, -8)), (.6, (-49, -11, -11)), (.85, (-55, -14, -13)), (1.2, (-53, -12, -12))); c.look((-.3, (0, 50, 0)), (.1, (2, 40, 0)), (.42, (6, 8, 0)), (1., (8, 6, 0)))
    c.couple = .5
    for s in 'lr': c.hold(s, -9, 99, hose_hand(s))
def hose_line(t):
    """Middle of the grip and the way the hose goes ahead, in the space of the clip."""
    K = [(-.5, (-.01, .56, .33, 0, -.42, .90)), (.03, (-.01, .56, .33, 0, -.42, .90)), (.36, (-0.025, 0.88, 0.1, .06, -0.4, .91)), (.6, (-0.140, 0.88, 0.03, .14, -0.34, .92)), (.85, (-0.320, 0.87, -0.05, .20, -0.34, .92)), (1.25, (-0.410, 0.86, -0.12, .22, -0.34, .92)), (2.62, (-0.410, 0.86, -0.12, .22, -0.34, .92)), (3.06, (-.45, .60, .17, .1, -.42, .88)), (3.25, (-.45, .60, .17, .1, -.42, .88))]; X = gaussian_filter1d(curve([k[0] for k in K], [k[1] for k in K], t), .03 / (t[1] - t[0]) if len(t) > 1 else .01, axis=0, mode='nearest') if len(t) > 1 else curve([k[0] for k in K], [k[1] for k in K], t); return X[:, :3], unit(X[:, 3:])
def hose_hand(s):
    sg = 1 if s == 'l' else -1
    def fn(t, c): m, d = hose_line(t); return dict(q=bar_turn(s, d, np.array([-sg, -.05, 0.])), bar=m + d * 0.1 * sg, grip='grip6', elbow=np.array([.8, -.4, -1.]) if s == 'l' else np.array([-1., -.2, -.2]))
    return fn
@clip(13, .7, jersey='white', view=10, shots='rc53', rank='A', grips='handset as in handset; the right hand holds the cord, axis up')
def handsetCord(c):
    """Handset at the left ear, the right hand brings the cord down from above the head to the shoulder in one even movement."""
    c.stand('l', .125, .06, 14); c.stand('r', -.12, -.02, -16); c.hip((0, (-.02, -.012, 0))); c.body((0, (0, 1, -1.5))); c.chest((-.1, (4, 0, 3)), (.75, (4, 3, 0))); c.look((-.1, (20, 0, 6)), (.8, (24, 3, 5))); c.hold('l', -9, 99, palm_on_head('l', **PHONE))
    c.hands('r', (-.35, H((.165, 1.80, .19), 'grip3', palm=(-.3, 0, -1), fingers=(-.75, .55, .1), elbow=(1, -.2, -.1))), (-.02, H((.17, 1.795, .195), 'grip3', palm=(-.3, 0, -1), fingers=(-.75, .55, .1), elbow=(1, -.2, -.1))), (.35, H((.225, 1.60, .30), 'grip3', palm=(-.4, 0, -1), fingers=(-.75, .45, .25), elbow=(1, -.6, 0))), (.72, H((.215, 1.385, .335), 'grip3', palm=(-.4, 0, -1), fingers=(-.8, .30, .35), elbow=(1, -.9, .0))), (1., H((.215, 1.375, .335), 'grip3', palm=(-.4, 0, -1), fingers=(-.8, .30, .35), elbow=(1, -.9, .0))))
PASS = np.array([-.03, .97, .52])
def passing(c, first):
    c.stand('r', -.12, .08 if first else -.02, -8); c.stand('l', .13, -.10 if first else .06, 12); c.hip((-.3, (0, -.018, -.01)), (.45, (.004, -.02, -.02)), (.8, (-.01, -.034, .06)), (1.2, (0, -.02, 0))); c.body((-.3, (3, 3, 0)), (.4, (-6, 2, 0)), (.75, (12, 8, 0)), (1.25, (0, 3, 0)))
    c.chest((-.3, (0, 4, 0)), (.22, (8, 6, 0)), (.46, (-10, 3, 0)), (.76, (18, 15, 0)), (1.25, (0, 5, 0))); c.look((-.3, (0, 14, 0)), (.7, (0, 22, 0)), (1.3, (0, 10, 0))); c.hands('l', (0, DOWN), (.7, H((.275, .92, -.01), 'relaxed', palm=(-1, 0, -.1), flex=8)), (1.2, DOWN))
@clip(18, 1.2, jersey='black', view=90, shots='rc09', rank='A', pair='handPassB', gap=1.04, grips='gloves meet at (-0.03, 0.97, 0.52) from 0.74 to 0.90 s')
def handPassA(c):
    """The right person: the arm swings ahead, back past the hip, and ahead again to meet the other glove at the hip."""
    passing(c, True); c.hands('r', (-.3, H((.27, .93, -.02), 'relaxed', palm=(-1, 0, 0), flex=6)), (.0, H((.275, .925, -.03), 'relaxed', palm=(-1, 0, 0), flex=6)), (.22, H((.235, 1.0, .30), 'relaxed', palm=(-1, -.1, 0), flex=8)), (.47, H((.29, .95, -.17), 'loose', palm=(-1, 0, 0), flex=4)), (.74, H((.17, 1.0, .40), 'open', palm=(-1, .1, 0))), (1.05, H((.25, .98, .16), 'relaxed', palm=(-1, 0, 0), flex=8)), (1.3, DOWN)); c.hold('r', .74, .90, fixed('r', PASS, hand_turn('r', (.10, -.22, 1), palm=(1, .1, -.05)), 'palm', 'cup', (-.7, .1, -1)), fin=.20, fout=.22)
@clip(18, 1.2, jersey='black', view=90, shots='rc09', rank='A', pair='handPassA', gap=1.04, grips='gloves meet at (-0.03, 0.97, 0.52) from 0.74 to 0.90 s')
def handPassB(c):
    """The left person: waits, reaches ahead and takes the glove."""
    passing(c, False); c.hands('r', (-.3, DOWN), (.42, H((.27, .93, -.03), 'relaxed', palm=(-1, 0, 0), flex=6)), (.74, H((.17, 1.0, .40), 'open', palm=(-1, .1, 0))), (1.08, H((.25, .98, .12), 'loose', palm=(-1, 0, 0), flex=8)), (1.35, DOWN)); c.hold('r', .74, .90, fixed('r', PASS, hand_turn('r', (.10, -.10, 1), palm=(1, .1, -.05)), 'palm', 'cup', (-.7, .1, -1)), fin=.24, fout=.22)
@clip(20, 1.8, jersey='black', view=0, shots='rc37', rank='A', grips='bar of 1 m: left hand 0.12 m from its thin end, axis in Opening-Moves.json, toolBar')
def barShoulder(c):
    """Walks to the lens, turns past somebody at the right, swings a heavy bar up with the left hand and lays it across the shoulders."""
    c.stand('l', .11, -1.50, 6); c.stand('r', -.10, -1.05, -6); c.step('l', -.42, -.04, .10, -.56, 4); c.step('r', .06, .43, -.09, -.12, -4); c.step('l', .52, .86, .15, .06, 14, off=28); c.step('r', .98, 1.24, -.15, -.03, -14, off=16, on=-4, lift=.04)
    c.hip((-.5, (.02, -.03, -1.28)), (0, (.015, -.03, -.76)), (.45, (0, -.03, -.25)), (.75, (.01, -.035, -.03)), (1.0, (.02, -.022, .02)), (1.20, (.0, -.018, .01)), (1.36, (-.008, -.044, .006)), (1.55, (-.012, -.022, .006)), (1.9, (-.016, -.02, .006))); c.body((-.5, (0, 5, 0)), (.3, (-12, 5, 0)), (.62, (-14, 5, 0)), (.95, (8, 1, 0)), (1.4, (3, 1, 0)))
    c.chest((-.5, (0, 8, 0)), (.3, (-20, 7, 0)), (.68, (-24, 9, -3)), (1.0, (16, -5, -3)), (1.32, (5, 4, 1)), (1.45, (4, 5.5, 1.5)), (1.8, (4, 4, 1))); c.look((-.5, (0, 6, 0)), (.35, (-14, 5, 0)), (.8, (4, 6, 0)), (1.2, (6, 8, -2)), (1.45, (12, 6, 0)), (1.75, (42, -1, 0)), (2.2, (44, -1, 0))); c.swing = {'l': .10, 'r': .28}
    side = H((.30, .925, .08), 'grip3', palm=(-1, 0, 0), elbow=(.5, .1, -1), flex=4); c.hands('l', (-.5, side), (.60, H((.30, .93, .0), 'grip3', palm=(-1, 0, 0), elbow=(.5, .1, -1), flex=4)), (.82, H((.43, 1.10, .34), 'grip3', thumb=(0, 1, .45), fingers=(.1, -.1, 1), elbow=(.8, -.6, -.4))), (1.02, H((.50, 1.50, .20), 'grip3', thumb=(-.10, 1, -.05), fingers=(-.2, .5, 1), elbow=(1, -.7, -.2))), (1.18, H((.46, 1.60, .06), 'grip3', thumb=(-.55, .9, -.25), fingers=(.1, 1, .5), elbow=(.8, -.9, -.3))), (1.36, H((.42, 1.51, -.02), 'grip3', palm=(0, .2, 1), elbow=(.6, -1, -.4))))
    c.hold('l', 1.34, 99, on_chest('l', (.40, 1.505, -.035), (-.42, -.02, -.115), (0, .25, 1), 'grip3', (.6, -1, -.4)), fin=.22)
    c.hands('r', (-.5, DOWN), (1.0, H((.30, .95, -.02), 'relaxed', palm=(-1, 0, 0), flex=8)), (1.6, DOWN))
@clip(28, .6, jersey='green', view=90, shots='rc42', rank='A')
def squatReach(c):
    """Deep squat, heels a little up, back round: the hand goes from the shin back and out to a thumb."""
    c.stand('l', .15, .04, 16, heel=15); c.stand('r', -.15, .04, -16, heel=15); c.out('l', (0, 12)); c.out('r', (0, 12)); c.hip((0, (0, -.555, -.215)), (.5, (.01, -.555, -.220))); c.body((0, (0, 18, 0))); c.chest((-.2, (0, 58, 0)), (.16, (-2, 60, 0)), (.55, (10, 55, 3)), (.8, (9, 56, 3))); c.look((0, (0, 40, 0)), (.6, (5, 38, 0)))
    c.hands('l', (-.3, H((.21, .27, .24), 'relaxed', palm=(-1, 0, -.2), elbow=(1, .2, -.3), world=True)), (.16, H((.215, .265, .235), 'relaxed', palm=(-1, 0, -.2), elbow=(1, .2, -.3), world=True)), (.36, H((.44, .36, .12), 'loose', thumb=(.1, .5, .9), elbow=(.4, .3, -1), world=True)), (.58, H((.70, .60, -.21), 'thumbUp', thumb=(-.1, 1, .25), elbow=(.1, .0, -1), world=True)), (.8, H((.695, .595, -.205), 'thumbUp', thumb=(-.1, 1, .25), elbow=(.1, .0, -1), world=True)))
    c.hands('r', (0, H((-.09, .43, .34), 'relaxed', palm=(-.8, -.6, -.2), elbow=(1, -.1, -.3), world=True, flex=10)))
HINGE, BAR_LONG, DOWN_BAR = np.array([.02, .86, 1.16]), 1.07, lambda t: np.radians(5 + 40 * ease((t - .60) / .70))   # launch bar: upper end, length and angle below level
def on_bar(s, d):
    sg = 1 if s == 'l' else -1
    def fn(t, c): a = DOWN_BAR(t); w = np.c_[0 * a, -np.sin(a), -np.cos(a)]; return dict(q=bar_turn(s, w, np.array([.30, -1, 0.])) if s == 'l' else bar_turn(s, -w, np.array([1, -.05, 0.])), bar=HINGE + w * d, grip='grip6', elbow=np.array([sg * 1., -.1, -.6]))
    return fn
@clip(29, 2.2, jersey='green', view=90, shots='rc08', rank='A', grips='bar 6 cm thick, upper end at (0.02, 0.86, 1.16), left hand 0.40 m and right hand 0.77 m from it, angle in Opening-Moves.json, barLower')
def barPull(c):
    """Enters low from the left with one leg far out, takes the bar with both hands, pulls it down, sinks on one knee and holds."""
    c.stand('l', .92, -.34, -30); c.stand('r', .46, -.62, -50); c.step('r', -.36, -.02, *kneel_place('r', -.14, .10, -8, 68), off=26, on=-6); c.step('l', .08, .48, .16, .38, 2, off=40, on=-6)
    c.knee('r', 1.42, 99, -.14, .10, back=-8, toe=68, drop=.42)
    c.hip((-.5, (.74, -.20, -.40)), (-.05, (.36, -.23, -.24)), (.32, (.10, -.24, -.10)), (.62, (.0, -.25, .03)), (1.0, (0, -.33, .08)), (1.5, (0, -.40, .13)), (2.3, (0, -.40, .13))); c.body((-.5, (-55, 14, 0)), (.2, (-30, 18, 0)), (.6, (0, 20, 0)), (1.4, (2, 18, 0)))
    c.chest((-.5, (-45, 34, 0)), (.2, (-22, 44, 0)), (.62, (-4, 36, 0)), (1.0, (-3, 48, 0)), (1.35, (-2, 50, 0)), (2.2, (-3, 46, 0))); c.look((-.5, (-40, 12, 0)), (.3, (-8, 14, 0)), (1., (0, 26, 0)), (1.5, (1, 12, 0)), (2.3, (1, 10, 0))); c.couple = .5
    for s, d in (('l', .40), ('r', .77)): c.hold(s, .55 if s == 'l' else .60, 99, on_bar(s, d), fin=.30)
    c.hands('l', (-.5, H((.32, 1.0, .20), 'open', palm=(-.6, -.8, 0), flex=0)), (.35, H((.24, 1.15, .42), 'open', palm=(-.6, -.8, 0)))); c.hands('r', (-.5, H((.36, 1.0, .12), 'open', palm=(-.6, -.8, 0))), (.35, H((.26, 1.10, .36), 'open', palm=(-.6, -.8, 0))))
FITTING = np.array([-.05, .60, .46])
@clip(30, .5, jersey='green', view=60, shots='rc40', rank='A', grips='right palm under the bar at (-0.05, 0.600, 0.46) until 0.18 s, level bar along +Z, underside there')
def barFit(c):
    """Macro: the right glove pushes the holdback bar up on to its fitting, taps it with open fingers and leaves downwards."""
    kneeling(c, 'r', knee=(-.10, -.16), front=(.13, .33), back=-4, out=10); c.hold('l', -9, 99, on_thigh('l')); c.hip((0, (0, 0, .03))); c.body((0, (0, 12, 0))); c.chest((-.2, (6, 30, 0)), (.2, (8, 29, 0)), (.5, (4, 31, 0))); c.look((0, (0, 34, 0))); c.still = .3
    y = lambda t: FITTING + np.c_[0 * t, -.022 * (1 - ease((t + .02) / .17)) - .055 * ease((t - .19) / .06) * (1 - ease((t - .255) / .045)) - .20 * ease((t - .335) / .24), -.10 * ease((t - .335) / .24)]
    c.hold('r', -9, 99, fixed('r', y, hand_turn('r', (.62, .10, .78), palm=(0, 1, -.08)), 'palm', None, (-1, -1.1, -.2))); c.hands('r', (-.3, H((.1, 1.0, .4), 'cup')), (.17, H((.1, 1.0, .4), 'cup')), (.24, H((.1, 1.0, .4), 'open')), (.36, H((.1, 1.0, .4), 'open')), (.5, H((.1, 1.0, .4), 'relaxed')))
@clip(31, 3., loop=True, jersey='green', view=70, shots='rc10', rank='B', grips='left palm on top of the nose tire at (0.10, 0.56, 0.60)')
def gearHand(c):
    """Kneels beside the nose wheel with a glove on top of the tire, a small shift of the fingers, then still."""
    kneeling(c, 'l', knee=(.10, -.16), front=(-.13, .33), out=-10); c.hold('r', -9, 99, on_thigh('r')); c.hip((0, (0, 0, .035))); c.body((0, (-4, 10, 0))); c.chest((0, (-10, 26, 0)), (1.5, (-10, 27, 0))); c.look((0, (4, 24, 0)), (1.5, (0, 27, 0)))
    c.hold('l', -9, 99, fixed('l', (.10, .56, .60), hand_turn('l', (-.35, -.06, 1), palm=(0, -1, -.05)), 'palm', None, (.8, .2, -.6))); f, o_ = FINGERS['open'].copy(), FINGERS['open'].copy(); f[[0, 1, 3, 4, 6, 7, 9, 10]] += (10, 16, 13, 18, 14, 18, 14, 16); o_[:12] += 5; c.hands('l', *[(t, H((.2, 1.1, .4), g)) for t, g in ((0, o_), (.5, o_), (.68, f), (.92, o_), (2.4, o_))])
@clip(33, 4., loop=True, jersey='black', view=60, shots='rc46', rank='A', grips='right hand on top of an upright bar at (-0.22, 0.93, 0.36), axis up')
def leanBar(c):
    """Stands relaxed with one hand on top of an upright bar and the other in the vest. The head is free: add followJet at double speed."""
    c.stand('l', .16, -.06, 20); c.stand('r', -.12, .06, -6); c.hip((0, (.030, -.010, .01)), (2., (.024, -.010, .013))); c.body((0, (4, 2, 3.5))); c.chest((0, (-2, 7, -3)), (2., (-1, 6.5, -2.5))); c.look((0, (0, 1, 0)))
    c.hold('r', -9, 99, fixed('r', (-.22, .965, .36), hand_turn('r', (.18, -.35, 1), palm=(0, -1, -.35)), 'palm', 'cup', (-.7, .1, -1))); c.hands('l', (0, H((.185, 1.215, .215), 'hook', palm=(-.30, -.05, -1), fingers=(-.62, -.10, .02), elbow=(1, -.8, -.2))))

# ---------------------------------------------------------------------------- 26, 34, 36 to 40: moving through the picture
@clip(26, .7, jersey='yellow', view=60, shots='rc22', rank='A')
def dropKneel(c):
    """Runs in bent with a look back and an arm out, turns by 90 degrees and goes down on one knee and one hand."""
    c.stand('r', -.08, -2.30, 0); c.stand('l', .08, -1.50, 0); c.step('r', -.52, -.17, -.07, -.72, 0, lift=.18, off=56, mid=1.1); c.step('l', -.11, .27, .20, -.20, 64, lift=.16, off=56, mid=1.0, on=-12, flat=.08); c.step('r', .18, .46, *kneel_place('r', -.03, .01, 88, 66), lift=.12, off=42, mid=1.1, on=30, flat=.04)
    c.knee('r', .56, 99, -.03, .01, back=88, toe=66, drop=.20)
    c.hip((-.5, (0, -.12, -1.72)), (-.2, (0, -.13, -1.10)), (0, (0, -.13, -.72)), (.20, (-.02, -.17, -.36)), (.36, (.0, -.30, -.16)), (.52, (.025, -.43, -.10)), (.8, (.03, -.43, -.095))); c.body((-.5, (0, 16, 0)), (.05, (0, 16, 0)), (.30, (52, 20, 4)), (.52, (86, 26, 0)), (.8, (88, 25, 0)))
    c.chest((-.5, (4, 32, 0)), (.0, (12, 34, 0)), (.26, (54, 42, 0)), (.50, (78, 86, -20)), (.62, (80, 90, -22)), (.9, (80, 88, -22))); c.look((-.5, (40, 12, 0)), (.05, (52, 10, 0)), (.32, (66, 12, 0)), (.52, (84, 8, 0)), (.8, (86, 6, 0))); c.swing = {'l': .22, 'r': .22}
    c.hands('l', (-.5, H((.50, 1.30, .02), 'open', palm=(0, -1, .1), elbow=(.4, -.6, -1))), (.08, H((.56, 1.33, -.02), 'open', palm=(0, -1, .1), elbow=(.4, -.6, -1))), (.34, H((.52, 1.16, -.04), 'open', palm=(-.2, -1, .1), elbow=(.3, .1, -1))), (.62, H((.50, 1.14, -.22), 'relaxed', palm=(-.5, -1, 0), elbow=(.2, .5, -1))), (.8, H((.49, 1.12, -.23), 'relaxed', palm=(-.5, -1, 0), elbow=(.2, .5, -1))))
    c.hands('r', (-.5, H((.25, 1.08, .16), 'loose', thumb=(-.2, 1, .1), elbow=(.4, -.3, -1))), (.14, H((.27, 1.08, .20), 'open', palm=(-.6, -.6, 0), elbow=(.5, -.2, -1))), (.40, H((.24, .98, .40), 'open', palm=(-.2, -1, .1), elbow=(1, -.1, -.5))))
    c.hold('r', .50, 99, fixed('r', (.37, .066, .12), hand_turn('r', (.75, -.44, -.6), palm=(-.35, -1, .28)), 'palm', 'open', (-.3, .5, 1.)), fin=.27)
@clip(34, .8, jersey='green', view=20, shots='rc52', rank='B')
def riseWalk(c):
    """Rises from a bend, turns away and takes a long step to the right."""
    c.stand('l', .15, .08, 10); c.stand('r', -.14, -.06, -20); c.step('r', .42, .78, -.62, -.42, -118, off=34, on=-14); c.step('l', .72, 1.10, -1.12, -.42, -112, off=34, on=-14)
    c.hip((-.4, (0, -.12, -.12)), (.2, (0, -.11, -.12)), (.48, (-.04, -.03, -.05)), (.78, (-.40, -.05, -.24)), (1.1, (-.84, -.04, -.38))); c.body((-.4, (0, 36, 0)), (.2, (0, 34, 0)), (.5, (-42, 8, 0)), (.8, (-100, 9, 0)), (1.2, (-112, 8, 0))); c.chest((-.4, (4, 64, 0)), (.18, (2, 62, 0)), (.5, (-48, 14, 0)), (.8, (-104, 17, 0)), (1.2, (-112, 16, 0))); c.look((-.4, (0, 48, 0)), (.2, (-12, 40, 0)), (.46, (-68, 8, 0)), (.8, (-112, 8, 0)))
    c.hold('r', -9, .18, on_thigh('r', along=.86), fout=.26); c.hands('r', (-.4, H((.28, 1.0, .25), 'relaxed', palm=(-.5, -1, 0))), (.3, H((.29, .97, .16), 'relaxed', palm=(-.9, -.4, 0), flex=8)), (.6, DOWN)); c.hands('l', (-.4, H((.30, .96, .24), 'relaxed', palm=(-1, 0, -.1), flex=10)), (.5, DOWN)); c.swing = {'l': .3, 'r': .3}
def strides(c, v, P, n0, n1, swing, ahead, width, first='r', out=6, **k):
    """Steps from the n0-th to the n1-th at an even speed; at 0 s the hips are at z 0."""
    for n in range(n0, n1): s = first if n % 2 == 0 else ('l' if first == 'r' else 'r'); sg = 1 if s == 'l' else -1; t1 = n * P / 2; c.step(s, t1 - swing, t1, sg * width, v * t1 + ahead, sg * out, **k)
    for q in range(2): s = first if (n0 - 2 + q) % 2 == 0 else ('l' if first == 'r' else 'r'); sg = 1 if s == 'l' else -1; c.stand(s, sg * width, v * (n0 - 2 + q) * P / 2 + ahead, sg * out)
def pointing(c):
    v, P = 1.8, 1.04; strides(c, v, P, 0, 5, .41, .45, .095, off=60, on=-22, lift=.065, rise=.30, mid=.75); c.hip(*[(t, (0, -.038 + (.026 if k % 2 else 0), v * t)) for k, t in enumerate(np.arange(-.65, 2.0, P / 4) + .06)]); c.body((0, (0, 5, 0))); c.look((-.3, (0, 2, 0)), (.55, (-22, 6, 0)), (.95, (-14, 4, 0)))
    c.chest((-.4, (0, 7, 0)), (.3, (0, 7, 0)), (.62, (-16, 7, 2)), (1.0, (-5, 7, 0))); c.swing = {'l': .34, 'r': .20}; c.hands('l', (0, H((.265, .925, .07), 'relaxed', palm=(-1, 0, -.1), flex=8)))
    c.hands('r', (-.4, H((.27, .925, .05), 'relaxed', palm=(-1, 0, -.1), flex=8)), (.36, H((.275, .925, .0), 'relaxed', palm=(-1, 0, 0), flex=6)), (.54, H((.42, .97, -.12), 'open', palm=(-.5, .2, 1), elbow=(.3, -.2, -1))), (.70, H((.535, 1.035, -.06), 'open', palm=(-.45, .45, 1), elbow=(.2, -.3, -1), flex=-6)), (.86, H((.50, 1.0, -.02), 'open', palm=(-.6, .3, 1), elbow=(.3, -.2, -1))), (1.15, H((.28, .93, .05), 'relaxed', palm=(-1, 0, -.1), flex=8)))
@clip(36, 1.0, jersey='yellow', view=90, shots='rc72', rank='B')
def walkPoint(c):
    """Long steps at 1.8 m/s, the rear arm swings out to 45 degrees below level with an open hand."""
    pointing(c)
def pair(c, arms):
    stride(c, 32 / 30, .40, .41, .085, start=.05, lift=.055, off=58, on=-21, rise=.30, mid=.75); c.hip(*[(t, (0, y, 0)) for t, y in ((.02, -.030), (.287, -.006), (.553, -.030), (.82, -.006))]); c.body((0, (0, 3, 0))); c.chest((0, (0, 5, 0))); c.look((0, (0, 2, 0))); c.swing = {'l': arms[0], 'r': arms[1]}
    for s in 'lr': c.hands(s, (0, H((.245, .92, .075), 'relaxed', palm=(-1, 0, -.15), elbow=(.45, 0, -1), flex=8)))
@clip(37, 32 / 30, loop=True, speed=1.5, jersey='red', view=90, shots='rc82, rc59', rank='B', pair='walkPairB', note='play B 0.27 s later, 0.40 m to the side and 0.40 m behind')
def walkPairA(c):
    """Walks with the arms close to the body, 1.5 m/s."""
    pair(c, (.17, .15))
@clip(37, 32 / 30, loop=True, speed=1.5, jersey='red', view=90, shots='rc82, rc59', rank='B', pair='walkPairA')
def walkPairB(c):
    """The second person, with a little less in the arms and the head lower."""
    pair(c, (.12, .16)); c.K['look'] = [(0, (0, 7, 0))]; c.K['chest'] = [(0, (0, 7, 0))]
@clip(38, .9, jersey='green', view=90, shots='rc49, rc01', rank='B', note='the edge is 0.40 m high and stands at z 0.02 of the path at 0 s')
def stepAcross(c):
    """A step of 1.1 m over an edge of 0.4 m, for a picture of the legs only."""
    c.stand('l', .10, -.26, 5); c.stand('r', -.10, -.42, -5); c.step('r', .0, .42, -.10, .72, -5, lift=.50, off=30, on=-14, mid=.2, rise=.2); c.step('l', .40, .92, .10, .98, 5, lift=.56, off=50, on=-6, mid=1.1, rise=.22); c.step('r', .98, 1.36, -.10, 1.52, -5, off=36)
    c.hip((-.4, (.0, -.02, -.32)), (.0, (.012, -.03, -.24)), (.22, (.02, -.012, -.02)), (.45, (0, -.075, .40)), (.68, (-.02, -.02, .68)), (.95, (0, -.03, .94)), (1.3, (0, -.03, 1.3))); c.body((-.3, (0, 4, 0)), (.2, (0, -2, 0)), (.5, (0, 8, 0)), (1., (0, 5, 0))); c.chest((-.3, (0, 6, 0)), (.2, (0, 12, 0)), (.5, (0, 16, 0)), (1., (0, 7, 0))); c.look((0, (0, 22, 0)), (.8, (0, 8, 0))); c.swing = {'l': .2, 'r': .2}
@clip(39, .8, jersey='green', view=90, shots='rc38', rank='B')
def armIn(c):
    """An open hand comes in straight from the edge, sinks 20 cm and pushes further in. Only sleeve and glove are meant to be seen."""
    c.stand('l', .13, .10, 8); c.stand('r', -.13, -.10, -10); c.hip((-.2, (0, -.02, -.06)), (.30, (0, -.02, -.01)), (.8, (0, -.045, .10))); c.body((-.2, (-4, 2, 0)), (.8, (10, 9, 0))); c.chest((-.2, (-14, -2, 0)), (.30, (4, 5, 0)), (.8, (24, 20, 0))); c.look((0, (0, 2, 0)), (.8, (4, 10, 0)))
    c.hands('r', (-.3, H((.27, 1.20, .24), 'open', palm=(-.4, -1, 0), elbow=(1, -.5, -.4), world=True)), (.05, H((-.22, 1.36, .30), 'open', palm=(-.4, -1, 0), elbow=(1, -.5, -.4), world=True)), (.34, H((-.17, 1.45, .585), 'spread', palm=(-.15, -1, 0), elbow=(1, -.6, 0), world=True)), (.80, H((-.13, 1.25, .80), 'spread', palm=(-.1, -1, .1), elbow=(1, -.6, 0), world=True)), (1.1, H((-.13, 1.24, .80), 'spread', palm=(-.1, -1, .1), elbow=(1, -.6, 0), world=True))); c.K['r'][0] = (-.3, H((.24, 1.12, .20), 'relaxed', palm=(-.6, -1, 0), elbow=(.8, -.4, -.6)))
@clip(40, 1.1, jersey='black', view=20, shots='rc76', rank='B')
def signalLeave(c):
    """An arm straight up comes down to the chin, both forearms go ahead, then he bends and walks off to the left."""
    c.stand('l', .14, .02, 14); c.stand('r', -.13, -.02, -10); c.step('l', .60, .92, .52, .12, 72, off=30, on=-12); c.step('r', .90, 1.26, .98, .04, 86, off=42, on=-14); c.step('l', 1.24, 1.60, 1.50, .16, 88)
    c.hip((-.3, (-.01, -.006, 0)), (.35, (0, -.016, 0)), (.62, (.02, -.045, .02)), (.9, (.28, -.06, .06)), (1.25, (.72, -.05, .09)), (1.6, (1.18, -.04, .1))); c.body((0, (0, 0, 0)), (.5, (4, 3, 0)), (.9, (60, 12, 0)), (1.3, (86, 11, 0))); c.chest((-.2, (0, -2, -3)), (.35, (2, 3, 1)), (.6, (4, 8, 0)), (.86, (46, 24, 0)), (1.2, (82, 24, 0))); c.look((-.2, (0, -6, 0)), (.5, (6, 0, 0)), (.8, (62, 8, 0)), (1.2, (86, 8, 0))); c.swing = {'l': .2, 'r': .2}
    c.hands('r', (-.3, H((.235, 1.845, .05), 'open', palm=(-.2, 0, 1), elbow=(1, 0, -.4))), (.03, H((.235, 1.845, .05), 'open', palm=(-.2, 0, 1), elbow=(1, 0, -.4))), (.22, H((.33, 1.66, .24), 'open', palm=(-.6, -.3, .6), elbow=(1, -.4, 0))), (.41, H((.115, 1.44, .285), 'loose', palm=(-.4, -.3, -1), elbow=(1, -.8, .1))), (.62, H((.18, 1.225, .43), 'open', palm=(-.8, -.6, 0), elbow=(.8, -1, 0))), (.95, H((.27, 1.0, .20), 'relaxed', palm=(-1, -.2, 0), flex=8)), (1.3, DOWN)); c.hands('l', (-.2, DOWN), (.3, H((.28, .98, .16), 'relaxed', palm=(-1, 0, -.1), flex=8)), (.62, H((.185, 1.21, .425), 'open', palm=(-.8, -.6, 0), elbow=(.8, -1, 0))), (.95, H((.27, 1.0, .20), 'relaxed', palm=(-1, -.2, 0), flex=8)), (1.3, DOWN))

# ---------------------------------------------------------------------------- 42 to 45: crouching and seated
@clip(42, 4., loop=True, jersey='green', view=70, shots='rc78', rank='B', pair='crouchPairB', gap=-.72)
def crouchPairA(c):
    """The front person: deep crouch with the head down."""
    c.stand('l', .15, .06, 14, heel=16); c.stand('r', -.15, .0, -14, heel=20); c.hip((0, (-.01, -.525, -.20)), (2.1, (.012, -.53, -.195))); c.body((0, (0, 22, -1)), (2.1, (0, 23, 1))); c.chest((0, (0, 57, -1)), (2., (0, 59, 1))); c.look((0, (0, 52, 0)), (1.6, (5, 48, 0)), (2.8, (0, 53, 0)))
    for s, x, z in (('l', .055, .33), ('r', -.075, .30)): c.hands(s, (0, H((x, .405, z), 'relaxed', palm=(-.8, -.6, -.2), elbow=(1, -.1, -.3), world=True, flex=10)))
@clip(42, 4., loop=True, jersey='white', view=70, shots='rc78', rank='B', pair='crouchPairA', grips='the left hand lies on the shoulder of the front person, 0.72 m ahead')
def crouchPairB(c):
    """The rear person: on one knee, a hand on the shoulder in front, head down."""
    kneeling(c, 'l', knee=(.10, -.16), front=(-.13, .33), out=-10); c.hip((0, (-.006, 0, .03)), (2., (.006, 0, .035))); c.body((0, (0, 18, 0))); c.chest((0, (-4, 44, 0)), (2., (-4, 46, 0))); c.look((0, (0, 46, 0)), (1.8, (-4, 43, 0))); c.hold('r', -9, 99, on_thigh('r', along=.6)); c.hold('l', -9, 99, front_shoulder)
def front_shoulder(t, c):
    f = front_shoulder; f.c = getattr(f, 'c', None) or build('crouchPairA'); k = np.mod(t, 4.) * FPS; i = np.floor(k).astype(int) % 120; j = (i + 1) % 120; u = (k - np.floor(k))[:, None]; b = ID['spine_03']; i, j = i + f.c.about['way_in'], j + f.c.about['way_in']; g = lambda n: turn(f.c.D[n, b], np.array([.165, 1.455, -.015]) - REST[b]) + f.c.p[n, b]
    return dict(q=hand_turn('l', (-.10, -.12, 1), palm=(0, -1, -.25)), palm=g(i) * (1 - u) + g(j) * u + (0, 0, .72), grip='cup', elbow=np.array([.8, -.3, -.4]))
def sit(c): c.hip((0, (-.008, -.765, -.42)), (3., (.008, -.765, -.42)))
@clip(43, 6., loop=True, jersey='green', view=50, shots='rc78', rank='B')
def sitDeckA(c):
    """Sits on the deck with both knees up and the forearms on the knees."""
    c.stand('l', .17, .16, 8); c.stand('r', -.18, .10, -9); sit(c); c.body((0, (0, -14, 0))); c.chest((0, (0, 20, -1)), (3., (0, 22, 1))); c.look((0, (10, 6, 0)), (1.8, (12, 4, 0)), (3.4, (-16, 6, 0)), (5., (-14, 8, 0)))
    for s, z in (('l', .20), ('r', .16)): g = 1 if s == 'l' else -1; c.hands(s, (0, H((.10 * g if s == 'l' else -.12, .545, z), 'relaxed', palm=(-.2, -1, 0), elbow=(1, -.2, -.2), world=True, flex=14)))
@clip(43, 6., loop=True, jersey='green', view=50, shots='rc78', rank='B')
def sitDeckB(c):
    """Sits with one leg flat on the deck."""
    c.stand('l', .172, .096, 4.5); c.stand('r', -.20, .40, -14, heel=-56); c.out('r', (0, 16)); sit(c); c.body((0, (0, -14, 0))); c.chest((0, (-6, 4, -8)), (3., (-8, 6, -8))); c.look((0, (-10, 4, 0)), (2., (-14, 6, 0)), (3.6, (22, 3, 0)), (5.2, (20, 5, 0)))
    c.hands('l', (0, H((.13, .565, .14), 'relaxed', palm=(-.2, -1, 0), elbow=(1, -.2, -.2), world=True, flex=14))); c.hold('r', -9, 99, fixed('r', (-.30, .062, -.40), hand_turn('r', (-.9, -.42, -.35), palm=(-.40, -1, -.15)), 'palm', 'open', (-.3, .3, -1)))
def seated(c):
    """Chair 0.46 m high, boots flat, console 0.76 m high."""
    c.stand('l', .15, .42, 8); c.stand('r', -.15, .38, -8); c.hip((0, (0, -.385, -.05)))
@clip(44, 1.0, jersey='yellow', view=200, shots='rc50', rank='B', note='the mesh has a helmet; the bare head with a cap is a job for the model')
def sitConsole(c):
    """Seated at the control station: leans to the right, then turns the head to the right with the jet."""
    seated(c); c.body((0, (0, 4, 0)), (.5, (0, 5, -2))); c.chest((-.2, (0, 17, 0)), (.0, (0, 17, 0)), (.50, (-2, 18, -10)), (1.2, (-4, 18, -10))); c.look((-.2, (2, 8, 0)), (.05, (2, 8, 0)), (.5, (0, 6, -5)), (.98, (-30, 2, -6)), (1.4, (-31, 2, -6)))
    for s, g in (('l', 1), ('r', -1)): c.hold(s, -9, 99, fixed(s, (.05 * g, .795, .46), hand_turn(s, (-.8 * g, 0, 1), palm=(0, -1, 0)), 'palm', 'relaxed', (1. * g, -.9, -.1)))
@clip(45, 1.2, jersey='black', view=30, shots='rc21', rank='B', overlay=True)
def pilotLook(c):
    """Only spine, neck and head: from straight ahead by 60 degrees to the lens, then down to the side and 5 cm ahead."""
    c.still = 0; c.chest((-.1, (0, 0, 0)), (.32, (8, 0, 0)), (1.15, (10, 5.2, 0)), (1.6, (10, 5.2, 0))); c.look((-.1, (0, 0, 0)), (0, (0, 0, 0)), (.30, (60, -2, 0)), (.55, (62, 4, 0)), (1.15, (52, 28, 4)), (1.6, (52, 28, 4)))
@clip(45, 1.2, jersey='black', view=30, shots='rc05', rank='B', overlay=True)
def pilotGlance(c):
    """Only spine, neck and head: looks ahead and turns by 15 degrees."""
    c.still = 0; c.chest((-.1, (0, 0, 0)), (.7, (2, 0, 0)), (1.5, (2, 0, 0))); c.look((-.1, (0, 0, 0)), (.15, (0, 0, 0)), (.7, (15, 0, 0)), (1.5, (15.5, .5, 0)))

# ---------------------------------------------------------------------------- how each clip comes in and goes out
SIT = {'hip': [(-1.45, (-.02, -.30, -.20)), (-.95, (-.01, -.60, -.42)), (-.70, (-.008, -.71, -.53)), (-.45, (-.008, -.765, -.62))], 'body': [(-1.45, (0, 26, 0)), (-.95, (0, 6, 0)), (-.70, (0, -6, 0)), (-.45, (0, -13, 0))], 'chest': [(-1.45, (0, 48, 0)), (-.95, (-6, 34, -4)), (-.45, (-4, 14, -4))], 'look': [(-1.45, (0, 34, 0)), (-.95, (-10, 24, 0)), (-.45, (-6, 8, 0))]}
RISE = {'hip': [(.14, (-.008, -.762, -.62)), (.36, (-.008, -.72, -.57)), (.85, (0, -.56, -.36)), (1.30, (-.03, -.24, -.16))], 'body': [(.32, (0, -4, 0)), (.85, (0, 24, 0)), (1.30, (0, 20, 0))], 'chest': [(.35, (-4, 34, -3)), (.85, (-3, 56, -2)), (1.30, (0, 36, 0))], 'look': [(.35, (-6, 20, 0)), (.85, (0, 34, 0)), (1.30, (0, 20, 0))]}
FLOOR = H((.34, .60, -.30), 'open', palm=(0, -1, 0), elbow=(.4, .1, -1)); KNEES = H((.17, 1.16, .43), 'relaxed', palm=(-.2, -1, 0), elbow=(1, -.2, -.3))
def sitting(z, **k): return dict(shift=(0, z), into=2.1, back=1.95, pre={**SIT, 'l': [(-1.4, KNEES), (-.8, KNEES)], **({'r': [(-1.4, KNEES), (-.8, KNEES)]} if 'r' not in k else {})}, post={**RISE, 'l': [(.4, KNEES), (1.1, KNEES)], **({'r': [(.4, KNEES), (1.1, KNEES)]} if 'r' not in k else {})}, **{n: v for n, v in k.items() if n != 'r'})
K, KR = dict(start='kneel', into=.8, back=.8), dict(start='kneelR', into=.8, back=.8); S = dict(start='stand', into=1.0, back=.85)
ACROSS = [(-.52, H((.20, .98, .36), 'relaxed', palm=(-.2, -1, 0), elbow=(1, -.2, -.3))), (-.2, H((.10, .98, .40), 'relaxed', palm=(-.2, -1, 0), elbow=(1, -.2, -.3)))]; EAR = [(-.62, H((.33, 1.33, .33), 'phone', palm=(-1, 0, -.1), elbow=(.8, -1, -.1))), (-.30, H((.24, 1.53, .16), 'phone', palm=(-1, 0, -.1), elbow=(.8, -1, .2)))]; BACK = {'l': [(.05, ACROSS[1][1]), (.32, ACROSS[0][1])]}
WAYS.update(kneelThumb={**K, 'during': {'l': ACROSS[1][1]}, 'hold': 2., 'pre': {'l': ACROSS}, 'post': BACK}, kneelThumbSwing={**K, 'during': {'l': ACROSS[1][1]}, 'at': 0., 'hold': 1.4, 'keep': 1.4, 'pre': {'l': ACROSS}, 'post': BACK}, lungeThumb={**S, 'into': 1.2, 'hold': 1.6, 'back': 1.05}, walkInThumb=dict(start='walk', stop='stand', hold=2., end=(0, .205, 0)), thumbHip={**S, 'hold': 2.}, thumbHigh={**S, 'hold': 2.}, thumbOver={**S, 'at': .8, 'hold': 1.4}, fingerUp={**S, 'hold': 1.6},
    fistsClose={**S, 'into': 1.1, 'hold': 1.6}, fistSwing={**S, 'stop': 'stand', 'at': 1.32, 'hold': 0., 'back': .75, 'end': (0, 1.31, 0)}, waveSalute={**S, 'at': 1.45, 'hold': 0., 'back': .6}, beckonOne={**S, 'into': 1.1, 'at': 2.02, 'hold': 0.}, pointBeckon=S, pointBeckonW=S, armHigh={**S, 'lead': 'l'}, handsUp=S, handsUpOne=S,
    pullHose={**S, 'into': 1.1, 'at': 1.25, 'hold': 1.4, 'back': 1.4, 'end': (-.41, -.02, -10), 'leave': {'l': (.46, .34), 'r': (.44, .34)}, 'steps_out': (.72, 1.02), 'post': {'hip': [(.42, (-.40, -.25, -.16)), (.62, (-.40, -.20, -.12))], 'body': [(.42, (-10, 34, 0)), (.60, (-10, 30, 0))], 'chest': [(.42, (-9, 66, 0)), (.60, (-9, 56, 0))], 'look': [(.42, (-6, 46, 0)), (.7, (-8, 30, 0))]}},
    handset={**S, 'during': {'l': EAR[1][1]}, 'into': 1.1, 'pre': {'l': EAR}, 'post': {'l': [(.02, EAR[1][1]), (.34, EAR[0][1])]}}, handsetCord={**S, 'during': {'l': EAR[1][1]}, 'hold': 1.6, 'into': 1.25, 'pre': {'l': EAR}, 'post': {'l': [(.02, EAR[1][1]), (.34, EAR[0][1])]}}, blastSit={**K, 'shift': (-.03, -.475), 'at': 1.5, 'hold': 1.4, 'back': .95, 'into': .9}, blastKneel={**KR, 'at': 1.55, 'hold': 0., 'back': .5}, highFiveA={**S, 'hold': 1.6}, highFiveB={**S, 'hold': 0.}, handPassA={**S, 'at': 1.3, 'hold': 0., 'back': .5}, handPassB={**S, 'at': 1.3, 'hold': 0., 'back': .5},
    barShoulder=dict(start='walk', stop='stand', hold=1.8, back=1.2, end=(0, .09, 0), post={'l': [(.10, H((.44, 1.58, .04), 'grip3', thumb=(-.6, .9, -.25), fingers=(.1, 1, .5), elbow=(.8, -.9, -.3))), (.38, H((.50, 1.48, .20), 'grip3', thumb=(-.10, 1, -.05), fingers=(-.2, .5, 1), elbow=(1, -.7, -.2))), (.72, H((.42, 1.08, .30), 'grip3', thumb=(0, 1, .45), fingers=(.1, -.2, 1), elbow=(.8, -.6, -.4)))]}, leave={'l': (.02, .26)}), dropKneel=dict(start='run', stop='kneelR', at=.85, hold=1.2, back=1.2, steps_out=(.30, .30), end=(.126, -.0955, 92), leave={'r': (.02, .42)}, post={'l': [(.34, H((.50, 1.22, .10), 'relaxed', palm=(-.5, -1, 0), elbow=(.4, -.4, -1))), (.62, H((.36, 1.05, .30), 'relaxed', palm=(-.3, -1, 0), elbow=(.8, -.3, -.8))), (.82, H((.28, 1.07, .32), 'relaxed', palm=(-.3, -1, 0), elbow=(1, .1, -.6)))], 'r': [(.18, H((.36, 1.32, .36), 'open', palm=(-.2, -.3, 1), fingers=(.2, 1, .2), elbow=(1, .1, -.3))), (.46, H((.36, 1.28, .34), 'relaxed', palm=(-.4, -.6, .6), fingers=(0, .6, .8), elbow=(1, .1, -.5))), (.84, H((.33, 1.0, .20), 'relaxed', palm=(-.6, -.8, 0), elbow=(.8, 0, -.8)))]}), touchPoint={**KR, 'at': .62, 'hold': 1.4, 'back': 1.1},
    squatReach={**S, 'shift': (0, -.10), 'into': 1.2, 'hold': 1.5, 'back': 1.0}, barPull=dict(start='stand', stop='kneelR', into=1.0, begin=(.69, -.48, -40), hold=1.4, back=1.1, end=(-.051, .267, -4), leave={'l': (.04, .3), 'r': (.04, .3)}, steps_out=(.16, .16), post={'l': [(.42, H((.32, 1.14, .36), 'relaxed', palm=(-.3, -1, 0), elbow=(1, .1, -.6))), (.70, H((.28, 1.07, .32), 'relaxed', palm=(-.3, -1, 0), elbow=(1, .1, -.6)))]}), barFit={**KR, 'at': .62, 'hold': 0.}, gearHand=K, shuttleReach=dict(start='walk', stop='walk', back=0.), leanBar=S, riseWalk={**S, 'stop': 'walk', 'back': 0.}, signalLeave={**S, 'stop': 'walk', 'back': 0.}, walkPoint=dict(start='walk', stop='walk', back=0.),
    watchArms=S, watchVest=S, watchSides=S, crouchPairA={**S, 'shift': (0, -.10), 'into': 1.2, 'back': 1.0}, crouchPairB=K, sitDeckA=sitting(-.22), sitDeckB=sitting(-.17, r=1, steps_in=(-1.0, -1.72), take={'r': (-.06, .50)}, leave={'r': (.0, .30)}, steps_out=(.35, 1.4)))
GAIT, FILM = ('pushLow', 'pushSide', 'pushUpright', 'runLow', 'walkPairA', 'walkPairB'), ('stepAcross', 'armIn', 'sitConsole')      # joined by the gait of the scene; for the film alone

# ---------------------------------------------------------------------------- writing
def pack(clips, stem='Crew-Opening'):
    """The two files, in the format of Crew-Motion."""
    rows, meta, at_ = [], {}, 0
    for n, (c, m) in clips.items():
        i = dict(start=at_, frames=c.frames, item=CLIPS[n][1], rank=c.about.get('rank', 'B'), length=c.length); q = c.about.get('whole')
        if q: i.update(start=at_ + c.about['way_in'], frames=q, loop=True, wayIn=dict(start=at_, frames=c.about['way_in']), wayOut=dict(start=at_ + c.about['way_in'] + q, frames=c.about['way_out']))
        elif CLIPS[n][3]: i['loop'] = True
        else: i['once'] = True; i['zero'] = round(-c.T0, 4)
        if c.hold_: i['hold'] = [round(v, 4) for v in c.hold_]
        i['in'], i['out'] = [c.about.get(k) or ('gait' if n in GAIT else 'overlay' if c.about.get('overlay') else 'film') for k in ('in', 'out')]
        if c.speed: i['speed'] = c.speed
        elif np.abs(c.route).max() > 1e-6: i['path'] = [[round(float(v), k) for v, k in zip(r, (4, 4, 2))] for r in c.route]
        for k in ('jersey', 'shots', 'pair', 'gap', 'grips', 'note'):
            if k in c.about: i[k] = c.about[k]
        if c.about.get('overlay'): i['overlay'] = True
        i['slide'] = round(max([0] + list(m['slide_mm'].values())) / 1000, 4); meta[n] = i; at_ += c.frames; rows.append(c.rows(overlay=c.about.get('overlay')))
    late = dict(fistsClose=.1)
    for n in [n for n in clips if n not in FILM and not n.startswith('kneelSweep')]:                       # the other side needs no rows of its own
        flip = lambda v: {'kneel': 'kneelR', 'kneelR': 'kneel'}.get(v, v); i = dict(mirror=n, item=meta[n]['item'], **{'in': flip(meta[n]['in']), 'out': flip(meta[n]['out'])})
        if n in late: i['late'] = late[n]
        if 'pair' in meta[n]: i['pair'] = n if meta[n]['pair'] == n + 'R' else meta[n]['pair'] + 'R'
        meta[n + 'R'] = i
    np.concatenate(rows).tofile(os.path.join(WEB, stem + '.bin')); json.dump({**{k: INFO[k] for k in ('fps', 'bones', 'above', 'rest', 'neck', 'grip')}, 'frames': at_, 'clips': meta}, open(os.path.join(WEB, stem + '.json'), 'w'), separators=(',', ':')); return at_

def one(n): c = build(n); m = measure(c, MESH); c.holds = c.after = []; c.about = {k: v for k, v in c.about.items() if not callable(v)}; return n, (c, m)
if __name__ == '__main__':
    from multiprocessing import Pool
    names = sys.argv[1:] or list(CLIPS)
    with Pool(4) as pool: done = dict(pool.imap(one, names))
    for n, (c, m) in done.items(): print(n, json.dumps(m))
    if not sys.argv[1:]: json.dump({n: m for n, (c, m) in done.items()}, open(os.path.join(HERE, '..', 'Review', 'opening', 'measured.json'), 'w'), indent=1); print(pack(done), 'frames')
