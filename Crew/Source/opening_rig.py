"""The solver behind opening.py: key poses to turns of the 53 bones, and the measurements that a finished clip has to pass.
NumPy and SciPy only, no Blender. Skeleton: Crew/Web/Crew-Motion.json, never written.
Space: metres, Y up, the person faces +Z, the left hand is at +X, the deck is at y 0. Angles are given in degrees.

What makes a movement look like a body and not like a machine:
- every part has its own keys. A key of the arm does not stop the hips
- the hips start, the chest follows, then the arm, the hand and last the fingers (LATE)
- a part swings a little past its key and settles, light parts more than heavy ones (SPRING)
- the gaze is held in space while the chest moves under it
- boots stand on fixed marks. A heel rolls up about the toe before the boot leaves
- somebody who holds still breathes and shifts weight"""
import json, math, os, struct, numpy as np
from scipy.ndimage import gaussian_filter1d, maximum_filter1d
HERE = os.path.dirname(os.path.abspath(__file__)); WEB = os.path.join(HERE, '..', 'Web')
INFO = json.load(open(os.path.join(WEB, 'Crew-Motion.json'))); FPS = INFO['fps']; BONES = INFO['bones']; ID = {b: i for i, b in enumerate(BONES)}; ABOVE = INFO['above']; REST = np.array(INFO['rest']); NB = len(BONES)
FINE = 8                                                     # steps per stored frame while springs and curves are worked out
PAD = .5                                                     # seconds before and after the film's 0 and end
rad = math.radians

# ---------------------------------------------------------------------------- small mathematics on arrays (..., n)
def unit(v): return v / np.maximum(1e-12, np.linalg.norm(v, axis=-1, keepdims=True))
def dot(a, b): return (a * b).sum(-1, keepdims=True)
def qmul(a, b):
    ax, ay, az, aw = np.moveaxis(np.asarray(a, float), -1, 0); bx, by, bz, bw = np.moveaxis(np.asarray(b, float), -1, 0)
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qinv(q): return np.asarray(q) * np.array([-1, -1, -1, 1.])
def turn(q, v): q = np.asarray(q, float); v = np.asarray(v, float); u = q[..., :3]; t = 2 * np.cross(u, v); return v + q[..., 3:] * t + np.cross(u, t)
def qaxis(axis, a): a = np.asarray(a, float)[..., None] / 2; return np.concatenate([np.broadcast_to(unit(np.asarray(axis, float)), a.shape[:-1] + (3,)) * np.sin(a), np.cos(a)], -1)
def ypr(a):
    """Degrees (left, forward, lean to the left) to a turn: first the lean, then forward, then left."""
    a = np.radians(np.asarray(a, float)); return qmul(qaxis((0, 1, 0), a[..., 0]), qmul(qaxis((1, 0, 0), a[..., 1]), qaxis((0, 0, 1), -a[..., 2])))
def frame(x, n):
    """Turn that takes X to x and Y as near as possible to n."""
    x = unit(x); y = unit(n - x * dot(n, x)); return qmat(np.stack([x, y, np.cross(x, y)], -1))
def qmat(m):
    m = np.asarray(m, float); sh = m.shape[:-2]; m = m.reshape(-1, 3, 3); q = np.empty((len(m), 4)); t = np.stack([m[:, 0, 0], m[:, 1, 1], m[:, 2, 2], m.trace(axis1=1, axis2=2)], 1); c = t.argmax(1)
    for i in range(3):
        k = c == i; j, l = (i + 1) % 3, (i + 2) % 3; a = m[k]; q[k, i] = 1 + 2 * a[:, i, i] - t[k, 3]; q[k, j] = a[:, j, i] + a[:, i, j]; q[k, l] = a[:, l, i] + a[:, i, l]; q[k, 3] = a[:, l, j] - a[:, j, l]
    k = c == 3; a = m[k]; q[k] = np.stack([a[:, 2, 1] - a[:, 1, 2], a[:, 0, 2] - a[:, 2, 0], a[:, 1, 0] - a[:, 0, 1], 1 + t[k, 3]], 1); return unit(q).reshape(sh + (4,))
def slerp(a, b, k):
    k = np.asarray(k, float); k = k[..., None] if k.ndim else k; s = np.where(dot(a, b) < 0, -1., 1.); b = b * s; c = np.clip(dot(a, b), -1, 1); o = np.arccos(c); s = np.sin(o); near = s < 1e-4; d = np.where(near, 1, s)
    return unit(np.where(near, a * (1 - k) + b * k, (np.sin((1 - k) * o) * a + np.sin(k * o) * b) / d))
def ease(t): t = np.clip(t, 0, 1); return t * t * t * (10 - 15 * t + 6 * t * t)
def even(q): q = np.array(q); s = np.cumprod(np.where((q[1:] * q[:-1]).sum(-1) < 0, -1, 1), 0); q[1:] *= s[..., None]; return q
def twist(q, axis):
    """Angle of the part of q about a unit axis, in (-pi, pi]."""
    v = (q[..., :3] * axis).sum(-1); s = np.where(q[..., 3] < 0, -1, 1); return 2 * np.arctan2(v * s, np.abs(q[..., 3]))

# ---------------------------------------------------------------------------- the skeleton at rest
NEXT = {'pelvis': 'spine_01', 'spine_01': 'spine_02', 'spine_02': 'spine_03', 'spine_03': 'neck_01', 'neck_01': 'head'}
for s in 'lr':
    NEXT |= {f'clavicle_{s}': f'upperarm_{s}', f'upperarm_{s}': f'lowerarm_{s}', f'lowerarm_{s}': f'hand_{s}', f'hand_{s}': f'middle_01_{s}', f'thigh_{s}': f'calf_{s}', f'calf_{s}': f'foot_{s}', f'foot_{s}': f'ball_{s}'}
at = lambda b: REST[ID[b]]
way = lambda b: unit(at(NEXT[b]) - at(b))
L1, L2 = (float(np.linalg.norm(at(b) - at(a))) for a, b in (('thigh_l', 'calf_l'), ('calf_l', 'foot_l')))
A1, A2 = (float(np.linalg.norm(at(b) - at(a))) for a, b in (('upperarm_l', 'lowerarm_l'), ('lowerarm_l', 'hand_l')))
PALM = {}                                                    # out of the palm, at rest
for s in 'lr':
    f = way('hand_' + s); n = unit(np.cross(f, at('pinky_01_' + s) - at('index_01_' + s))); PALM[s] = -n if n[0] * (1 if s == 'l' else -1) > 0 else n
THUMB = {s: unit(np.cross(PALM[s], way('hand_' + s)) * (1 if s == 'l' else -1)) for s in 'lr'}   # towards the thumb, across the hand
GRIP = {s: (np.array(INFO['grip'][s][0]), unit(np.array(INFO['grip'][s][1]))) for s in 'lr'}     # middle of a closed hand and its bar, towards the thumb
SOLE = .030; ANKLE = at('foot_l')[1] + SOLE; KNEE = .078                          # the sole of the mesh lies 3 cm below the bones' deck; height of the ankle of a flat boot, and of the knee joint of a kneeling leg over the trousers

# ---------------------------------------------------------------------------- fingers
# For each finger the bend of its three joints in degrees, then the spread. Thumb: across, bend 1, bend 2, bend 3.
def hand(i, m, r, p, thumb, spread=0.): return np.array([*i, *m, *r, *p, *thumb, spread], float)
FINGERS = {
    'relaxed': hand((14, 22, 12), (20, 28, 15), (25, 32, 17), (28, 34, 18), (4, 6, 10, 8), .15),
    'open': hand((4, 6, 4), (3, 6, 4), (5, 8, 5), (6, 9, 6), (-10, -4, 2, 0), .55),
    'spread': hand((-2, 6, 4), (0, 5, 4), (0, 6, 4), (-2, 8, 5), (-22, -8, 0, 0), 1.),
    'flat': hand((0, 2, 2), (0, 2, 2), (0, 2, 2), (0, 2, 2), (16, 8, 8, 6), -.55),
    'fist': hand((74, 92, 52), (80, 94, 54), (84, 94, 52), (86, 90, 50), (38, 34, 30, 42), -.5),
    'thumbUp': hand((76, 94, 54), (82, 94, 54), (85, 94, 52), (87, 90, 50), (-14, -26, -12, -14), -.5),
    'thumbTop': hand((78, 96, 54), (84, 96, 54), (87, 95, 52), (88, 90, 50), (4, 16, -8, -22), -.5),   # the thumb goes on in the line of a raised forearm
    'point': hand((2, 4, 3), (74, 90, 50), (82, 92, 50), (84, 90, 50), (34, 32, 30, 34), -.2),
    'two': hand((2, 4, 3), (4, 6, 4), (76, 90, 50), (82, 90, 50), (36, 34, 32, 36), .25),
    'loose': hand((3, 6, 4), (52, 70, 36), (60, 74, 38), (62, 74, 38), (22, 22, 22, 22), .1),
    'grip3': hand((56, 66, 40), (60, 68, 40), (62, 68, 40), (62, 66, 40), (26, 22, 26, 30), -.4),    # round a bar of 3 to 4 cm
    'grip6': hand((40, 50, 32), (43, 52, 32), (45, 52, 32), (45, 50, 30), (16, 14, 20, 24), .1),    # round 6 cm
    'phone': hand((38, 50, 26), (46, 54, 28), (50, 56, 28), (52, 56, 28), (18, 14, 18, 18), .1),
    'hook': hand((46, 58, 34), (50, 60, 34), (54, 62, 34), (56, 60, 34), (6, 10, 14, 10), -.2),
    'cup': hand((22, 30, 18), (24, 32, 18), (26, 32, 18), (28, 32, 18), (6, 8, 12, 10), .1),
}
def finger_turns(s, q, F):
    """World turns of the finger bones for hand turns q and finger rows F (n, 17)."""
    out = {}; sg = 1 if s == 'l' else -1; f0, n0, t0 = way('hand_' + s), PALM[s], THUMB[s]; F = np.radians(np.asarray(F, float) * np.array([1] * 16 + [180 / math.pi]))
    for j, f in enumerate(('index', 'middle', 'ring', 'pinky')):
        fan = F[:, 16] * (.13, .02, -.09, -.20)[j]; a = q
        for i in range(3):
            b = f'{f}_0{i + 1}_{s}'; k = qaxis(unit(np.cross(f0, n0)), F[:, 3 * j + i])
            if i == 0: k = qmul(qaxis(n0, -sg * fan), k)
            a = qmul(a, k); out[b] = a
    d = unit(at('thumb_02_' + s) - at('thumb_01_' + s)); a = qmul(q, qaxis(f0, sg * F[:, 12])); hinge = unit(np.cross(d, unit(f0 * .35 - t0 + n0 * .55)))
    for i in range(3): a = qmul(a, qaxis(hinge, F[:, 13 + i])); out[f'thumb_0{i + 1}_{s}'] = a
    return out

# ---------------------------------------------------------------------------- curves
def curve(T, X, t, period=None):
    """Smooth curve through keys. Speed is zero only where the value turns round or is held."""
    T = np.asarray(T, float); X = np.asarray(X, float)
    if period: T = np.r_[T[-1] - period, T, T[0] + period]; X = np.r_[X[-1:], X, X[:1]]; t = T[1] + np.mod(t - T[1], period)
    if len(T) == 1: return np.repeat(X, len(t), 0)
    h = np.diff(T)[:, None]; d = np.diff(X, axis=0) / h; m = np.zeros_like(X); a, b = d[:-1], d[1:]; ok = a * b > 0; w1, w2 = 2 * h[1:] + h[:-1], h[1:] + 2 * h[:-1]
    m[1:-1] = np.where(ok, (w1 + w2) / (w1 / np.where(ok, a, 1) + w2 / np.where(ok, b, 1)), 0)
    if period: m[0], m[-1] = m[-2], m[1]
    t = np.clip(t, T[0], T[-1]); i = np.clip(np.searchsorted(T, t, 'right') - 1, 0, len(h) - 1); H = h[i]; u = (t[:, None] - T[i][:, None]) / H
    return (2 * u ** 3 - 3 * u ** 2 + 1) * X[i] + (u ** 3 - 2 * u ** 2 + u) * H * m[i] + (3 * u ** 2 - 2 * u ** 3) * X[i + 1] + (u ** 3 - u ** 2) * H * m[i + 1]
def spring(X, dt, f, z):
    """A mass on a damped spring follows X. f in turns per second, z 1 = no overshoot. The delay is taken out by the caller."""
    w = 2 * math.pi * f; x = X[0].copy(); v = np.zeros_like(x); Y = np.empty_like(X)
    for i in range(len(X)): v = v + dt * (w * w * (X[i] - x) - 2 * z * w * v); x = x + dt * v; Y[i] = x
    return Y
#        follows, stops, starts later by (s)
SPRING = {'hip': (3.4, .95, 0.), 'body': (3.6, .92, 0.), 'chest': (3.6, .86, .025), 'look': (4.2, .92, .0), 'reach': (5.2, .78, .045), 'wrist': (4.8, .72, .065), 'fingers': (6.0, .9, .075), 'foot': (9., 1., 0.)}

# ---------------------------------------------------------------------------- one clip
def H(at=None, grip='relaxed', thumb=None, palm=None, fingers=None, elbow=None, flex=0., dev=0., world=False):
    """A key of one hand. at: place of the wrist, as if the person stood at rest and moved along with the chest, or in the
    space of the clip with world=True. thumb or palm: where the thumb points or the palm faces. fingers: where they point,
    left out the hand goes on straight from the forearm, bent by flex (towards the palm) and dev (towards the thumb).
    elbow: the side the elbow opens to. For the right hand everything is mirrored by Clip.hands(..., 'r')."""
    return dict(at=at, grip=grip, thumb=thumb, palm=palm, fingers=fingers, elbow=elbow, flex=flex, dev=dev, world=world)
DOWN = H((.255, .90, .055), 'relaxed', palm=(-1, 0, -.15), elbow=(.55, 0, -1), flex=6)

class Clip:
    def __init__(self, name, length, loop=False, speed=0., **about):
        self.name, self.length, self.loop, self.speed, self.about = name, length, loop, speed, about
        self.T0 = 0. if loop else -PAD; self.span = length if loop else length + 2 * PAD; self.frames = round(self.span * FPS) + (0 if loop else 1); self.hold_ = None; self.back_ = 1e9
        self.K = {'hip': [], 'body': [], 'chest': [], 'look': [], 'l': [], 'r': []}; self.feet = {s: dict(start=None, steps=[], heel=[], roll=[], out=[]) for s in 'lr'}
        self.kneels = []; self.holds = []; self.still = 1.; self.swing = {'l': 0., 'r': 0.}; self.couple = 1.; self.seed = sum(map(ord, name)); self.spring = dict(SPRING); self.full = None; self.after = []; self.raise_knee = {}
    def window(self, t0, t1):
        """The seconds of the film that are stored: more than the shot, when the way in, the hold and the way back come with it."""
        self.T0 = -round(-t0 * FPS) / FPS; self.frames = round((t1 - self.T0) * FPS) + 1; self.span = (self.frames - 1) / FPS; return self
    def time_end(self): return self.T0 + (self.frames - 1) / FPS
    # -- writing ---------------------------------------------------------------
    def keys(self, channel, *keys): self.K[channel] += [(t, v) for t, v in keys]; return self
    def hip(self, *k): return self.keys('hip', *k)            # place of the pelvis against standing upright (left, up, ahead)
    def body(self, *k): return self.keys('body', *k)          # turn of the pelvis (left, forward, lean to the left)
    def chest(self, *k): return self.keys('chest', *k)        # turn of the chest, not added to the pelvis
    def look(self, *k): return self.keys('look', *k)          # turn of the head, not added to the chest
    def hands(self, side, *k): return self.keys(side, *k)
    def stand(self, side, x, z, out=0., heel=0.): self.feet[side]['start'] = (x, z, out); self.feet[side]['heel'].append((-9., heel)); return self
    def step(self, side, t0, t1, x, z, out=0., lift=.075, off=34., on=-16., flat=.10, rise=.16, mid=.55):
        """The boot leaves with the toe at t0 and lands at t1. off: how far the heel is up by then, on: angle at landing, below 0 on the heel."""
        self.feet[side]['steps'].append((t0, t1, (x, z, out), lift, off, on, flat, rise, mid)); return self
    def heel(self, side, *k): self.feet[side]['heel'] += list(k); return self
    def knee(self, side, t0, t1, x, z, back=0., toe=66., drop=.22, up=.25, flat=False):
        """That knee is on the deck at x, z from t0 to t1. back: heading of the shin. toe: how far the heel is up behind it."""
        self.kneels.append((side, t0, t1, x, z, back, toe, drop, up, flat)); return self
    def out(self, side, *k): self.feet[side]['out'] += list(k); return self   # knee opens to the outside, degrees
    def hold(self, side, t0, t1, fn, fin=.16, fout=.16): self.holds.append((side, t0, t1, fn, fin, fout)); return self
    # -- solving ---------------------------------------------------------------
    def track(self, name, keys, width=3):
        T = np.array([k[0] for k in keys], float); X = np.array([np.resize(np.asarray(k[1], float), width) for k in keys]); o = T.argsort(kind='stable'); T, X = T[o], X[o]
        f, z, late = self.spring[name]; lag = 2 * z / (2 * math.pi * f); period = self.length if self.loop else None
        if len(T) == 1: return np.repeat(X, len(self.t), 0)
        return spring(curve(T, X, self.t + lag - late, period), self.dt, f, z)
    def noise(self, k, rates, amount):
        """Slow movement that never quite repeats: sines, in a loop with whole turns."""
        rng = np.random.default_rng(self.seed * 100 + k); y = 0
        for r in rates: y = y + math.sqrt(rates[0] / r) * np.sin(2 * math.pi * (max(1, round(r * self.length)) / self.length if self.loop else r) * self.t + rng.uniform(0, 6.28))
        return amount * y / len(rates)
    def foot(self, s):
        f = self.feet[s]; t = self.t; n = len(t); x, z, o = f['start'] or ((.115 if s == 'l' else -.115), .015, (9 if s == 'l' else -9)); P = np.repeat([[x, z, o]], n, 0).astype(float); a = np.zeros(n); lift = np.zeros(n)
        steps = sorted(f['steps']); D = self.speed * self.length
        if self.loop and steps: steps = [(t0 + k * self.length, t1 + k * self.length, (q[0], q[1] + k * D, q[2]), *r) for k in range(-2, 3) for t0, t1, q, *r in steps]; P[:] = [steps[0][2][0], steps[0][2][1], steps[0][2][2]]
        hk = [(-99., 0.)] if not f['heel'] else [(-99., f['heel'][0][1])] + f['heel'][:]
        base = curve([k[0] for k in hk], [[k[1]] for k in hk], t)[:, 0] if len(hk) > 1 and not (self.loop and steps) else np.zeros(n); extra = np.zeros(n); self.air = getattr(self, 'air', {}); air = np.zeros(n); last = P[0].copy()
        for t0, t1, q, h, off, on, flat, rise, mid in steps:
            u = (t - t0) / (t1 - t0); m = u > 0; q = np.array(q, float); b = P[m][-1].copy() if False else last; k = np.clip((u - .05) / .89, 0, 1); k = (.55 * ease(k) + .45 * k * k * (3 - 2 * k))[:, None]; P = np.where(m[:, None], b + (q - b) * k, P); last = q
            v = np.clip(u, 0, 1); lift += h * np.where((u > 0) & (u < 1), np.sin(math.pi * v ** (.74 + .18 * float(np.clip((h - .08) / .12, 0, 1)))) ** (1.12 + .55 * float(np.clip((h - .08) / .12, 0, 1))), 0); air = np.maximum(air, np.where((u > 0) & (u < 1), np.clip(np.minimum(v, 1 - v) * 7, 0, 1), 0))
            extra += curve([t0 - rise, t0, t0 + .38 * (t1 - t0), t1, t1 + flat], [[0], [off], [off * mid], [on], [0]], t)[:, 0]
        # the heel comes up slowly at first
        for s2, k0, k1, kx, kz, back, toe, drop, up, flat in self.kneels:
            if s2 != s: continue
            w = ease((t - (k0 - drop)) / drop) * (1 - ease((t - k1) / up)); base = base * (1 - w) + toe * w
        return P, base + extra, lift, air
    def ankles(self, s):
        P, a, lift, air = self.foot(s); n = len(a); y = np.radians(P[:, 2]); Y = qaxis((0, 1, 0), y); off = at('ball_' + s) - at('foot_' + s); heel = np.array([0, -ANKLE, -.055]); up = a >= 0; ar = np.radians(a)
        R = qmul(Y, qaxis((1, 0, 0), ar)); ground = np.c_[P[:, 0], np.full(n, ANKLE), P[:, 1]]; ball = ground + turn(Y, off); hl = ground + turn(Y, heel)
        A = np.where(up[:, None], ball - turn(R, off), hl - turn(R, heel)); A[:, 1] += lift;
        toe = np.where(up, np.maximum(ar - 1.18, np.minimum(ar * .8, np.arcsin(np.clip(lift * .5 / .10, 0, 1)))), ar); return A, R, qmul(Y, qaxis((1, 0, 0), toe)), Y
    def solve(self):
        self.short = 0.
        """Fills self.D, world turns (frames, bones, 4), and self.p, places of the joints, at every stored frame."""
        lead = self.length if self.loop else 1.; self.dt = dt = 1 / (FPS * FINE); m = round(lead / dt); n = self.frames * FINE + round(.4 / dt); self.t = t = self.T0 + (np.arange(-m, n)) * dt; N = len(t); K = self.K; life = self.still
        tr = lambda c, default: self.track(c, K[c] or [(0, default)]); hip = tr('hip', (0, -.006, 0)); body = tr('body', (0, 0, 0)); chest = tr('chest' if K['chest'] else 'body', (0, 2, 0)); look = self.track('look', K['look'] or [(0, (0, 0, 0))])
        shin = {s: self.ankles(s) for s in 'lr'}; path = np.c_[0 * t, self.speed * t, 0 * t]
        if not self.loop and any(self.feet[s]['steps'] for s in 'lr'):   # a clip that walks: the scene carries the smooth part
            r_ = .16 / dt; far = np.ptp(body[:, 0]) > 40; path = np.c_[gaussian_filter1d(hip[:, 0], r_, mode='nearest'), gaussian_filter1d(hip[:, 2], r_, mode='nearest'), gaussian_filter1d(body[:, 0], r_, mode='nearest') if far else 0 * t]
        if getattr(self, 'path_begin', None) == getattr(self, 'path_end', None) == (0, 0, 0): path = path * 0
        for g, e in ((getattr(self, 'path_begin', None), 1 - ease((t - self.T0 - .34) / .7)), (getattr(self, 'path_end', None), ease((t - (self.back_ + .02)) / max(.1, self.time_end() - .34 - self.back_)))):
            if g: path = path * (1 - e[:, None]) + np.asarray(g, float) * e[:, None]
        # weight shifts and breathing
        hip = hip + life * np.c_[self.noise(1, (.23, .41), .006), self.noise(2, (.3,), .0015), self.noise(3, (.19, .47), .005)]; breath = np.sin(2 * math.pi * t / (self.length / max(1, round(self.length / 3.1)) if self.loop else 3.1) + self.seed)
        chest = chest + life * np.c_[self.noise(4, (.21, .5), .7), self.noise(5, (.26, .6), .5) - .55 * breath, self.noise(6, (.18, .43), .5)]; look = look + life * np.c_[self.noise(7, (.24, .7), 1.1), self.noise(8, (.31, .8), .7), self.noise(9, (.2, .5), .6)]
        # a step carries the hips along: the side that swings goes ahead, sinks, and the weight goes over the other boot
        Pz = {s: self.foot(s)[0] for s in 'lr'}; h = np.radians(gaussian_filter1d(body[:, 0], .08 / dt, mode='nearest')) if not self.speed else 0 * t; along = lambda s: Pz[s][:, 0] * np.sin(h) + Pz[s][:, 1] * np.cos(h); apart = gaussian_filter1d(along('l') - along('r'), .03 / dt)
        sw = {s: gaussian_filter1d(self.foot(s)[3], .035 / dt) for s in 'lr'}; g = self.couple; walk = np.maximum(gaussian_filter1d(np.maximum(sw['l'], sw['r']), .12 / dt), 0) if (self.feet['l']['steps'] or self.feet['r']['steps']) else np.zeros(N); walk = np.clip(walk * 1.6, 0, 1)
        body = body + g * walk[:, None] * np.c_[-9 * apart, 0 * t, 3.2 * (sw['l'] - sw['r'])]; chest = chest + g * walk[:, None] * np.c_[7 * apart, 0 * t, -1.2 * (sw['l'] - sw['r'])]; side = (sw['r'] - sw['l']) * .018 * g; hip = hip + np.c_[side * np.cos(h), 0 * t, -side * np.sin(h)]
        Qp = ypr(body); Qc = ypr(chest); Ql = ypr(look); p = np.zeros((N, NB, 3)); D = np.zeros((N, NB, 4)); D[..., 3] = 1; pel = at('pelvis') + (0, SOLE, 0) + hip + np.c_[0 * t, 0 * t, self.speed * t]; o = lambda a, b: at(b) - at(a)
        # hips: a kneeling knee carries them, and no leg is longer than it is
        Kn = {s: (np.zeros(N), np.zeros((N, 3)), np.zeros(N)) for s in 'lr'}
        for ik, (s, k0, k1, kx, kz, back, toe, drop, up, flat) in enumerate(self.kneels):
            KH = KNEE + self.raise_knee.get(ik, 0.); w = ease((t - (k0 - drop)) / drop) * (1 - ease((t - k1) / up)); A, R, B, Y = shin[s]; b = rad(back); th = rad(toe); ab = at('ball_' + s) - at('foot_' + s); hy = at('ball_' + s)[1] + SOLE - (ab[1] * math.cos(th) - ab[2] * math.sin(th)) if not flat else .088
            c = math.sqrt(L2 ** 2 - (hy - KH) ** 2); a = np.array([kx - c * math.sin(b), hy, kz - c * math.cos(b)]); qk = qmul(qaxis((0, 1, 0), b), qaxis((1, 0, 0), th if not flat else rad(168))); qb = qmul(qaxis((0, 1, 0), b), qaxis((1, 0, 0), max(0, th - 1.18) if not flat else rad(172)))
            wf = ease((t - (k0 - drop * 1.25)) / (drop * .8)) * (1 - ease((t - k1 - up * .35) / (up * .65))); arc = np.array([0, .035, 0]) * (4 * wf * (1 - wf))[:, None]
            shin[s] = (A + (a - A) * wf[:, None] + arc, slerp(R, np.broadcast_to(qk, R.shape), wf), slerp(B, np.broadcast_to(qb, B.shape), wf), Y); Kn[s] = (np.maximum(Kn[s][0], w), np.where((w > Kn[s][0])[:, None], np.array([kx, KH, kz]), Kn[s][1]), np.maximum(Kn[s][2], ease((t - (k0 - drop)) / (drop * .74)) * (1 - ease((t - k1 - up * .26) / (up * .74)))))
        for s in 'lr':
            w, k, _w = Kn[s]
            if not w.any(): continue
            hj = turn(Qp, o('pelvis', 'thigh_' + s)); dx = pel + hj - k; y = k[:, 1] + np.sqrt(np.maximum(.02, L1 ** 2 - dx[:, 0] ** 2 - dx[:, 2] ** 2)) - hj[:, 1]; pel[:, 1] += (y - pel[:, 1]) * w; pass
        over = np.zeros(N); full = (L1 + L2) * (self.full or (.990 if any(self.feet[s]['steps'] for s in 'lr') else .9984))
        for s in 'lr':
            hj = pel + turn(Qp, o('pelvis', 'thigh_' + s)); d = shin[s][0] - hj; top = shin[s][0][:, 1] + np.sqrt(np.maximum(.001, full ** 2 - d[:, 0] ** 2 - d[:, 2] ** 2)); over = np.maximum(over, (hj[:, 1] - top) * (Kn[s][0] < .5) * (1 - self.foot(s)[3] * (self.speed > 3)))
        over = np.maximum(over, 0); self.over = float(over.max()); r = round(.07 / dt); mode = 'wrap' if self.loop else 'nearest'; pel[:, 1] -= gaussian_filter1d(maximum_filter1d(over, 2 * r + 1, mode='nearest'), r * .42, mode='nearest')
        p[:, 1] = pel; D[:, 1] = Qp; prev = 'pelvis'
        def put(b, q): i, a = ID[b], ABOVE[ID[b]]; p[:, i] = p[:, a] + turn(D[:, a], REST[i] - REST[a]); D[:, i] = q
        for b, k in (('spine_01', .34), ('spine_02', .68), ('spine_03', 1.)): put(b, slerp(Qp, Qc, k))
        put('neck_01', slerp(Qc, Ql, .45)); put('head', Ql)
        # legs
        self.bend = {}
        for s in 'lr':
            A, R, B, Y = shin[s]; T_, C_, F_ = f'thigh_{s}', f'calf_{s}', f'foot_{s}'; put(T_, Qp); hj = p[:, ID[T_]]; d = A - hj; L = np.linalg.norm(d, axis=1, keepdims=True); u = d / L; Lc = np.clip(L, .12, (L1 + L2) * .9998)
            if self.speed > 3: top = (L1 + L2) * .985; La = top * .90; k_ = self.foot(s)[3][:, None]; Lc = Lc + (np.where(L > La, La + (top - La) * (1 - np.exp(-(L - La) / (top - La))), L) - Lc) * k_   # a leg in the air never snaps straight
            okeys = self.feet[s]['out']; oo = curve([k[0] for k in okeys], [[k[1]] for k in okeys], t, self.length if self.loop else None)[:, 0] if okeys else np.full(N, 6.); toe = turn(qmul(slerp(Qp, Y, .6), qaxis((0, 1, 0), np.radians(oo) * (1 if s == 'l' else -1))), (0, 0, 1.)); toe = unit(np.c_[toe[:, 0], toe[:, 1] * .3 + .12, toe[:, 2]])
            _w, k, w = Kn[s]; mid = hj + u * (L * .5); pk = k - mid; pk = pk - u * dot(pk, u); nd = unit(toe - u * dot(toe, u)); n_ = unit(nd * (1 - w[:, None]) + unit(pk) * w[:, None]) if w.any() else nd
            a_ = (L1 ** 2 + Lc ** 2 - L2 ** 2) / (2 * Lc); hgt = np.sqrt(np.maximum(0, L1 ** 2 - a_ ** 2)); kn = hj + u * a_ + n_ * hgt; end = hj + u * Lc
            for b, dd in ((T_, kn - hj), (C_, end - kn)): put(b, qmul(frame(dd, n_), qinv(frame(way(b), np.array([0, 0, 1.])))))
            put(F_, R); put('ball_' + s, B); self.bend['knee_' + s] = np.degrees(np.arccos(np.clip(dot(unit(kn - hj), unit(end - kn))[:, 0], -1, 1)))
        # arms
        ctx = dict(p=p, D=D, t=t, clip=self)
        for s in 'lr':
            sg = 1 if s == 'l' else -1; U, F_, W = f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}'; S0 = at(U); C0 = at('spine_03'); Pc = p[:, ID['spine_03']]; keys = sorted(K[s] or [(0, DOWN)], key=lambda k: k[0]); mir = np.array([sg, 1, 1.]); rows, gw = [], []
            for tk, k in keys:
                v = lambda x, d=(0, 0, 0): np.asarray(d if x is None else x, float) * mir; a = v(k['at']); i = min(N - 1, max(0, int(np.searchsorted(t, tk))))
                if k['world']: a = np.asarray(k['at'], float); a = C0 + turn(qinv(Qc[i]), a - Pc[i])
                r = a - S0; l = np.linalg.norm(r); rows.append(np.r_[r / l, l, v(k['elbow'], self.elbow(a * mir)), v(k['thumb']), v(k['palm']), v(k['fingers']), 0. if k['fingers'] is None else 1., k['flex'], k['dev'], 1. if k['world'] else 0., a if not k['world'] else np.asarray(k['at'], float)]); gw.append(FINGERS[k['grip']] if isinstance(k['grip'], str) else k['grip'])
            T_ = [k[0] for k in keys]; X = np.array(rows); per = self.length if self.loop else None
            def tr2(cols, name): f, z, late = self.spring[name]; Z = curve(T_, X[:, cols], t + 2 * z / (2 * math.pi * f) - late, per); return spring(Z, dt, f, z) if len(T_) > 1 else Z
            reach = tr2(range(0, 4), 'reach'); pole = tr2(range(4, 7), 'reach'); wr = tr2(range(7, 20), 'wrist'); f, z, late = self.spring['fingers']; fing = curve(T_, np.array(gw), t + 2 * z / (2 * math.pi * f) - late, per); fing = spring(fing, dt, f, z) if len(T_) > 1 else fing
            swg = self.swing[s] * g * walk * gaussian_filter1d(-sg * apart, .05 / dt); loc = S0 + unit(reach[:, :3]) * reach[:, 3:4] + np.c_[-sg * .10 * np.abs(swg), .35 * np.maximum(0, swg), swg] + life * np.c_[self.noise(20 + sg, (.4, .9), .003), self.noise(23 + sg, (.5, 1.1), .003), self.noise(26 + sg, (.45, 1.), .003)]
            ws = np.clip(wr[:, 12], 0, 1); wv = turn(Qc, loc - C0) + Pc
            if any(k['world'] for _, k in keys): kk = [(a, X[i, 20:23]) if X[i, 19] else (a, (turn(Qc[(j := min(N - 1, max(0, int(np.searchsorted(t, a)))))], X[i, 20:23] - C0) + Pc[j])) for i, a in enumerate(T_)]; f, z, late = self.spring['reach']; ww = spring(curve(T_, np.array([q for _, q in kk]), t + 2 * z / (2 * math.pi * f) - late, per), dt, f, z); wv = wv + (ww - wv) * ws[:, None]
            Qs = slerp(Qc, np.broadcast_to((0, 0, 0, 1.), Qc.shape), ws)
            # shoulder: comes up with a high arm, goes ahead with one that reaches
            rel = unit(turn(qinv(Qc), wv - Pc) + C0 - S0); el = rel[:, 1]; upc = np.radians(24) * ease((el + .25) / 1.2) - np.radians(3); fw = np.radians(17) * ease((rel[:, 2] - .15) / .9) - np.radians(12) * ease((-rel[:, 2] - .1) / .8); cr = np.radians(10) * ease((-sg * rel[:, 0] - .1) / .7)
            Qk = qmul(Qc, qmul(qaxis((0, 1, 0), -sg * (fw + cr)), qaxis((0, 0, 1), sg * upc))); put(f'clavicle_{s}', Qk); put(U, Qk); a0 = p[:, ID[U]]
            def limb(target, pole):
                d = target - a0; L = np.linalg.norm(d, axis=1, keepdims=True); u = d / L; top = (A1 + A2) * .9985; La = top * .955; Lc = np.maximum(np.where(L > La, La + (top - La) * (1 - np.exp(-(L - La) / (top - La))), L), abs(A1 - A2) + .06); v_ = unit(pole - u * dot(pole, u)); k_ = (A1 ** 2 + Lc ** 2 - A2 ** 2) / (2 * Lc); h_ = np.sqrt(np.maximum(0, A1 ** 2 - k_ ** 2)); return a0 + u * k_ + v_ * h_, a0 + u * Lc, -np.cross(u, v_)
            pw = turn(Qc, pole); e, w_, nn = limb(wv, pw); lateH = round(.02 / dt); fd = unit(w_ - e); fd = np.concatenate([np.repeat(fd[:1], lateH, 0), fd[:-lateH]]) if not self.loop else np.roll(fd, lateH, 0)
            def palm_of(fdir):
                pr = turn(Qs, wr[:, 0:3]); pp = turn(Qs, wr[:, 3:6]); q_ = sg * np.cross(fdir, pr) + pp; return unit(q_ - fdir * dot(q_, fdir))
            fx = turn(Qs, wr[:, 6:9]); fwgt = np.clip(wr[:, 9:10], 0, 1); fdir = unit(fd * (1 - fwgt) + fx * fwgt); pn = palm_of(fdir); th_ = sg * np.cross(pn, fdir); fl, dv = np.radians(wr[:, 10]), np.radians(wr[:, 11]); base = frame(fdir, pn)
            Qh = qmul(base, qinv(frame(way(W), PALM[s]))); Qh = qmul(qaxis(np.cross(fdir, pn), fl), Qh); Qh = qmul(qaxis(np.cross(turn(Qh, way(W)), th_), dv), Qh)
            for s2, h0, h1, fn, fin, fout in self.holds:
                if s2 != s: continue
                k_ = ease((t - (h0 - fin)) / fin) * (1 - ease((t - h1) / fout)) if not (self.loop and h0 <= 0 and h1 >= self.length) else np.ones(N)
                if not k_.any(): continue
                g_ = fn(t, ctx); qh = np.broadcast_to(g_['q'], (N, 4)); Q0 = Qh; Qh = slerp(Qh, qh, 1 - (1 - k_) ** 3 if 'palm' in g_ and g_['palm'][:, 1].max() < .12 else k_)
                if 'bar' in g_:                              # a hand lies across a bar, but turns on it as far as the wrist asks
                    for _ in range(0 if g_.get('rigid') else 3):
                        tw = g_['bar'] - turn(qh, GRIP[s][0] - at(W)); e1, w1, _n = limb(w_ + (tw - w_) * k_[:, None], pw if g_.get('elbow') is None else pw * (1 - k_[:, None]) + np.asarray(g_['elbow'], float) * k_[:, None]); hf, hn, ff = turn(qh, way(W)), turn(qh, PALM[s]), unit(w1 - e1)
                        ff = unit(ff - hn * dot(ff, hn)); hp = unit(hf - hn * dot(hf, hn)); phi = np.arctan2(dot(np.cross(hp, ff), hn)[:, 0], dot(hp, ff)[:, 0]); base_ = np.broadcast_to(g_['q'], (N, 4)); done_ = twist(qmul(qh, qinv(base_)), hn); goal = rad(40) * np.tanh((done_ + .8 * phi) / rad(40)); qh = qmul(qaxis(hn, goal - done_), qh)
                    Qh = slerp(Q0, qh, k_); tw = g_['bar'] - turn(qh, GRIP[s][0] - at(W))
                elif 'palm' in g_: tw = g_['palm'] - turn(qh, way(W) * .07 + PALM[s] * .033)
                else: tw = g_['wrist']
                deck = 'palm' in g_ and g_['palm'][:, 1].max() < .12; side_ = 1 - (1 - k_) ** 4 if deck else k_      # a hand comes down on the deck from above and leaves it upwards
                w_ = w_ + (tw - w_) * np.c_[side_, k_, side_] + np.c_[0 * k_, (.15 if deck else 0.) * 4 * k_ * (1 - k_), 0 * k_]
                if g_.get('elbow') is not None: pw = pw * (1 - k_[:, None]) + np.asarray(g_['elbow'], float) * k_[:, None]
                if g_.get('grip'): kf = ease((t - (h0 - fin * .45)) / (fin * .75)) * (1 - ease((t - h1 + .03) / max(.05, fout * .7))) if not (self.loop and h0 <= 0 and h1 >= self.length) else np.ones(N); fing = fing + (FINGERS[g_['grip']] - fing) * kf[:, None]
                want = w_; e, w_, nn = limb(w_, pw); on = (k_ > .999) & (t >= self.T0); miss = np.linalg.norm(want - w_, axis=1) * on; j = int(miss.argmax())
                if miss[j] > self.short: self.short = float(miss[j]); self.short_at = (s, round(float(t[j]), 2), (want - a0)[j].round(2).tolist())
            # the roll of the upper arm is shared between shoulder and elbow, so that no sleeve is wrung
            n0 = np.cross(way(U), way(F_)); qu = qmul(frame(e - a0, nn), qinv(frame(way(U), np.broadcast_to(n0, (3,))))); ax = way(U); lq = qmul(qinv(Qk), qu); tw = np.unwrap(twist(lq, ax)); mt = tw[len(tw) // 2]; tw = tw - 2 * math.pi * np.round(np.median(tw) / (2 * math.pi)); self.bend['roll_' + s] = np.degrees(tw)
            keep = np.radians(58) * np.tanh(tw / np.radians(58)); put(U, qmul(qu, qaxis(ax, keep - tw)))
            ql = qmul(frame(w_ - e, nn), qinv(frame(way(F_), np.broadcast_to(n0, (3,))))); ax = way(F_); tw = np.unwrap(twist(qmul(qinv(ql), Qh), ax)); tw = tw - 2 * math.pi * np.round(np.median(tw) / (2 * math.pi)); self.bend['cuff_' + s] = np.degrees(tw); put(F_, qmul(ql, qaxis(ax, .58 * tw)))
            put(W, Qh); self.bend['elbow_' + s] = np.degrees(np.arccos(np.clip(dot(unit(e - a0), unit(w_ - e))[:, 0], -1, 1))); self.bend['wrist_' + s] = np.degrees(np.arccos(np.clip(dot(unit(w_ - e), turn(Qh, way(W)))[:, 0], -1, 1)))
            for b, q in finger_turns(s, Qh, fing).items(): put(b, q)
        for fn in self.after: fn(ctx, put)
        # the scene moves the person: take the path out
        Y = qaxis((0, 1, 0), -np.radians(path[:, 2])); mv = np.c_[path[:, 0], 0 * t, path[:, 1]]; i = m + np.arange(self.frames) * FINE
        self.D = qmul(Y[i][:, None], D[i]); self.p = turn(Y[i][:, None], p[i] - mv[i][:, None]); self.route = path[i].copy(); self.time = t[i]; self.bend = {k: v[i] for k, v in self.bend.items()}
        self.D[:, 0] = (0, 0, 0, 1); self.p[:, 0] = 0; return self
    def settle(self, mesh):
        """Solve, then put each kneeling knee on its trousers: the fold below the joint depends on the pose."""
        self.solve()
        for _ in range(3 if self.kneels else 0):
            v = mesh.v; far = 0.
            for ik, k in enumerate(self.kneels):
                idx = np.where((v[:, 1] > .29) & (v[:, 1] < .62) & (np.abs(v[:, 0]) < .3) & ((v[:, 0] > 0) == (k[0] == 'l')) & (mesh.gear[:, 0] < .5))[0]; on = [i for i in range(self.frames) if k[1] <= self.time[i] <= k[2]]
                if on: low = min(float(mesh.skin(self.D[i], self.p[i], idx)[:, 1].min()) for i in on[::3]); self.raise_knee[ik] = self.raise_knee.get(ik, 0.) - low - .002; far = max(far, abs(low + .002))
            if far < .0015: break
            self.solve()
        return self
    @staticmethod
    def elbow(a):
        """Where an elbow hangs by itself for a wrist at a (left side): down and back below the shoulder, out to the side above it."""
        k = float(ease((a[1] - 1.12) / .55)); return np.array([.55, -.35, -1]) * (1 - k) + np.array([1., -.75, -.25]) * k
    # -- storing ---------------------------------------------------------------
    def rows(self, overlay=False):
        """One row a frame. An overlay holds only spine, neck and head, to be put before the turns another clip has there."""
        q = np.empty((self.frames, NB, 4))
        for b, a in enumerate(ABOVE): q[:, b] = qmul(qinv(self.D[:, a]), self.D[:, b]) if a >= 0 else (0, 0, 0, 1.)
        if overlay: q[:, [i for i, b in enumerate(BONES) if not b.startswith(('spine', 'neck', 'head'))]] = (0, 0, 0, 1.)
        q = even(unit(q)); q[:, :, :] *= np.where(q[:1, :, 3:] < 0, -1, 1); return np.concatenate([np.round(q * 32767).reshape(self.frames, -1), np.round(self.p[:, 1] * 8192 * (not overlay)), np.zeros((self.frames, 1))], 1).astype('<i2')

def hand_turn(s, fingers, palm=None, thumb=None):
    """Turn of a hand whose fingers point one way, with the palm or the thumb towards another."""
    f = unit(np.asarray(fingers, float)); n = np.asarray(palm, float) if palm is not None else (1 if s == 'l' else -1) * np.cross(f, np.asarray(thumb, float)); f, n = np.broadcast_arrays(f, n); return qmul(frame(f, n), qinv(frame(way('hand_' + s), PALM[s])))
def bar_turn(s, axis, palm):
    """Turn of a closed hand around a bar. axis: where the bar points on the side of the thumb. palm: where the palm faces."""
    a0 = GRIP[s][1]; return qmul(frame(axis, np.asarray(palm, float)), qinv(frame(a0, PALM[s])))
def on_head(s, at_, axis, palm, grip='phone', elbow=None):
    """A closed hand that keeps its place on the head: the handset. at_: middle of the grip on the head at rest, left side."""
    m = np.array([1 if s == 'l' else -1, 1, 1.]); q0 = bar_turn(s, np.asarray(axis, float) * m, np.asarray(palm, float) * m); a = np.asarray(at_, float) * m - REST[ID['head']]
    def fn(t, c): h = c['D'][:, ID['head']]; return dict(q=qmul(h, q0), bar=c['p'][:, ID['head']] + turn(h, a), grip=grip, elbow=turn(c['D'][:, ID['spine_03']], np.asarray(elbow or (.45, -1, .35), float) * m))
    return fn
def on_chest(s, at_, axis, palm, grip='grip3', elbow=None):
    """A closed hand around a bar that lies on the shoulders."""
    m = np.array([1 if s == 'l' else -1, 1, 1.]); q0 = bar_turn(s, np.asarray(axis, float) * m, np.asarray(palm, float) * m); a = np.asarray(at_, float) * m - REST[ID['spine_03']]
    def fn(t, c): h = c['D'][:, ID['spine_03']]; return dict(q=qmul(h, q0), bar=c['p'][:, ID['spine_03']] + turn(h, a), grip=grip, elbow=turn(h, np.asarray(elbow or (.6, -1, -.4), float) * m), rigid=True)
    return fn
def palm_on_head(s, at_, fingers, palm, grip='flat', elbow=None):
    """An open hand at the helmet: salute, hand to the edge, hand at the ear cup."""
    m = np.array([1 if s == 'l' else -1, 1, 1.]); q0 = hand_turn(s, np.asarray(fingers, float) * m, np.asarray(palm, float) * m); a = np.asarray(at_, float) * m - REST[ID['head']]
    def fn(t, c): h = c['D'][:, ID['head']]; return dict(q=qmul(h, q0), palm=c['p'][:, ID['head']] + turn(h, a), grip=grip, elbow=turn(c['D'][:, ID['spine_03']], np.asarray(elbow or (1., -.35, -.1), float) * m))
    return fn
def fixed(s, place, q, how='palm', grip=None, elbow=None, speed=0.):
    """A hand that keeps its place on a thing. place and turn may be functions of time."""
    def fn(t, c):
        a = np.array(place(t) if callable(place) else np.repeat([place], len(t), 0), float); a[:, 2] += speed * t; o = {'q': q(t) if callable(q) else q, how: a}
        if grip: o['grip'] = grip
        if elbow is not None: o['elbow'] = np.asarray(elbow, float)
        return o
    fn.fixed = True; return fn
def on_thigh(s, thigh=None, along=.52, out=.25, front=.088, across=.55, grip='flat'):
    """A palm that rests on a thigh and goes along with it."""
    sg = 1 if s == 'l' else -1; k = thigh or s
    def fn(t, c):
        a, b = c['p'][:, ID['thigh_' + k]], c['p'][:, ID['calf_' + k]]; leg = unit(b - a); z = turn(c['D'][:, ID['thigh_' + k]], np.array([sg * out, 0, 1.])); f = turn(c['D'][:, 1], np.array([0, 0, 1.])); Y = qaxis((0, 1, 0), np.arctan2(f[:, 0], f[:, 2])); o = unit(z - leg * dot(z, leg))
        return dict(q=hand_turn(s, leg - turn(Y, np.array([sg * across, 0, 0])), palm=-o), palm=a + (b - a) * along + o * front, grip=grip, elbow=turn(Y, np.array([sg * 1., .15, -.6])))
    fn.rest = s if k == s and along == .52 else None; return fn
def kneel_place(s, x, z, back=0., toe=66.):
    """Where a boot has to stand so that it only rolls up when this knee goes down at x, z: (x, z, heading)."""
    ab = at('ball_' + s) - at('foot_' + s); th, b = rad(toe), rad(back); hy = at('ball_' + s)[1] + SOLE - (ab[1] * math.cos(th) - ab[2] * math.sin(th)); c = math.sqrt(L2 ** 2 - (hy - KNEE) ** 2)
    ball = np.array([x - c * math.sin(b), hy, z - c * math.cos(b)]) + turn(qmul(qaxis((0, 1, 0), b), qaxis((1, 0, 0), th)), ab); p = ball - turn(qaxis((0, 1, 0), b), ab); return float(p[0]), float(p[2]), back
def relative(D):
    """Turns against the bone above."""
    q = np.empty_like(D)
    for b, a in enumerate(ABOVE): q[:, b] = qmul(qinv(D[:, a]), D[:, b]) if a >= 0 else (0, 0, 0, 1.)
    return q
def chain_up(q, pelvis):
    """World turns and places from the turns against the bone above."""
    D, p = np.zeros_like(q), np.zeros((len(q), NB, 3)); D[:, 0, 3] = 1
    for b, a in enumerate(ABOVE):
        if a >= 0: D[:, b] = qmul(D[:, a], q[:, b]); p[:, b] = p[:, a] + turn(D[:, a], REST[b] - REST[a]) if b > 1 else pelvis
    return D, p
def melt(c, other, w):
    """Lets a clip go over into other poses, (world turns, places) for every frame, by the weight w."""
    on = np.where(w > 0)[0]
    if not len(on): return c
    q, o = relative(c.D[on]), relative(np.broadcast_to(other[0], c.D.shape)[on]); k = np.repeat(w[on][:, None], NB, 1); q = slerp(q.reshape(-1, 4), o.reshape(-1, 4), k.reshape(-1)).reshape(q.shape); a = np.broadcast_to(other[1], c.p.shape)[on]; c.D[on], c.p[on] = chain_up(q, c.p[on, 1] * (1 - w[on][:, None]) + a[:, 1] * w[on][:, None]); return c
def mirror(c, name):
    """The same clip seen in a mirror."""
    o = Clip(name, c.length, c.loop, c.speed, **c.about); o.time, o.frames, o.T0, o.hold_ = c.time, c.frames, c.T0, c.hold_; X = np.array([-1, 1, 1.]); other = [ID[b[:-1] + ('r' if b[-1] == 'l' else 'l')] if b[-2:] in ('_l', '_r') else ID[b] for b in BONES]
    o.p = c.p[:, other] * X; o.D = c.D[:, other] * np.array([1, -1, -1, 1.]); o.route = c.route * np.array([-1, 1, -1.]); o.bend = {k[:-1] + ('r' if k[-1] == 'l' else 'l'): v for k, v in c.bend.items()}; flip = lambda v: {'kneel': 'kneelR', 'kneelR': 'kneel'}.get(v, v); o.about = {**c.about, 'mirror_of': c.name, **{k: flip(c.about[k]) for k in ('in', 'out') if k in c.about}}; o.kneels = [(('r' if k[0] == 'l' else 'l'), *k[1:3], -k[3], k[4], -k[5], *k[6:]) for k in c.kneels]; return o

# ---------------------------------------------------------------------------- the mesh, for measuring and for pictures
class Mesh:
    def __init__(self, level='Near'):
        g = open(os.path.join(WEB, 'Crew-C01-web.glb'), 'rb').read(); n = struct.unpack('<I', g[12:16])[0]; J = json.loads(g[20:20 + n]); B = g[28 + n:]; me = next(m for m in J['meshes'] if m['name'].startswith('Crew_' + level))['primitives'][0]
        def read(i):
            a = J['accessors'][i]; v = J['bufferViews'][a['bufferView']]; d = {5121: 'u1', 5123: '<u2', 5125: '<u4', 5126: '<f4'}[a['componentType']]; k = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]; return np.frombuffer(B, d, a['count'] * k, v.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(-1, k)
        A = me['attributes']; self.v = read(A['POSITION']).astype(float); self.n = read(A['NORMAL']).astype(float); self.uv = read(A['TEXCOORD_0']); self.gear = read(A['TEXCOORD_1']); self.j = read(A['JOINTS_0']).astype(int); self.w = read(A['WEIGHTS_0']).astype(float); self.w /= self.w.sum(1, keepdims=True); self.f = read(me['indices']).reshape(-1, 3).astype(np.int32)
        a = np.abs(self.v[:, 0]); sg = np.sign(self.v[:, 0]); k = (a > .386) & (a < .486) & (self.v[:, 2] > .235); ax = unit(np.c_[-.014 * sg, 0 * a - .016, 0 * a + .034]); d = self.v - np.c_[.454 * sg, 0 * a + 1.028, 0 * a + .268]; u = dot(d, ax); radial = d - u * ax; st = lambda lo, hi, x: (lambda q: q * q * (3 - 2 * q))(np.clip((x - lo) / (hi - lo), 0, 1))
        self.v = self.v - radial * (st(-.016, .033, u[:, 0]) * (1 - st(.032, .054, np.linalg.norm(radial, axis=1))) * .39 * k)[:, None]   # the slimmer thumb of crew.js
    def skin(self, D, p, only=None, normals=False):
        """Places (n, 3) of the vertices for one frame."""
        v, j, w, n = (self.v, self.j, self.w, self.n) if only is None else (self.v[only], self.j[only], self.w[only], self.n[only]); M = rot(D); o = np.einsum('nk,nkab,nb->na', w, M[j], v) + np.einsum('nk,nka->na', w, (p - np.einsum('bij,bj->bi', M, REST))[j])
        return (o, unit(np.einsum('nk,nkab,nb->na', w, M[j], n))) if normals else o
def rot(q):
    x, y, z, w = np.moveaxis(np.asarray(q, float), -1, 0); return np.stack([np.stack([1 - 2 * (y * y + z * z), 2 * (x * y - w * z), 2 * (x * z + w * y)], -1), np.stack([2 * (x * y + w * z), 1 - 2 * (x * x + z * z), 2 * (y * z - w * x)], -1), np.stack([2 * (x * z - w * y), 2 * (y * z + w * x), 1 - 2 * (x * x + y * y)], -1)], -2)

def measure(c, mesh, hands_down=False):
    """What the list asks of a finished clip, measured on the skin of the near mesh at every stored frame."""
    v = mesh.v; body = mesh.gear[:, 0] < .5; side = lambda s: v[:, 0] > 0 if s == 'l' else v[:, 0] < 0; tall = (np.abs(v[:, 0]) < .3)
    parts = {f'{n}_{s}': np.where(m & side(s) & body)[0] for s in 'lr' for n, m in (('boot', (v[:, 1] < .169) & tall), ('knee', (v[:, 1] > .29) & (v[:, 1] < .62) & tall), ('glove', np.abs(v[:, 0]) > .455))}
    Y = [skin_frame(mesh, c, i) for i in range(c.frames)]; low = min(float(y[body, 1].min()) for y in Y); slide, stood = {}, {}
    for name, idx in parts.items():
        worst, run, seen = 0., np.zeros(2), 0
        for i in range(1, c.frames):
            a, b = Y[i - 1][idx], Y[i][idx]; la, lb = a[:, 1].min(), b[:, 1].min()
            if la > .006 or lb > .006: run[:] = 0; continue
            k = (a[:, 1] < la + .005) & (b[:, 1] < lb + .005)
            if k.sum() < 3: continue
            m = np.median((b - a)[k][:, [0, 2]], 0)
            run += m; seen += 1; worst = max(worst, float(np.hypot(*run)))
        if seen > 1: slide[name] = round(worst * 1000, 1); stood[name] = seen
    q = np.empty_like(c.D)
    for b, a in enumerate(ABOVE): q[:, b] = qmul(qinv(c.D[:, a]), c.D[:, b]) if a >= 0 else (0, 0, 0, 1.)
    step = np.degrees(2 * np.arcsin(np.clip(np.linalg.norm(qmul(qinv(q[:-1]), q[1:])[..., :3], axis=-1), 0, 1))); w = qmul(qinv(q[:-1]), q[1:]); w = w * np.where(w[..., 3:] < 0, -1, 1); rv = np.degrees(2 * w[..., :3]); acc = np.linalg.norm(np.diff(rv, axis=0), axis=-1)
    i, b = np.unravel_index(step.argmax(), step.shape); i2, b2 = np.unravel_index(acc.argmax(), acc.shape); out = dict(slide_mm=slide, deepest_mm=round(low * 1000, 1), fastest=(round(float(step.max()), 1), BONES[b], round(float(c.time[i]), 2)), jump=(round(float(acc.max()), 1), BONES[b2], round(float(c.time[i2 + 1]), 2)))
    out['reach_short_mm'] = round(getattr(c, 'short', 0.) * 1000, 1); out['bends'] = {k: (round(float(x.min())), round(float(x.max()))) for k, x in c.bend.items()}; lowest = [min(float(Y[i][idx, 1].min()) for idx in parts.values()) for i in range(c.frames)]; out['highest_support_mm'] = round(max(lowest) * 1000, 1); return out
def skin_frame(mesh, c, i):
    y = mesh.skin(c.D[i], c.p[i]); r = c.route[i]; return turn(qaxis((0, 1, 0), rad(r[2])), y) + np.array([r[0], 0, r[1]])
