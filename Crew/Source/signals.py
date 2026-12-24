"""Hand signals and waiting poses, written as key poses.
Arm positions follow the Navy training text P-1211, "Deck personnel signals to pilot" and "Catapult procedures".
Space: metres, Z up, the person faces -Y, the left hand is at +X."""
import math, numpy as np
from mathutils import Matrix, Quaternion, Vector
V = lambda *a: Vector(a)
def frame(d, n): d = d.normalized(); n = (n - d * n.dot(d)).normalized(); return Matrix((d, n, d.cross(n))).transposed().to_quaternion()
def ease(t): return t * t * t * (10 - 15 * t + 6 * t * t)

class Author:
    def __init__(self, BONES, REST, PARENT, tdir, idle, fps):
        self.B, self.R, self.P, self.tdir, self.idle, self.fps = BONES, REST, PARENT, tdir, idle, fps; self.once = {'launch', 'launchR', 'salute'}
        self.H = {b: REST[b].translation.copy() for b in BONES}; self.Q = {b: REST[b].to_quaternion() for b in BONES}
        q, p = idle[0]; W = self.solve(q, p); self.q0, self.p0, self.stance = q, p, {s: (W['foot_' + s].translation.copy(), q['foot_' + s].copy(), q['ball_' + s].copy()) for s in 'lr'}
        self.palm = {}
        for s in 'lr':
            f = tdir(f'hand_{s}'); n = f.cross((self.H[f'pinky_01_{s}'] - self.H[f'index_01_{s}']).normalized()).normalized()
            if n.x * (1 if s == 'l' else -1) > 0: n = -n                                   # at rest the palms face the body
            self.palm[s] = n
    def solve(self, q, p):
        out = {}
        for b in self.B:
            a = self.P[b]
            if a is None: out[b] = self.R[b].copy(); continue
            w = out[a] @ (self.R[a].inverted() @ self.R[b])
            if b in q: w = Matrix.LocRotScale(w.translation, q[b], None)
            if b == 'pelvis': w.translation = p
            out[b] = w
        return out
    def joint(self, q, p, chain):
        """World position of the last bone of chain, which starts at the pelvis."""
        at, up = p.copy(), 'pelvis'
        for b in chain: at = at + q[up] @ self.Q[up].inverted() @ (self.H[b] - self.H[up]); up = b
        return at
    def bend(self, a, c, l1, l2, pole):
        d = c - a; L = min(max(d.length, abs(l1 - l2) + .01), (l1 + l2) * .997); u = d.normalized(); k = (l1 * l1 + L * L - l2 * l2) / (2 * L); h = math.sqrt(max(0, l1 * l1 - k * k)); n = (pole - u * pole.dot(u)).normalized()
        return a + u * k + n * h, a + u * L
    def leg(self, q, p, s, ankle, foot):
        T, C, F = f'thigh_{s}', f'calf_{s}', f'foot_{s}'; hip = self.joint(q, p, [T]); l1, l2 = (self.H[C] - self.H[T]).length, (self.H[F] - self.H[C]).length
        toe = (foot or q[F]) @ self.Q[F].inverted() @ V(0, -1, 0); knee, end = self.bend(hip, ankle, l1, l2, V(toe.x, toe.y, .25))
        for b, d in ((T, knee - hip), (C, end - knee)):
            now = q[b] @ self.Q[b].inverted() @ self.tdir(b) if foot is None else None
            if now is not None: q[b] = now.rotation_difference(d.normalized()) @ q[b]
            else: q[b] = frame(d, toe) @ frame(self.tdir(b), V(0, -1, 0)).inverted() @ self.Q[b]
        if foot is not None: q[F] = foot.copy()
    def hand(self, q, p, s, at, elbow, fingers, palm, fist, point=0., thumb=0.):
        """Bring the wrist to a place, with the fingers and the palm facing given directions."""
        U, L, H = f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}'; a = self.joint(q, p, ['spine_01', 'spine_02', 'spine_03', f'clavicle_{s}', U]); l1, l2 = (self.H[L] - self.H[U]).length, (self.H[H] - self.H[L]).length
        e, w = self.bend(a, at, l1, l2, elbow); n0 = self.tdir(U).cross(self.tdir(L)); n1 = (e - a).cross(w - e)
        if n1.length < 1e-5: n1 = (e - a).cross(elbow)
        q[U] = frame(e - a, n1) @ frame(self.tdir(U), n0).inverted() @ self.Q[U]; base = frame(w - e, n1) @ frame(self.tdir(L), n0).inverted()
        q[H] = frame(fingers, palm) @ frame(self.tdir(H), self.palm[s]).inverted() @ self.Q[H]
        ax = (w - e).normalized(); rel = q[H] @ (base @ self.Q[H]).inverted(); v = V(rel.x, rel.y, rel.z).dot(ax); tw = 2 * math.atan2(v, rel.w); tw = (tw + math.pi) % (2 * math.pi) - math.pi
        q[L] = Quaternion(ax, tw * .55) @ base @ self.Q[L]                                 # the forearm shares the twist
        h = q[H] @ self.Q[H].inverted()
        for f in ('index', 'middle', 'ring', 'pinky', 'thumb'):
            for i in (1, 2, 3):
                b = f'{f}_0{i}_{s}'
                if f == 'thumb': n = self.palm[s]; t = n.cross(self.tdir(H)) * (1 if s == 'l' else -1); k = ((.75, .35, .55)[i - 1] * fist) * (1 - thumb) - (.25 if i == 1 else .1) * thumb; axis = (t.cross(n) + self.tdir(H).cross(n) * (.5, .9, 1.)[i - 1]).normalized()
                else: k = (.10, .16, .10)[i - 1] + (1.25, 1.55, .9)[i - 1] * fist * (1 - (point if f == 'index' else 0)) + {'index': 0, 'middle': .03, 'ring': .06, 'pinky': .1}[f]; axis = self.tdir(H).cross(self.palm[s])
                a0 = q[f'{f}_0{i - 1}_{s}'] @ self.Q[f'{f}_0{i - 1}_{s}'].inverted() if i > 1 else h; q[b] = a0 @ Quaternion(axis, k) @ self.Q[b]
    # -- key poses ------------------------------------------------------------
    BASE = dict(hip=(0, 0, 0), lean=(0, 0, 0), look=(0, 0), fl=(0, 0, 0, 0), fr=(0, 0, 0, 0))
    def play(self, keys, seconds, repeat=1, seed=1, life=1., mirror=False):
        """keys: (time, {channel: value}). Left and right hands: (x, y, z, elbow xyz, fingers xyz, palm xyz, fist, point, thumb)."""
        N = round(seconds * self.fps); rng = np.random.default_rng(seed); ph = rng.uniform(0, 6.28, 12); T = [k for k, _ in keys] + [seconds / repeat]; full = []; now = {**self.BASE}
        for _, k in keys: now = {**now, **k}; full.append({c: np.array(v, float) for c, v in now.items()})
        full.append(full[0]); out = []
        def value(c, t, delay):
            t = (t - delay) % (seconds / repeat) if repeat > 1 or delay == 0 else max(0, t - delay)
            i = max(j for j in range(len(T) - 1) if T[j] <= t + 1e-9); u = ease(min(1, max(0, (t - T[i]) / max(1e-6, T[i + 1] - T[i])))); return full[i][c] * (1 - u) + full[i + 1][c] * u
        for f in range(N):
            g = f / N * 2 * math.pi; t = f / self.fps; sway = lambda a, b, k: life * (math.sin(g * a + ph[k]) + .5 * math.sin(g * b + ph[k + 1]))
            q = {k: v.copy() for k, v in self.q0.items()}; hip = value('hip', t, 0); lean = value('lean', t, .03) + np.array([.006 * sway(2, 5, 0), .010 * sway(1, 3, 2), .008 * sway(1, 4, 4)]); look = value('look', t, -.02 if False else 0)
            p = self.p0 + V(*hip) + V(.007 * sway(1, 2, 6), .004 * sway(1, 3, 8), -.003 * abs(sway(2, 3, 10))); breath = .012 * math.sin(g * max(1, round(seconds / 3.2)))
            tilt = lambda k: Quaternion((0, 0, 1), lean[1] * k) @ Quaternion((1, 0, 0), lean[0] * k) @ Quaternion((0, 1, 0), lean[2] * k)
            up = lambda b: self.Q[b]                                                       # start from an upright spine
            q['pelvis'] = tilt(.25) @ up('pelvis')
            for b, k in (('spine_01', .5), ('spine_02', .75), ('spine_03', 1.)): q[b] = tilt(k) @ Quaternion((1, 0, 0), -breath * k) @ up(b)
            for s in 'lr': q[f'clavicle_{s}'] = q['spine_03'] @ self.Q['spine_03'].inverted() @ self.Q[f'clavicle_{s}']
            for b, k in (('neck_01', .45), ('head', 1.)): q[b] = Quaternion((0, 0, 1), look[0] * k + lean[1] * .3) @ Quaternion((1, 0, 0), look[1] * k + lean[0] * .25) @ self.Q[b]
            for s in 'lr':
                at, fo, ba = self.stance[s]; x = value('f' + s, t, 0); lift = Quaternion((1, 0, 0), x[3]); foot = lift @ fo; self.leg(q, p, s, at + V(*x[:3]), foot); q[f'ball_{s}'] = Quaternion((1, 0, 0), x[3] * .25) @ ba
            chest = q['spine_03'] @ self.Q['spine_03'].inverted(); c = self.joint(q, p, ['spine_01', 'spine_02', 'spine_03'])
            for s in 'lr':
                h = value('h' + s, t, .02 if s == 'l' else .0); sg = 1 if s == 'l' else -1; m = lambda v: V(v[0] * sg, v[1], v[2]); free = h[15] if len(h) > 15 else 0
                at = c + chest @ (m(h[:3]) - self.H['spine_03']); at = at.lerp(m(h[:3]), free) + V(*[.0035 * life * math.sin(g * k + ph[i] + sg) for i, k in ((0, 3), (3, 4), (6, 5))])
                if s == 'l' or s == 'r':
                    U = f'upperarm_{s}'; rise = max(0, at.z - self.H[U].z - .05); q[f'clavicle_{s}'] = Quaternion(chest @ V(0, -1, 0), sg * -min(.38, rise * .75)) @ q[f'clavicle_{s}']   # shoulders rise with the arms
                self.hand(q, p, s, at, chest @ m(h[3:6]), m(h[6:9]), m(h[9:12]), h[12], h[13], h[14])
            out.append((q, p))
        if mirror: out = [self.flip(q, p) for q, p in out]
        return out
    def flip(self, q, p):
        o = {}; X = Matrix.Diagonal((-1, 1, 1))
        for b, r in q.items():
            m = b[:-2] + ('_r' if b.endswith('_l') else '_l') if b.endswith(('_l', '_r')) else b; d = (r @ self.Q[b].inverted()).to_matrix(); o[m] = (X @ d @ X).to_quaternion() @ self.Q[m]
        return o, V(-p.x, p.y, p.z)
    def signals(self):
        h = lambda at, elbow, fingers, palm, fist=0., point=0., thumb=0., free=0.: (*at, *elbow, *fingers, *palm, fist, point, thumb, free)
        down = h((.235, -.10, .89), (.5, .8, 0), (.03, -.12, -1), (-1, -.1, 0), .22)
        front = h((.23, -.42, 1.66), (.75, .1, -.7), (-.02, .05, 1), (0, 1, 0), .02); back = h((.215, -.20, 1.70), (.8, -.1, -.65), (-.06, .72, .62), (0, .62, -.75), .16)
        go = [(0, dict(hl=front, hr=front, lean=(.03, 0, 0))), (.36, dict(hl=back, hr=back, lean=(-.02, 0, 0))), (.46, dict(hl=back, hr=back))]
        out = {}
        out['come'] = self.play(go, 4 * .92, 4, 3)
        def torch(at, elbow, fingers, wand): f, w = V(*fingers).normalized(), V(*wand); return h(at, elbow, tuple(f), tuple(f.cross(w).normalized()), 1.)
        tf, tb = torch((.23, -.42, 1.62), (.75, .1, -.7), (0, -.75, .55), (.04, .5, .85)), torch((.215, -.20, 1.68), (.8, -.1, -.65), (0, -.12, 1), (.05, .97, .12)); tp = torch((.40, -.16, .95), (.6, .6, .3), (.20, -.95, -.05), (.62, -.05, -.78))
        out['comeW'] = self.play([(0, dict(hl=tf, hr=tf, lean=(.03, 0, 0))), (.36, dict(hl=tb, hr=tb, lean=(-.02, 0, 0))), (.46, dict(hl=tb, hr=tb))], 4 * .92, 4, 3)
        point = h((.40, -.16, .93), (.6, .6, .3), (.42, -.12, -.9), (-.8, -.2, -.3), .85, 1.)
        turn = [(0, dict(hl=front, hr=point, lean=(.02, -.06, .02), look=(-.16, .05))), (.38, dict(hl=back, lean=(-.02, .03, .02))), (.48, dict(hl=back))]
        out['turnL'] = self.play(turn, 3 * .96, 3, 4); out['turnR'] = self.play(turn, 3 * .96, 3, 5, mirror=True); turnw = [(0, {**turn[0][1], 'hl': tf, 'hr': tp}), (.38, {**turn[1][1], 'hl': tb}), (.48, dict(hl=tb))]; out['turnLW'] = self.play(turnw, 3 * .96, 3, 4); out['turnRW'] = self.play(turnw, 3 * .96, 3, 5, mirror=True)
        cross = lambda y: h((-.055, -.13 + y, 1.86), (1, .1, -.1), (-.42, -.05, .9), (0, -1, 0), 1.); wide = h((.30, -.16, 1.84), (1, .1, -.2), (.1, -.05, 1), (0, -1, 0), 1.)
        out['stop'] = self.play([(0, dict(hl=cross(-.03), hr=cross(.035), lean=(-.03, 0, 0), look=(0, -.03))), (3.4, dict(hl=cross(-.03), hr=cross(.035))), (4.0, dict(hl=cross(-.035), hr=cross(.04), lean=(-.045, 0, 0)))], 5, 1, 6)
        fists = h((.215, -.14, 1.90), (1, .1, -.2), (.03, -.05, 1), (0, -1, 0), 1.); openh = h((.225, -.15, 1.90), (1, .1, -.2), (.05, -.04, 1), (0, -1, 0), 0.)
        bow = h((.42, -.42, .98), (.6, .5, .1), (.42, -.52, -.72), (0, -.4, -.9), 0.); sky = h((.42, .06, 1.80), (.8, .4, -.4), (.62, .14, .77), (0, -1, 0), 0.)
        a, b = (h((.52, -.12, 1.02), (.5, .7, .1), (.75, -.06, -.66), (-.1, -.95, -.1), 0.), h((.46, -.10, 1.78), (.6, .5, -.5), (.70, 0, .72), (-.1, -1, 0), 0.))
        out['tension'] = self.play([(0, dict(hl=down, hr=down, lean=(0, 0, 0), look=(0, 0))), (.55, dict(hl=fists, hr=fists, look=(.5, 0))), (1.15, dict(hl=fists, hr=fists, look=(-.5, 0))), (1.75, dict(hl=openh, hr=openh, look=(0, 0))), (2.15, dict(hl=openh, hr=openh, fl=(.10, -.10, 0, 0), hip=(.03, -.04, -.05))), (2.6, dict(hl=a, hr=b, lean=(.05, .10, .16), look=(.35, .05), hip=(.06, -.05, -.09))), (4.9, dict(hl=a, hr=b)), (5.5, dict(hl=down, hr=down, lean=(0, 0, 0), look=(0, 0), hip=(0, 0, 0), fl=(0, 0, 0, 0)))], 6.2, 1, 7)
        up = h((.19, -.46, 1.44), (.5, .3, -.8), (-.55, -.8, .12), (-.75, .5, .0), 1., 0., 1.)
        out['thumb'] = self.play([(0, dict(hr=up, hl=down, lean=(.03, .05, 0), look=(0, .02))), (1.3, dict(hr=h((.18, -.49, 1.50), (.5, .3, -.8), (-.55, -.8, .12), (-.75, .5, .0), 1., 0., 1.))), (1.7, dict(hr=up)), (3.2, dict(hr=up, look=(.35, 0)))], 4.4, 1, 8)
        sal = h((.238, -.225, 1.535), (1, -.15, -.35), (-.80, .12, .52), (-.42, .25, -.80), 0.); half = h((.23, -.28, 1.36), (.9, .2, -.4), (-.3, -.6, .7), (-.4, .8, .2), 0.)
        S = [(0, dict(hl=down, hr=down, look=(0, 0))), (.30, dict(hr=half)), (.60, dict(hr=sal, lean=(-.02, 0, 0))), (1.7, dict(hr=sal)), (1.95, dict(hr=half)), (2.3, dict(hr=down, lean=(0, 0, 0)))]
        out['salute'] = self.play(S, 3.2, 1, 9)
        # Launch: salute returned, arm overhead, down to touch the deck towards the bow, then level and held. The bow is to the left (+X)
        over = h((.20, -.12, 1.92), (1, .1, -.2), (.05, -.05, 1), (0, -1, 0), 0.)
        lunge = dict(fl=(.62, -.05, 0, 0), fr=(-.24, .06, .075, .85), hip=(.22, -.06, -.56), lean=(.92, .62, .42))
        touch = (*(-.40, -.60, .165), *(-.5, .6, .5), *(-.35, -.45, -.80), *(.2, .75, -.5), .02, 0, 0, 1.); level = (*(-1.0, -.18, .82), *(-.1, .2, -.9), *(-1, -.03, .02), *(0, -.1, -1), .9, 1., 0, 1.)
        rest = h((.24, -.18, .98), (.8, .8, .2), (-.3, -.7, -.6), (-.4, .2, -.9), .3)
        # the right hand is mirrored in X, so its negative X reaches towards the bow
        out['launch'] = self.play([(0, dict(hl=down, hr=down, look=(0, 0))), (.30, dict(hr=half)), (.6, dict(hr=sal)), (1.25, dict(hr=sal)), (1.7, dict(hr=over, look=(.55, 0), lean=(-.03, .1, -.05))), (2.1, dict(hr=over, look=(-.5, 0))), (2.45, dict(hr=over, look=(.7, .05), fl=(.36, -.03, .09, -.1), hip=(.08, -.01, -.10), lean=(.02, .2, .15))), (2.85, dict(hr=touch, hl=rest, look=(.9, .10), **lunge)), (3.12, dict(hr=touch)), (3.45, dict(hr=level, look=(1.05, -.02), hip=(.27, -.02, -.52), lean=(.02, .55, .30))), (5.3, dict(hr=level)), (5.9, dict(hr=half, hl=down, fl=(.30, -.03, .07, 0), fr=(-.05, .02, .03, .3), hip=(.08, 0, -.12), lean=(.02, .1, .1), look=(.8, 0))), (6.5, dict(hr=down, hl=down, fl=(0, 0, 0, 0), fr=(0, 0, 0, 0), hip=(0, 0, 0), lean=(0, 0, 0), look=(.6, 0)))], 7.4, 1, 10)
        for k in ('tension', 'launch'): out[k + 'R'] = [self.flip(q, p) for q, p in out[k]]
        fold = lambda z, y: h((-.085, y, z), (.75, .15, -.75), (-.95, -.22, .12), (.1, .95, -.2), .35)
        cl, cr = h((-.10, -.235, 1.17), (.8, .1, -.7), (-.93, .22, .22), (.15, .9, .1), .3), h((-.10, -.265, 1.215), (.8, .1, -.7), (-.92, .28, -.12), (.1, .9, .2), .3)
        out['arms'] = self.play([(0, dict(hl=cl, hr=cr, lean=(-.035, 0, 0), hip=(.025, .01, -.004), look=(.1, .02))), (2.6, dict(look=(-.45, .0))), (4.4, dict(look=(-.4, .03), hip=(-.028, .01, -.006), lean=(-.03, -.04, -.02))), (7.6, dict(look=(.35, .0))), (9.2, dict(look=(.3, .05)))], 11, 1, 11, 1.4)
        hipl = h((.235, -.045, 1.015), (1, .55, .1), (-.42, -.62, -.62), (-.85, .1, .3), .30)
        out['hips'] = self.play([(0, dict(hl=hipl, hr=hipl, lean=(-.03, 0, 0), hip=(-.03, 0, -.006), look=(-.2, .03))), (3.0, dict(look=(.5, .0), lean=(-.02, .08, 0))), (5.4, dict(look=(.45, .04), hip=(.03, .005, -.006))), (8.2, dict(look=(-.1, -.05), lean=(-.04, -.05, 0)))], 10, 1, 12, 1.4)
        return out
