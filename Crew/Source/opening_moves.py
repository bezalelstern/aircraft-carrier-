"""Things that move in the opening match, 46 to 55: every one is a function of time, so a jump in the film gives the
same picture. python3 opening_moves.py writes Crew/Web/Opening-Moves.json (30 rows per second, read between rows) and prints what was checked.
Space: metres, y up, deck at y 0, 0 s = start of the shot. Each thing has its own origin, told in its `space`."""
import json, math, os, sys, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from opening_rig import *
import opening as O
N, WIRE, HOSE, G = 40, .019, .03, 9.81                       # points of a cable, half its thickness, half that of the hose
MOVES = {}
def move(n, shots, length, **about):
    def add(fn): MOVES[fn.__name__] = (fn, dict(item=n, shots=shots, length=length, **about)); return fn
    return add
smooth = lambda x: ease(np.clip(x, 0, 1)); bump = lambda x: np.exp(-np.asarray(x, float) ** 2)
def soft(x, w): return .5 * (x + np.sqrt(x * x + w * w))     # like max(0, x), but round at 0
def along(points, s):
    """Points at the lengths s along a line of points."""
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(points, axis=0), axis=1))]; return np.stack([np.interp(s, d, points[:, k]) for k in range(3)], 1)
def chain(start, heading, step):
    """A line of fixed length from its first point and the way it goes at each piece."""
    return np.concatenate([[start], np.asarray(start, float) + np.cumsum(unit(heading) * step, 0)])
def fall_back(angle, t0, t1, t):
    """Up and over: 0 to 1 between t0 and t1, slow over the top, quick at the end, then one small hop."""
    u = np.clip((t - t0) / (t1 - t0), 0, 1); a = .62 * (1 - (1 - np.clip(u / .6, 0, 1)) ** 1.8) + .38 * np.clip((u - .45) / .55, 0, 1) ** 2.; h = np.clip((t - t1) / .16, 0, 1); return angle * (a - .035 * 4 * h * (1 - h))

# ---------------------------------------------------------------------------- the arresting cable
@move(46, 'rc58', .7, kind='line', thick=2 * WIRE, space='x along the cable, x 0 where the wheel crosses, z the way the aircraft goes')
def wireLift(t):
    """The wheel crosses at 0.35 s and presses the cable down, the cable jumps up behind it, the hook takes it at 0.43 s and pulls it out as a flat curve."""
    x = np.linspace(-6, 6, N); rest = WIRE + .045 * (.5 + .5 * np.cos(x * 2 * math.pi / 6)) ; s = t - .35
    press = bump((t - .35) / .018) * bump(x / .55); y = rest * (1 - press) + WIRE * press
    if s > 0:                                                # the push leaves to both sides as a wave and dies away
        c, w = 26., .55; hop = .20 * (1 - math.exp(-s / .02)) * math.exp(-s / .30); y = y + hop * (.62 * (bump((np.abs(x) - c * s) / (w + 3 * s))) + .55 * bump(x / (.9 + 5 * s)) * math.exp(-s / .10)) * (1 + .25 * np.sin(x * 5 - s * 60) * math.exp(-s / .12))
    p = s - .08; z = 0 * x
    if p > 0:                                                # hook: 58 m/s, the bend runs out along the cable at 95 m/s
        v, c = 58., 95.; g = p * p / (p + .035); reach = c * g + .25; z = v * g * soft(1 - np.abs(x) / reach, .10) / soft(1., .10); lift = .34 * (1 - math.exp(-g / .05)); y = y + lift * soft(1 - np.abs(x) / reach, .12)
    return np.c_[x, np.maximum(y, WIRE), z]
@move(47, 'rc61', .8, kind='line', thick=2 * WIRE, fitting=dict(at=0, length=.16, thick=.075), space='first point: the free end with its fitting, which lies ahead at x 0 and points to +x; the rest of the cable goes to -x')
def wireCurl(t):
    """The end with the fitting lifts 25 cm, turns over and falls back within 0.65 s, over a sharp bend 40 cm behind the end."""
    s = np.linspace(0, 3.2, N); mid = (s[1:] + s[:-1]) / 2; a = fall_back(rad(172), .02, .64, t); tilt = rad(40)                        # the turn leans to the side: 0.40 m long, 0.25 m high
    k = smooth((.40 + .07 - mid) / .14); lash = .16 * bump((mid - .75 - 2.2 * max(0, t)) / .30) * smooth(t / .1) * math.exp(-max(0, t) / .35); th = a * k; d = np.stack([np.cos(th), np.sin(th) * math.sin(tilt), np.sin(th) * math.cos(tilt)], 1); d[:, 2] += lash + .10 * np.sin(mid * 2.3); d = unit(d)
    P = chain((-3.2, WIRE, 0), d[::-1], (s[1] - s[0]))[::-1]; w = .045 * smooth(t / .12) * (1 - smooth((t - .5) / .2)) * bump((s - .42) / .28); P[:, 1] = np.maximum(P[:, 1] + w, WIRE); return P
@move(48, 'rc62', .8, kind='line', thick=2 * WIRE, space='first point: the tip at +x; the wave stands at x 0')
def wireWave(t):
    """One wave stands almost still and grows to 0.30 m height over 1.5 m, then the tip folds over at 0.6 s."""
    L = 4.6; s = np.linspace(0, L, N); mid = (s[1:] + s[:-1]) / 2; back = L - mid; wide = 1.5; x0 = 2.05 + .10 * t; hgt = .07 + .23 * smooth((t + .05) / .5); u = (back - x0) / wide; on = (u > 0) & (u < 1); shape = np.where(on, np.sin(2 * math.pi * np.clip(u, 0, 1)) * np.sin(math.pi * np.clip(u, 0, 1)) ** .5, 0); lo, hi = 0., 1.5
    for _ in range(30):
        m = (lo + hi) / 2; h = np.max(np.cumsum(np.sin(m * shape)[::-1])) * (s[1] - s[0]); lo, hi = (m, hi) if h < hgt else (lo, m)
    th = m * shape; a = fall_back(rad(165), .42, .78, t); k = smooth((.34 - mid) / .12); th = th + a * k; tilt = rad(62); d = np.stack([np.cos(th), np.where(k > 0, np.sin(th) * math.sin(tilt), np.sin(th)), np.where(k > 0, np.sin(th) * math.cos(tilt), 0) + .07 * np.sin(back * 1.9)], 1); d[:, 1] = np.where(k > 0, d[:, 1], np.sin(th))
    P = chain((-2.8, WIRE, 0), d[::-1], s[1] - s[0])[::-1]; P[:, 1] = np.maximum(P[:, 1], WIRE); return P
@move(49, 'rc63', .9, kind='line', thick=.04, connector=dict(at=14, length=.34, thick=.095), space='the cable runs to +x past the lens at x 0, z 0; first point ahead')
def wireDrag(t):
    """Heavy cable with a connector, pulled across at 6 m/s; it hops up to 5 cm, each piece when it comes over the same rough places."""
    s = np.linspace(0, 5.4, N); x = 2.3 + 6. * (t - .30) - s; lag = s / 6.; hop = np.abs(np.sin(x * 2.9 + .6)) ** 1.5 * (.5 + .5 * np.sin(x * 1.13 + t * 9 + 1.)) * .05; near = bump((s - s[14]) / .35); y = .020 + hop * (1 - .3 * near) + .028 * near; z = .10 * np.sin(x * 1.1 + .4) + .05 * np.sin((t - lag) * 11) * smooth(s / 1.5); P = np.c_[x, y, z]; d = np.diff(P, axis=0); q = chain(P[0], d, s[1] - s[0]); q[:, 1] = P[:, 1]; return q
@move(50, 'rc65', 1.0, kind='line', thick=2 * WIRE, space='first point: where the cable leaves the deck, x 0; the pull goes to +x and up')
def wireDrop(t):
    """Slack in loops, pulled straight within one frame at 0.2 s, then a line at 15 degrees that sinks to 11 and trembles for a moment."""
    u = np.linspace(0, 1, N); a = rad(15 - 4.2 * smooth((t - .22) / 1.1)); L = 8.; hum = .035 * math.exp(-max(0, t - .22) / .16) * math.cos(2 * math.pi * 13 * (t - .22)) * np.sin(math.pi * u); line = np.c_[u * L * math.cos(a), WIRE + u * L * math.sin(a) + hum, 0 * u]
    sag = np.c_[u * 6.9, WIRE + .02 * np.sin(u * 9) ** 2 + 1.9 * np.clip((u - .55) / .45, 0, 1) ** 2.4, .42 * np.sin(u * 8.5) * np.sin(math.pi * u) ** .6]; sag[:, 1] += .015 * math.sin(t * 7) * np.sin(math.pi * u); k = np.clip((t - .1999) * FPS, 0, 1); P = sag + (line - sag) * k; P[:, 1] = np.maximum(P[:, 1], WIRE); return P

# ---------------------------------------------------------------------------- bars, carts, hose
@move(51, 'rc79, rc24', 1.1, kind='body', model='Holdback in Stores', columns='x y z of the deck end, then turn x y z w', space='x ahead along the track, 0 at the deck end while it holds')
def barDrop(t):
    """The red holdback bar lets go of the nose gear at 0.35 s, falls on the deck, bounces once and lies still."""
    up, flat = rad(20.), rad(1.4); s = t - .35; a = 1.5 * G / 1.5; T1 = math.sqrt(2 * (up - flat) / a); v = .34 * a * T1; T2 = 2 * v / a
    rise = up if s < 0 else up - .5 * a * s * s if s < T1 else flat + v * (s - T1) - .5 * a * (s - T1) ** 2 if s < T1 + T2 else flat; j = max(0, s); jerk = -.045 * (1 - math.exp(-j / .05)); yaw = rad(3.4) * (1 - math.exp(-j / .16)); roll = rad(38) * smooth(j / (T1 + T2)); y = .026 + .022 * math.sin(math.pi * np.clip((s - T1) / T2, 0, 1)) * (s > T1)
    q = qmul(qmul(qaxis((0, 1, 0), yaw), qaxis((0, 0, 1), rise)), qaxis((1, 0, 0), roll)); return np.r_[jerk, y, 0, q]
CART = dict(rolling=.202, wheels=[[-.78, .202, -.40], [-.78, .202, .40], [.78, .202, -.40], [.78, .202, .40]], halfWidth=.063)
@move(53, 'rc35, rc36', 4., kind='carts', wheelRadius=CART['rolling'], wheels=CART['wheels'], wheelHalfWidth=CART['halfWidth'], speed=1.2, carts=[dict(z=2.21), dict(z=-3.2)], columns='way, wheel turn in radians, load y, load roll in radians, load pitch in radians, of the first cart, then of the second one', space='the carts roll to +z; way 0 at 0 s. Cart model from Stores: x ahead. Measured from the clip origin of pushLow behind the first cart')
def cartRoll(t):
    """Two carts with bombs at 1.2 m/s: way, wheel turn and a load that shakes by 3 mm."""
    o = []
    for f in (0., 1.7): w = 1.2 * t; o += [w, w / CART['rolling'], .0016 * math.sin(2 * math.pi * 7.3 * t + f) + .0014 * math.sin(2 * math.pi * 11.7 * t + 2.1 * f + 1), .0022 * math.sin(2 * math.pi * 5.1 * t + f), .0010 * math.sin(2 * math.pi * 6.3 * t + 1.3 * f)]
    return np.array(o)
@move(54, 'rc34', 3.8, zero=1.1, kind='line', thick=2 * HOSE, space='clip origin of pullHose. Its path is not added: place it like the person at 0 s', grips='pullHose holds it 4 cm inside the points `hands` (left, right)', hands=[17, 20])
def hoseDrag(t):
    """The hose lies flat ahead, rises to the hands in a curve and slides away behind. It goes with the hands, so its length stays."""
    c, i = HOLD['clip'], 0; T = np.asarray([t, t + 1e-3]); m, d = O.hose_line(T); m, d = m[0], d[0]; m = m - np.array([0, min(.5 * G * max(0, t - 3.14) ** 2, m[1] - HOSE - .005), 0]); d = unit(d * np.array([1, min(1, (m[1] - HOSE) / .30), 1])); far = m + np.array([d[0] * 1.6, 0, 1.75]); far[1] = HOSE; low = m[1] - HOSE
    def curve_(p0, t0, p1, t1, k=60): u = np.linspace(0, 1, k)[:, None]; return (2 * u ** 3 - 3 * u ** 2 + 1) * p0 + (u ** 3 - 2 * u ** 2 + u) * t0 + (3 * u ** 2 - 2 * u ** 3) * p1 + (u ** 3 - u ** 2) * t1
    end = np.array([.10 - .45, HOSE, 6.]); hold = m + d * .24; A = np.concatenate([curve_(hold, d * 1.3, far, np.array([0, 0, 1.9])), curve_(far, np.array([0, 0, 1.6]), end, np.array([-.3, 0, 2.]))[1:]])
    back = m - d * .22; down = m + np.array([-.42, 0, -.62]); down[1] = HOSE; B = np.concatenate([curve_(back, -d * (.35 + 1.1 * low), down, np.array([-.55, -.02, -.75])), curve_(down, np.array([-.45, 0, -.6]), np.array([-1.0, HOSE, -2.6]), np.array([.2, 0, -1.]))[1:]])
    A[:, 1] = HOSE + soft(A[:, 1] - HOSE, .01) - .005; B[:, 1] = HOSE + soft(B[:, 1] - HOSE, .01) - .005; step = .14 * 2 / 3; ahead = along(np.concatenate([[m], A]), np.arange(1, 19) * step - step / 2)[::-1]; behind = along(np.concatenate([[m], B]), np.arange(1, 23) * step - step / 2); return np.concatenate([ahead, behind])
@move(55, 'rc08, rc11', 2.2, kind='numbers', bar=dict(hinge=[.02, .86, 1.16], length=O.BAR_LONG, thick=.06), columns='angle of the bar below level in degrees, way of the shuttle in metres', space='clip origin of barPull; the bar goes from its hinge to -z, the aircraft and the shuttle also go to -z')
def barLower(t):
    """The launch bar comes down by 40 degrees in 0.7 s into the shuttle, then the shuttle creeps 10 cm until it is tight."""
    return np.array([math.degrees(O.DOWN_BAR(np.array([t]))[0]), .10 * float(smooth((t - 1.38) / .55))])
HOLD = {}
def tool():
    """52: the bar of 1 m. Where the hands of the clips hold it and which way it goes, in the space of the hand bone at rest."""
    out = {}
    for name, s, end in (('barShoulder', 'l', 1), ('shuttleReach', 'r', 1), ('runLow', 'r', 1)): p, a, *_ = GRIP[s]; out[name] = dict(hand='hand_' + s, grip=[round(float(v), 4) for v in p - REST[ID['hand_' + s]]], axis=[round(float(v) * end, 4) for v in unit(a)], fromThinEnd=TOOL[name])
    return dict(item=52, shots='rc37, rc03, rc31', kind='model', length=1.0, profile=[[0, .015], [.02, .0175], [.80, .0175], [.83, .030], [.86, .036], [.97, .036], [1.0, .030]], holds=out, note='profile: metres from the thin end, radius. axis: from the hand to the thick end. Put the bar at hand + turn(grip) - turn(axis) * fromThinEnd')
TOOL = dict(barShoulder=.12, shuttleReach=.36, runLow=.42)

def table(name): fn, about = MOVES[name]; T = np.arange(-round(about.get('zero', PAD) * FPS), round((about['length'] + PAD) * FPS) + 1) / FPS; return T, np.array([fn(float(t)) for t in T])
def check(name, X, about):
    """No jump but the one that is asked for, nothing in the deck, lines keep their length."""
    o = {}
    if about['kind'] == 'line':
        L = np.linalg.norm(np.diff(X, axis=1), axis=2).sum(1); o['length'] = [round(float(L.min()), 2), round(float(L.max()), 2)]; o['lowest'] = round(float(X[..., 1].min() - about['thick'] / 2) * 1000, 1); o['highest'] = round(float(X[..., 1].max()), 2)
    o['step'] = round(float(np.abs(np.diff(X, axis=0)).max()), 2); return o
if __name__ == '__main__':
    HOLD['clip'] = None; out = {}
    for n, (fn, about) in MOVES.items():
        T, X = table(n); print(n, X.shape, check(n, X, about)); out[n] = dict(**{'zero': PAD, **about}, does=fn.__doc__, rows=np.round(X, 4).tolist())
    out['toolBar'] = tool(); out['wireLift']['paysOut'] = True; assert all(np.isfinite(np.array(v.get('rows', 0))).all() for v in out.values()); json.dump(dict(fps=FPS, moves=out), open(os.path.join(WEB, 'Opening-Moves.json'), 'w'), separators=(',', ':'))
