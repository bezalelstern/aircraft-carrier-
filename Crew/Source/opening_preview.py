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
class Library:
    def __init__(self, stem='Crew-Opening'):
        self.info = json.load(open(os.path.join(WEB, stem + '.json'))); self.rows = np.fromfile(os.path.join(WEB, stem + '.bin'), '<i2').reshape(self.info['frames'], NB + 1, 4).astype(float)
    def pose(self, name, t):
        """World turns, places and path of a clip at a second of the film."""
        c = self.info['clips'][name]; f = (t + c.get('zero', 0)) * FPS; n = c['frames']; f = f % n if c.get('loop') else min(max(f, 0), n - 1); i = int(f); u = f - i; j = (i + 1) % n if c.get('loop') else min(n - 1, i + 1); a, b = self.rows[c['start'] + i], self.rows[c['start'] + j]
        q = slerp(unit(a[:NB]), unit(b[:NB]), np.full(NB, u)); D = np.zeros((NB, 4)); p = np.zeros((NB, 3)); D[0, 3] = 1; pel = (a[NB, :3] * (1 - u) + b[NB, :3] * u) / 8192
        for k, o in enumerate(ABOVE):
            if o >= 0: D[k] = qmul(D[o], q[k]); p[k] = p[o] + turn(D[o], REST[k] - REST[o]) if k > 1 else pel
        r = np.zeros(3) if 'path' not in c and 'speed' not in c else np.array([0, c['speed'] * t, 0]) if 'speed' in c else np.array(c['path'][i]) * (1 - u) + np.array(c['path'][j]) * u
        return D, p, r
FONT = next((f for f in ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',) if os.path.exists(f)), None); font = lambda s: ImageFont.truetype(FONT, s) if FONT else ImageFont.load_default(s)

# How each clip is looked at: heading of the camera as in the film shot (0 = from the front, 90 = from the left hand), closeness, height of the aim.
VIEWS = {'kneelSweep': (160, 1.15, .82, (.22, 0, 0)), 'kneelSweepR': (200, 1.15, .82, (-.22, 0, 0))}
def camera(az, dist, aim, up=.2): a = rad(az); return np.asarray(aim) + np.array([math.sin(a) * dist, up, math.cos(a) * dist])
def scene(L, cast, t, clock=None):
    """All people and things of a clip at a second of the film. cast: [(clip, place, jersey)]."""
    parts, mid = [], []
    for name, place, jersey in cast:
        D, p, r = L.pose(name, t); a = rad(place[2]); q = np.array([place[0] + math.cos(a) * r[0] + math.sin(a) * r[1], place[1] - math.sin(a) * r[0] + math.cos(a) * r[1], place[2] + r[2]]); parts += person(D, p, q, jersey); mid.append([q[0], 0, q[1]])
    return parts, np.mean(mid, 0)
CAST, THINGS = {}, {}                                        # clips with more than one person, and what they hold: name -> fn(library, t) -> parts
def cast_of(L, name): return CAST.get(name, [(name, (0, 0, 0), L.info['clips'][name].get('jersey', 'yellow'))])
def shot(L, name, t, size, az, mode=0, fov=30):
    v = VIEWS.get(name, (25, 1., .9)); parts, mid = scene(L, cast_of(L, name), t); parts += THINGS[name](L, t) if name in THINGS else []; aim = mid + np.array([0, v[2], 0]) + (np.array(v[3]) if len(v) > 3 else 0); return picture(parts, size, camera(az, 3.9 / v[1], aim), aim, fov, mode, sun=(math.sin(rad(az + 48)), .95, math.cos(rad(az + 48))), origin=mid)
def label(im, text, sub=''):
    d = ImageDraw.Draw(im); w, h = im.size; d.text((w * .035, h * .022), text, font=font(int(w * .045)), fill=(255, 255, 255), stroke_width=2, stroke_fill=(20, 24, 28)); d.text((w * .035, h * .022 + w * .06), sub, font=font(int(w * .032)), fill=(255, 226, 150), stroke_width=2, stroke_fill=(20, 24, 28)); return im
def film(L, name, out, size=(720, 900), slow=.3):
    """Normal speed twice, slow once, both from the side of the film, then normal and slow from the side."""
    c = L.info['clips'][name]; loop = c.get('loop'); a, b = (0, max(c['length'], 1.4) if not loop else max(2.4, c['length'])) if loop else (-.25, c['length'] + .3); az = VIEWS.get(name, (25,))[0]; plan = []
    for view, rate, times in ((az, 1, 2 if b - a < 3 else 1), (az, slow, 1), ((az + 90) % 360, 1, 1), ((az + 90) % 360, slow, 1)):
        for _ in range(times): plan += [(view, rate, a + i * rate / FPS) for i in range(int((min(b, a + 1.6) if rate < 1 and loop else b) * FPS / rate - a * FPS / rate))]
    pipe = subprocess.Popen(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-s', f'{size[0]}x{size[1]}', '-r', str(FPS), '-i', '-', '-c:v', 'libx264', '-crf', '21', '-preset', 'veryfast', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', out], stdin=subprocess.PIPE); memo = {}
    for view, rate, t in plan:
        k = (view, round(t, 4))
        if k not in memo: memo[k] = shot(L, name, t, size, view)
        im = memo[k].copy(); pipe.stdin.write(label(im, name, 'x1' if rate == 1 else f'x{rate}').tobytes())
    pipe.stdin.close(); pipe.wait(); return len(plan)
def sheet(L, name, out, size=(300, 375), n=6):
    """Six pictures from the side of the film, six from its right angle, six as a black shape against the light."""
    c = L.info['clips'][name]; ts = np.linspace(0, c['length'] * (1 - 1 / n if c.get('loop') else 1), n); az = VIEWS.get(name, (25,))[0]; im = Image.new('RGB', (size[0] * n, size[1] * 3)); d = ImageDraw.Draw(im)
    for i, t in enumerate(ts):
        for j, view in enumerate((az, (az + 90) % 360)): im.paste(shot(L, name, t, size, view), (i * size[0], j * size[1])); d.text((i * size[0] + 6, j * size[1] + 5), f'{t:.2f} s', font=font(15), fill=(255, 255, 255), stroke_width=1, stroke_fill=(0, 0, 0))
        im.paste(shot(L, name, t, size, az, 1), (i * size[0], 2 * size[1]))
    im.save(out, quality=84); return im
if __name__ == '__main__':
    what, folder, names = sys.argv[1], sys.argv[2], sys.argv[3:]; L = Library(); os.makedirs(folder, exist_ok=True)
    for n in names or L.info['clips']: (sheet if what == 'sheets' else film)(L, n, os.path.join(folder, n + ('.jpg' if what == 'sheets' else '.mp4'))); print(n, flush=True)
