"""Pictures of the opening clips with the real mesh and paint, drawn by opening_draw.c on the processor.
python3 opening_preview.py sheets OUT [names]    six pictures from the front and six from the side, one JPEG per clip
python3 opening_preview.py films OUT [names]     one MP4 per clip: large, at normal speed, then slow, then from the side
Reads the packed Crew/Web/Crew-Opening.bin, so it shows what the viewer will get."""
import ctypes, json, math, os, subprocess, sys, tempfile, numpy as np
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from opening_rig import *
SO = os.path.join(tempfile.gettempdir(), 'opening_draw.so'); SRC = os.path.join(HERE, 'opening_draw.c')
if not os.path.exists(SO) or os.path.getmtime(SO) < os.path.getmtime(SRC): subprocess.run(['gcc', '-O3', '-march=native', '-ffast-math', '-fopenmp', '-shared', '-fPIC', SRC, '-o', SO, '-lm'], check=True)
lib = ctypes.CDLL(SO); P = lambda a, t: np.ascontiguousarray(a, t).ctypes.data_as(ctypes.POINTER({np.float32: ctypes.c_float, np.int32: ctypes.c_int, np.uint8: ctypes.c_uint8}[t]))
JERSEY = dict(yellow=0xe0a800, green=0x1e7a3c, blue=0x1c3f9e, red=0xb3161b, purple=0x5a2a86, brown=0x5d3a20, white=0xd9d9d2, black=0x1a1a1c)
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4); srgb = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.maximum(c, 1e-9) ** (1 / 2.4) - .055)
hexlin = lambda h: lin(np.array([(h >> 16) & 255, (h >> 8) & 255, h & 255]) / 255.)
MESH = Mesh(); _paint = {}
def paint(jersey):
    """The colour map with the jersey, coat and helmet of one job, as in the shader of crew.js."""
    if jersey in _paint: return _paint[jersey]
    n = 1024; im = lambda k: np.asarray(Image.open(os.path.join(WEB, f'Crew-C01-{k}.webp')).convert('RGB').resize((n, n), Image.BOX), float) / 255
    c, t, s = lin(im('Color')), im('Tint'), im('Surface'); bare = t.min(2, keepdims=True); t = t - bare; j = hexlin(JERSEY[jersey]); skin = hexlin(0x9f7a66)
    c = c * (np.maximum(0, 1 - t.sum(2, keepdims=True) - bare) + t[..., :1] * j + t[..., 1:2] * j * .62 + t[..., 2:] * j + bare * skin) * (.30 + .70 * s[..., :1])
    _paint[jersey] = (srgb(np.clip(c, 0, 1)) * 255 + .5).astype(np.uint8); return _paint[jersey]
RELIEF = np.asarray(Image.open(os.path.join(WEB, 'Crew-C01-Normal.webp')).convert('RGB').resize((1024, 1024), Image.BOX))

# ---------------------------------------------------------------------------- simple shapes for things that are held
def tube(points, r, color, sides=10):
    p = np.asarray(points, float); r = np.broadcast_to(r, len(p)); d = unit(np.gradient(p, axis=0)); u = np.cross(d, np.where(np.abs(d[:, 1:2]) > .9, [[1., 0, 0]], [[0., 1, 0]])); u = unit(u); w = np.cross(d, u); a = np.linspace(0, 2 * math.pi, sides, endpoint=False)
    n = u[:, None] * np.cos(a)[None, :, None] + w[:, None] * np.sin(a)[None, :, None]; v = p[:, None] + n * r[:, None, None]; k = len(p); f = []
    for i in range(k - 1):
        for j in range(sides): a_, b_ = i * sides + j, i * sides + (j + 1) % sides; f += [(a_, b_, a_ + sides), (b_, b_ + sides, a_ + sides)]
    V = np.concatenate([v.reshape(-1, 3), p[[0]], p[[-1]]]); N = np.concatenate([n.reshape(-1, 3), -d[[0]], d[[-1]]]); m = k * sides; f += [(m, (j + 1) % sides, j) for j in range(sides)] + [(m + 1, m - sides + j, m - sides + (j + 1) % sides) for j in range(sides)]
    return V, N, np.array(f), np.array(color, float)
def bar(a, b, r, color, r2=None): a, b = np.asarray(a, float), np.asarray(b, float); return tube(a + (b - a) * np.linspace(0, 1, 5)[:, None], np.linspace(r, r2 or r, 5), color, 14)
def box(c, size, color, q=(0, 0, 0, 1.)):
    s = np.asarray(size, float) / 2; V, N, F = [], [], []
    for i in range(3):
        for e in (-1, 1):
            n = np.zeros(3); n[i] = e; u = np.zeros(3); u[(i + 1) % 3] = 1; w = np.cross(n, u); k = len(V); V += [(n + a * u + b * w) * s for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; N += [n] * 4; F += [(k, k + 1, k + 2), (k, k + 2, k + 3)]
    return turn(q, np.array(V)) + np.asarray(c, float), turn(q, np.array(N)), np.array(F), np.array(color, float)
def ball(c, r, color, q=(0, 0, 0, 1.)):
    a, b = np.meshgrid(np.linspace(0, math.pi, 11), np.linspace(0, 2 * math.pi, 16, endpoint=False), indexing='ij'); n = np.stack([np.sin(a) * np.cos(b), np.cos(a), np.sin(a) * np.sin(b)], -1).reshape(-1, 3); r = np.broadcast_to(r, 3); F = []
    for i in range(10):
        for j in range(16): k, l = i * 16 + j, i * 16 + (j + 1) % 16; F += [(k, l, k + 16), (l, l + 16, k + 16)]
    return turn(q, n * r) + np.asarray(c, float), turn(q, unit(n / r)), np.array(F), np.array(color, float)
STEEL, RED, WHITE, DARK, RUBBER, ORANGE = (.30, .31, .32), (.42, .02, .02), (.62, .62, .58), (.02, .02, .022), (.05, .045, .04), (.6, .16, .02)
CUPS = [ball((.118 * s, 1.583, .031), (.026, .061, .054), (.018, .02, .024)) for s in (1, -1)]

def person(D, p, place=(0, 0, 0), jersey='yellow'):
    """One frame of one person as triangles in the scene."""
    v, n = MESH.skin(D, p, normals=True); h = D[ID['head']]; hp, hr = p[ID['head']], REST[ID['head']]; keep = MESH.gear[MESH.f[:, 0], 0] < .5; Y = qaxis((0, 1, 0), rad(place[2])); o = np.array([place[0], 0, place[1]])
    parts = [(v, n, MESH.f[keep], jersey)] + [(turn(h, a - hr) + hp, turn(h, b), f, c) for a, b, f, c in CUPS]; return [(turn(Y, a) + o, turn(Y, b), f, c) for a, b, f, c in parts]
def picture(parts, size, eye, aim, fov=30, mode=0, sun=(.55, .62, .56), origin=(0, 0, 0)):
    W, H_ = size; V, N, C, T, F = [], [], [], [], []; k = 0; tex = None
    for v, n, f, c in parts:
        if isinstance(c, str):
            t = paint(c); first = tex is None or t is tex; tex = t if tex is None else tex; uv = MESH.uv.copy(); col = np.ones((len(v), 3)); glove = np.abs(MESH.v[:, 0]) > .43
            if not first: base = {}; ratio = None
            C.append(col); T.append(np.mod(uv, 1) if first else np.mod(uv, 1))
            if not first: C[-1] = np.where((TINTED[:, None]), (hexlin(JERSEY[c]) + .004) / (hexlin(JERSEY[FIRST[0]]) + .004), 1.)
            else: FIRST[0] = c
        else: C.append(np.repeat([c], len(v), 0)); T.append(np.full((len(v), 2), -1.))
        V.append(v); N.append(n); F.append(f + k); k += len(v)
    V, N, C, T, F = (np.concatenate(x) for x in (V, N, C, T, F)); tex = tex if tex is not None else paint('yellow'); eye, aim = np.asarray(eye, float), np.asarray(aim, float); f = unit(aim - eye); r = unit(np.cross(f, (0, 1, 0))); u = np.cross(r, f); out = np.empty((H_, W, 3), np.uint8)
    lib.draw(W, H_, len(V), P(V, np.float32), P(N, np.float32), P(T, np.float32), P(C, np.float32), len(F), P(F, np.int32), P(tex, np.uint8), P(RELIEF, np.uint8), 1024, P(np.r_[eye, r, u, f], np.float32), ctypes.c_float(1 / math.tan(rad(fov) / 2)), P(np.array(sun), np.float32), mode, P(np.array(origin), np.float32), out.ctypes.data_as(ctypes.POINTER(ctypes.c_uint8)))
    return Image.fromarray(out)
FIRST = ['yellow']
_t = np.asarray(Image.open(os.path.join(WEB, 'Crew-C01-Tint.webp')).convert('RGB').resize((1024, 1024), Image.BOX), float) / 255; _uv = np.mod(MESH.uv, 1); _s = _t[np.minimum(1023, (_uv[:, 1] * 1024).astype(int)), np.minimum(1023, (_uv[:, 0] * 1024).astype(int))]; TINTED = (_s.max(1) - _s.min(1)) > .35

# ---------------------------------------------------------------------------- the packed clips
UNDER = dict(followJet='watchVest')
class Library:
    def __init__(self, stem='Crew-Opening'):
        self.info = json.load(open(os.path.join(WEB, stem + '.json'))); self.rows = np.fromfile(os.path.join(WEB, stem + '.bin'), '<i2').reshape(self.info['frames'], NB + 1, 4).astype(float)
    whole = False                                            # True: a loop once, with its way in and its way out
    def ends(self, name):
        """First and last second that are stored."""
        c = self.info['clips'][name]; return (-c['wayIn']['frames'] / FPS, (c['frames'] + c['wayOut']['frames'] - 1) / FPS) if 'wayIn' in c else (-c.get('zero', 0), (c['frames'] - 1) / FPS - c.get('zero', 0))
    def pose(self, name, t):
        """World turns, places and path of a clip at a second of the film."""
        c = self.info['clips'][name]; f = (t + c.get('zero', 0)) * FPS; n, s = c['frames'], c['start']; loop = c.get('loop')
        if self.whole and 'wayIn' in c: s, f, n, loop = c['wayIn']['start'], f + c['wayIn']['frames'], n + c['wayIn']['frames'] + c['wayOut']['frames'], False
        f = f % n if loop else min(max(f, 0), n - 1); i = int(f); u = f - i; j = (i + 1) % n if loop else min(n - 1, i + 1); a, b = self.rows[s + i], self.rows[s + j]
        q = slerp(unit(a[:NB]), unit(b[:NB]), np.full(NB, u))
        if c.get('overlay'):                                 # on top of a person who stands or sits
            o = self.info['clips'][UNDER.get(name, 'sitConsole')]; k = round(t * FPS) % o['frames'] if o.get('loop') else 15; a = b = self.rows[o['start'] + k]; q = qmul(q, unit(a[:NB]))
        D = np.zeros((NB, 4)); p = np.zeros((NB, 3)); D[0, 3] = 1; pel = (a[NB, :3] * (1 - u) + b[NB, :3] * u) / 8192
        for k, o in enumerate(ABOVE):
            if o >= 0: D[k] = qmul(D[o], q[k]); p[k] = p[o] + turn(D[o], REST[k] - REST[o]) if k > 1 else pel
        r = np.zeros(3) if 'path' not in c and 'speed' not in c else np.array([0, c['speed'] * t, 0]) if 'speed' in c else np.array(c['path'][i]) * (1 - u) + np.array(c['path'][j]) * u
        return D, p, r
FONT = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',) if os.path.exists(f)), None); font = lambda s: ImageFont.truetype(FONT, s) if FONT else ImageFont.load_default(s)

# How each clip is looked at: heading of the camera as in the film shot (0 = from the front, 90 = from the left hand), closeness, height of the aim.
VIEWS = {'kneelSweep': (160, 1.15, .82, (.22, 0, 0)), 'kneelSweepR': (200, 1.15, .82, (-.22, 0, 0))}; ALONE = {}; AROUND = dict(squatReach=[(-.15, .5, 1.15)], barFit=[(-.05, .6, .95)], gearHand=[(.12, .6, .85)], barPull=[(0, .5, 1.05)], pullHose=[(0, .1, .8)], leanBar=[(-.22, 0, .4)], sitConsole=[(.4, .7, .8)], pilotLook=[(.4, .7, .8)], pilotGlance=[(.4, .7, .8)])   # a thing without a person: heading, distance, aim, height of the camera, field of view

def camera(az, dist, aim, up=.2): a = rad(az); return np.asarray(aim) + np.array([math.sin(a) * dist, up, math.cos(a) * dist])
def view_of(L, name):
    """Heading of the camera from the clip, closeness so that the people fill the picture."""
    key = (name, True) if L.whole else name
    if key in VIEWS or not L.whole and name in VIEWS: return VIEWS[key]
    import opening; about = opening.CLIPS[name][5]; c = L.info['clips'][name]; lo, hi = np.full(3, 9.), np.full(3, -9.)
    for t in np.linspace(*(L.ends(name) if L.whole else (0, c['length'])), 9):
        P = [];
        for n, place, _ in cast_of(L, name): D, p, r = L.pose(n, t); P.append(turn(qaxis((0, 1, 0), rad(place[2] + r[2])), p[1:]) + np.array([place[0], 0, place[1]]) + (np.array([r[0], 0, r[1]]) if len(cast_of(L, name)) == 1 else 0) * 0)
        P = np.concatenate(P); lo, hi = np.minimum(lo, P.min(0)), np.maximum(hi, P.max(0))
    for q in AROUND.get(name, []): lo, hi = np.minimum(lo, q), np.maximum(hi, q)
    hi[1] += .24; lo[1] = min(lo[1], 0); wide = max(hi[0] - lo[0], hi[2] - lo[2]) + .22; span = max(hi[1] - lo[1] + .10, wide * (1.28 if L.whole else 1.05)); VIEWS[key] = (about.get('view', VIEWS.get(name, (25,))[0]), 2.0 / span, (hi[1] + lo[1]) / 2 - .02, ((hi[0] + lo[0]) / 2, 0, (hi[2] + lo[2]) / 2)); return VIEWS[key]
def scene(L, cast, t, clock=None):
    """All people and things of a clip at a second of the film. cast: [(clip, place, jersey)]."""
    parts, mid = [], []
    for name, place, jersey in cast:
        D, p, r = L.pose(name, t); a = rad(place[2]); q = np.array([place[0] + math.cos(a) * r[0] + math.sin(a) * r[1], place[1] - math.sin(a) * r[0] + math.cos(a) * r[1], place[2] + r[2]]); parts += person(D, p, q, jersey); mid.append([q[0], 0, q[1]])
    return parts, np.mean(mid, 0)
def folk(L, *rows): return [(n, place, L.info['clips'][n].get('jersey', 'yellow')) for n, place in rows]
class Casts(dict):
    def __missing__(self, k): raise KeyError(k)
CAST = {'highFiveA': [('highFiveA', (0, 0, 0), 'yellow'), ('highFiveB', (0, .90, 180), 'yellow')], 'handPassA': [('handPassA', (0, 0, 0), 'black'), ('handPassB', (0, 1.04, 180), 'green')], 'blastSit': [('blastSit', (0, 0, 0), 'black'), ('blastKneel', (-1.25, .15, 0), 'brown')], 'walkPairA': [('walkPairA', (0, 0, 0), 'red'), ('walkPairB', (-.40, -.40, 0), 'red')], 'crouchPairA': [('crouchPairA', (0, 0, 0), 'green'), ('crouchPairB', (0, -.72, 0), 'white')]}
THINGS = {}                                        # clips with more than one person, and what they hold: name -> fn(library, t) -> parts
def cast_of(L, name): return CAST.get(name, [(name, (0, 0, 0), L.info['clips'][name].get('jersey', 'yellow'))])
def shot(L, name, t, size, az, mode=0, fov=30):
    v = view_of(L, name); parts, mid = scene(L, cast_of(L, name), t); mid = mid - [np.mean([q[1][0] for q in cast_of(L, name)]), 0, np.mean([q[1][1] for q in cast_of(L, name)])]; parts += THINGS[name](L, t) if name in THINGS else []; aim = mid + np.array([0, v[2], 0]) + (np.array(v[3]) if len(v) > 3 else 0); return picture(parts, size, camera(az, 3.9 / v[1], aim), aim, fov, mode, sun=(math.sin(rad(az + 48)), .95, math.cos(rad(az + 48))), origin=mid)
def label(im, text, sub=''):
    d = ImageDraw.Draw(im); w, h = im.size; d.text((w * .035, h * .022), text, font=font(int(w * .045)), fill=(255, 255, 255), stroke_width=2, stroke_fill=(20, 24, 28)); d.text((w * .035, h * .022 + w * .06), sub, font=font(int(w * .032)), fill=(255, 226, 150), stroke_width=2, stroke_fill=(20, 24, 28)); return im
def write(out, size, frames):
    pipe = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{size[0]}x{size[1]}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '22', '-preset', 'veryfast', '-threads', '1', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE)
    for im in frames: pipe.stdin.write(im.tobytes())
    pipe.stdin.close(); pipe.wait()
def film(L, name, out, size=(640, 800), slow=1 / 3):
    """The whole clip at normal speed with its way in, hold and way back, the film part slowly, then both from the right angle. For things alone: normal twice, slow, from the side."""
    alone = name in PARTS; c = MOVES[name] if alone else L.info['clips'][name]; L.whole = not alone; loop = not alone and c.get('loop'); plan = []
    if alone: a, b = -c['zero'] * .6, c['length'] + .3; views = (0, 60)
    else: a, b = L.ends(name); a, b = (0, max(b, 2.2)) if 'gait' in (c['in'], c['out']) else (max(a, -1.1), b); az = view_of(L, name)[0]; views = (az, (az + 90) % 360)
    low, high = (max(a, -.1), min(b, c['length'] + .1, 1.7 if loop or c['length'] > 2 else 9)); low = a + math.floor((low - a) * FPS + .01) / FPS; high = min(high, low + 1.6)
    for view in views:
        plan += [(view, 1, a + i / FPS) for i in range(round((b - a) * FPS))] * (2 if b - a < 2.3 and view == views[0] else 1)
        if view == views[0] or not loop: plan += [(view, slow, low + i * slow / FPS) for i in range(round((high - low) * FPS / slow))]
    def frames():
        memo = {}
        for view, rate, t in plan:
            k = (view, round(t, 4))
            if k not in memo: memo[k] = shot_alone(name, t, size, 0, view) if alone else shot(L, name, t, size, view)
            yield label(memo[k].copy(), f"{c['item']}  {name}", 'normal speed' if rate == 1 else 'slow, one third')
    write(out, size, frames()); L.whole = False; return len(plan)
def sheet(L, name, out, size=(220, 275), n=6):
    """Six pictures from the side of the film, six from its right angle, six as a black shape against the light."""
    c = L.info['clips'][name]; ts = np.linspace(0, c['length'] * (1 - 1 / n if c.get('loop') else 1), n); az = view_of(L, name)[0]; im = Image.new('RGB', (size[0] * n, size[1] * 3)); d = ImageDraw.Draw(im)
    for i, t in enumerate(ts):
        for j, view in enumerate((az, (az + 90) % 360)): im.paste(shot(L, name, t, size, view), (i * size[0], j * size[1])); d.text((i * size[0] + 6, j * size[1] + 5), f'{t:.2f} s', font=font(15), fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
        im.paste(shot(L, name, t, size, az, 1), (i * size[0], 2 * size[1]))
    im.save(out, quality=74, method=5); return im
# ---------------------------------------------------------------------------- the things of Opening-Moves.json
MOVES = json.load(open(os.path.join(WEB, 'Opening-Moves.json')))['moves'] if os.path.exists(os.path.join(WEB, 'Opening-Moves.json')) else {}
def value(name, t): m = MOVES[name]; X = np.array(m['rows']) if 'X' not in m else m['X']; m['X'] = X; f = min(max((t + m['zero']) * FPS, 0), len(X) - 1); i = int(f); j = min(i + 1, len(X) - 1); return X[i] + (X[j] - X[i]) * (f - i)
def line(name, t, color=(.16, .15, .14), sides=12):
    m = MOVES[name]; P = value(name, t); u = np.linspace(0, len(P) - 1, len(P) * 4); from scipy.interpolate import CubicSpline; o = [tube(CubicSpline(np.arange(len(P)), P)(u), m['thick'] / 2, color, sides)]
    for k in ('fitting', 'connector'):
        if k in m: c = m[k]; a, b = P[c['at']], P[c['at'] + 1]; d = unit(b - a); o += [bar(a - d * .02, a + d * c['length'], c['thick'] / 2, STEEL, c['thick'] / 2 * .8), bar(a + d * c['length'] * .4, a + d * c['length'] * .5, c['thick'] * .6, STEEL)]
    return o
def lathe(profile, a, q, color):
    x = np.array(profile, float); k = [np.linspace(0, 1, 2)]; p = np.repeat(x[:, 0], 2)[1:-1] if False else x[:, 0]; return tube(np.asarray(a, float) + turn(q, np.c_[p, 0 * p, 0 * p]), x[:, 1], color, 16)
def tool_in_hand(L, clip, t, place=(0, 0, 0)):
    m = MOVES['toolBar']; h = m['holds'][clip]; D, p, r = L.pose(clip, t); i = ID[h['hand']]; Y = qaxis((0, 1, 0), rad(r[2])); g = turn(Y, p[i] + turn(D[i], h['grip'])) + np.array([r[0], 0, r[1]]); d = turn(Y, turn(D[i], np.array(h['axis']))); a = g - d * h['fromThinEnd']; x = np.array(m['profile']); return [tube(a + d * x[:, :1], x[:, 1], STEEL, 14)]
def cart(z, roll, dy=0., lean=0., pitch=0.):
    """A plain stand-in for Cart, CradlePair and two GBU12 of Stores, with their measures."""
    o = []; W = (.55, .55, .52); w = lambda x, y, s: np.array([s, y, z + x])
    for s in (-.27, .27): o.append(box(w(0, .34, s), (.045, .067, 1.76), W))
    for x in (-.88, 0, .88): o.append(box(w(x, .31, 0), (.5, .05, .05), W))
    for x, y, s in MOVES['cartRoll']['wheels']:
        q = qaxis((1, 0, 0), roll); o += [tube(w(x, y, s) + np.array([[-.056, 0, 0], [-.045, 0, 0], [.045, 0, 0], [.056, 0, 0]]), [.17, .205, .205, .17], RUBBER, 24), box(w(x, y, s), (.118, .22, .035), W, q), box(w(x, y, s), (.118, .035, .22), W, q)]
    o += [box(w(x, .215, 0), (.72, .06, .07), W) for x in (-.78, .78)] + [box(w(x, .40, 0), (.88, .05, .09), W) for x in (-.36, .36)]
    for s in (-.215, .215):
        P = [(1.70, .03), (1.55, .05), (1.40, .07), (.85, .075), (.80, .085), (.54, .12), (.18, .1365), (-.25, .1365), (-.64, .108), (-1.5, .10), (-1.57, .092)]; c = np.array([[s, .572 + dy + pitch * x, z + x] for x, _ in P]); c[:, 0] += -lean * .1; o.append(tube(c, [r for _, r in P], (.10, .115, .07), 20))
        for k in range(4): q = qaxis((0, 0, 1), math.pi / 2 * k); o.append(box(c[-1] + np.array([0, 0, .22]) + turn(q, np.array([0, .115, 0.])), (.012, .06, .44), (.09, .10, .06), q))
    return o
def carts(t, which=(0, 1)): v = value('cartRoll', t); return [q for k in which for q in cart(MOVES['cartRoll']['carts'][k]['z'] + v[5 * k], v[5 * k + 1], *v[5 * k + 2:5 * k + 5])]
def holdback(t): v = value('barDrop', t); p, q = v[:3], unit(v[3:]); return [lathe([(0, .02), (.08, .03), (.16, .0225), (.90, .0225), (.96, .030)], p, q, STEEL), lathe([(.96, .034), (1.03, .056), (1.31, .054), (1.33, .044)], p, q, RED), lathe([(1.33, .040), (1.40, .024), (1.52, .022)], p, q, STEEL)]
def launch_bar(t): a, s = value('barLower', t); b = MOVES['barLower']['bar']; h = np.array(b['hinge']); d = np.array([0, -math.sin(rad(a)), -math.cos(rad(a))]); e = h + d * b['length']; end = h + b['length'] * np.array([0, -math.sin(rad(45)), -math.cos(rad(45))]); return [bar(h, e, .03, WHITE), bar(h - [.16, 0, 0], h + [.16, 0, 0], .035, WHITE), bar(e - [.06, 0, 0], e + [.06, 0, 0], .028, STEEL), box((end[0], .055, end[2] + .16 - s), (.20, .11, .34), STEEL), box((end[0], .004, end[2] - .2), (.09, .008, 3.), DARK)]
def handset(L, clip, t, side):
    m = 1 if side == 'l' else -1; i = ID['hand_' + side]; D, p, _ = L.pose(clip, .5); h = D[ID['head']]; back = D[i] * [-1, -1, -1, 1]; D1, p1, _ = L.pose(clip, t)   # it goes with the hand that holds it at 0.5 s
    f = lambda a: p1[i] + turn(D1[i], turn(back, p[ID['head']] + turn(h, np.array(a) * [m, 1, 1] - REST[ID['head']]) - p[i])); return [bar(f((.165, 1.66, .02)), f((.15, 1.50, .085)), .016, DARK), ball(f((.150, 1.655, .022)), .032, DARK), ball(f((.135, 1.500, .092)), .030, DARK)]
def swept(L, clip, t, side, a, b, r, color): D, p, q = L.pose(clip, t); return []
THINGS.update(pushLow=lambda L, t: carts(t, (0,)), pushSide=lambda L, t: [(v + np.array([.715, 0, -1.6]), n, f, c) for v, n, f, c in carts(t, (0,))], pullHose=lambda L, t: line('hoseDrag', t, (.20, .19, .15)), barPull=lambda L, t: launch_bar(t), barShoulder=lambda L, t: tool_in_hand(L, 'barShoulder', t), shuttleReach=lambda L, t: tool_in_hand(L, 'shuttleReach', t), runLow=lambda L, t: tool_in_hand(L, 'runLow', t),
    handset=lambda L, t: handset(L, 'handset', t, 'l'), handsetR=lambda L, t: handset(L, 'handsetR', t, 'r'), handsetCord=lambda L, t: handset(L, 'handsetCord', t, 'l'),
    barFit=lambda L, t: [bar((-.05, .60, .20), (-.05, .60, 1.2), .028, RED)], gearHand=lambda L, t: [tube(np.array([.10, .28, .60]) + np.array([[-.09, 0, 0], [-.07, 0, 0], [.07, 0, 0], [.09, 0, 0]]), [.22, .275, .275, .22], RUBBER, 28), bar((.10, .28, .60), (.10, 1.3, .64), .05, WHITE)], leanBar=lambda L, t: [bar((-.22, 0, .36), (-.22, .93, .36), .024, RED)],
    squatReach=lambda L, t: [tube(np.array([-.05, .28, .85]) + np.array([[-.09, 0, 0], [-.07, 0, 0], [.07, 0, 0], [.09, 0, 0]]), [.22, .275, .275, .22], RUBBER, 28)], sitConsole=lambda L, t: [box((0, .74, .62), (1.3, .04, .5), DARK), box((0, .44, -.06), (.46, .06, .46), DARK), box((0, .22, -.06), (.08, .40, .08), DARK)], stepAcross=lambda L, t: [])
THINGS.update(pilotLook=THINGS['sitConsole'], pilotGlance=THINGS['sitConsole'])
ALONE.update(wireLift=(35, 7.5, (0, .2, 1.4), 1.6, 40), wireCurl=(60, 1.9, (-.25, .12, .06), .75, 34), wireWave=(12, 3.6, (0, .15, 0), .55, 36), wireDrag=(0, 2.7, (0, .06, 0), .45, 40), wireDrop=(8, 9.5, (3.6, .9, 0), .7, 34), barDrop=(35, 2.7, (.7, .2, 0), .55, 36), cartRoll=(75, 7., (0, .5, 0), 1.0, 36), hoseDrag=(50, 5., (0, .5, .5), .6, 34), barLower=(70, 2.6, (0, .45, .8), .3, 34))
PARTS = {**{n: (lambda t, n=n: line(n, t, (.20, .19, .15) if n == 'hoseDrag' else (.16, .15, .14))) for n in ('wireLift', 'wireCurl', 'wireWave', 'wireDrag', 'wireDrop', 'hoseDrag')}, 'barDrop': holdback, 'cartRoll': carts, 'barLower': launch_bar}
def shot_alone(name, t, size, mode=0, side=0):
    az, dist, aim, up, fov = ALONE[name]; aim = np.array(aim, float) + ([0, 0, 1.2 * t - .4] if name == 'cartRoll' else 0); return picture(PARTS[name](t), size, camera(az + side, dist * (1.25 if size[1] > size[0] else 1.), aim, up), aim, fov, mode, sun=(math.sin(rad(az + 48)), .95, math.cos(rad(az + 48))), origin=aim * [1, 0, 1])
if __name__ == '__main__':
    what, folder, names = sys.argv[1], sys.argv[2], sys.argv[3:]; L = Library(); os.makedirs(folder, exist_ok=True); partners = {q[0] for v in CAST.values() for q in v[1:]} - {'blastKneel'}
    for n in names or [n for n, c in L.info['clips'].items() if 'mirror' not in c and n not in partners] + list(PARTS):
        if what == 'films': film(L, n, os.path.join(folder, n + '.mp4'))
        elif n not in PARTS: sheet(L, n, os.path.join(folder, n + '.webp'))
        print(n, flush=True)
