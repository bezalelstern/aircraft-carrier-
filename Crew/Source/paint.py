"""Stage 6: paint the textures from the baked positions. No photographs are used.
Run: python3 paint.py OUT_DIR
Color.webp  neutral colour, multiplied by the colour of the person   Tint.webp  R jersey, G coat and liner, B helmet, A skin
Normal.webp  tangent space, +Y up   Surface.webp  R shade in the folds, G roughness, B reflective tape"""
import sys, numpy as np
from PIL import Image
from scipy import ndimage
D = sys.argv[1]; b = np.load(D + '/bake.npz'); n, ao, P, N, I = b['n'], b['ao'], b['pos'], b['nrm'], b['id']; S = I.shape[0]
NAMES = ['face', 'jersey', 'trousers', 'vest', 'boots', 'sole', 'gloves', 'helmet', 'liner', 'cup', 'black', 'strap', 'lens', 'gaiter', 'radio', 'chain', 'canvas']
part = lambda k: I == 1 + NAMES.index(k)
x, y, z = P[..., 0], P[..., 1], P[..., 2]; ax = np.abs(x); nx, ny, nz = N[..., 0], N[..., 1], N[..., 2]
ss = lambda a, b, v: (lambda t: t * t * (3 - 2 * t))(np.clip((v - a) / (b - a), 0, 1))
def noise(size, seed=0, octaves=3):
    out = 0; amp = 1; tot = 0
    for o in range(octaves):
        r = np.random.default_rng(seed + o).random((64, 64, 64)).astype(np.float32); q = np.stack([x, y, z]) / size * 2 ** o + 100
        out = out + amp * ndimage.map_coordinates(r, q.reshape(3, -1), order=1, mode='grid-wrap').reshape(S, S); tot += amp; amp *= .55
    return out / tot
box = lambda u, v, a, b, c, d, e=.0012: ss(a - e, a + e, u) * ss(b + e, b - e, u) * ss(c - e, c + e, v) * ss(d + e, d - e, v)
C = np.zeros((S, S, 3), np.float32); T = np.zeros((S, S, 4), np.float32); R = np.full((S, S), .85, np.float32); K = np.zeros((S, S), np.float32)
def fill(m, col, rough, ch=None):
    C[m] = col; R[m] = rough
    if ch is not None: T[m, ch] = 1
def mix(mask, col, rough=None, keep=0.):                      # paint over, removes the personal colour
    global C, T, R; w = mask[..., None]; C = C * (1 - w) + np.float32(col) * w; T *= 1 - w * (1 - keep)
    if rough is not None: R = R * (1 - mask) + rough * mask
big, mid, fine = noise(.16, 1), noise(.045, 9), noise(.004, 20, 2)
grime = ss(.50, .72, big * .6 + mid * .4)
front, back = ss(.05, .35, -ny), ss(.05, .35, ny)
fill(part('jersey'), .92, .92, 0); C[part('jersey')] *= (.90 + .16 * fine[part('jersey')])[:, None]
cuff = part('jersey') & (ax > .44); C[cuff] *= .82
m = part('vest'); fill(m, .80, .86, 1); C[m] *= (.80 + .34 * fine[m] - .10)[:, None]; smear = ss(.46, .66, noise(.07, 71)) * ss(.42, .62, noise(.018, 83)); C[m] *= (1 - .46 * grime[m] - .34 * smear[m] - .26 * ss(1.03, .93, z[m]))[:, None]
m = part('liner'); fill(m, .62, .93, 1); C[m] *= (.85 + .25 * fine[m])[:, None]
m = part('helmet'); fill(m, .93, .42, 2); C[m] *= (1 - .16 * grime[m] - .10 * (fine[m] > .72))[:, None]; R[m] += .25 * grime[m]
m = part('trousers'); fill(m, (.030, .031, .034), .9); C[m] *= (.70 + .5 * fine[m] + .55 * grime[m])[:, None]
knee = part('trousers') * np.exp(-((z - .50) / .07) ** 2) * front; mix(knee * .45 * mid, (.12, .115, .105)); seat = part('trousers') * ss(.35, .75, noise(.022, 33)); mix(seat * .16, (.13, .13, .13))
seam = part('trousers') * np.exp(-((y + .012) / .0018) ** 2) * (np.abs(nx) > .6); C *= (1 - .45 * seam)[..., None]
m = part('boots'); fill(m, .030, .48); C[m] += (.05 * grime[m] * mid[m])[:, None]; R[m] += .3 * grime[m]
m = part('sole'); fill(m, .035, .95)
m = part('gloves'); fill(m, (.40, .29, .185), .8); C[m] *= (.62 + .55 * mid[m] + .2 * fine[m] - .35 * grime[m])[:, None]
palm = part('gloves') * ss(.5, .7, big); mix(palm * .35, (.10, .085, .07))
m = part('cup'); fill(m, (.60, .51, .355), .5); C[m] *= (1 - .3 * grime[m])[:, None]
m = part('gaiter'); fill(m, .030, .95); C[m] *= (.7 + .6 * fine[m])[:, None]
fill(part('radio'), .020, .55); m = part('radio'); C[m] += (.05 * grime[m] * mid[m])[:, None]
m = part('chain'); fill(m, (.36, .35, .32), .40); ao[m] = ao[m] * .55 + .45; C[m] *= (.62 + .45 * mid[m] - .25 * grime[m])[:, None]; R[m] += .3 * grime[m]
m = part('canvas'); fill(m, (.105, .092, .058), .92); C[m] *= (.7 + .5 * fine[m] - .3 * grime[m])[:, None]
# Laces: crossing cords over the tongue of the boot
b = part('boots') * (ny < -.15); u_, w_ = np.abs(ax - .193), (z - .055) / .021; k = np.minimum(np.abs((w_ + u_ / .021 * .5) % 1 - .5), np.abs((w_ - u_ / .021 * .5) % 1 - .5)); lace = b * ss(.024, .021, u_) * ss(.052, .056, z) * ss(.20, .195, z)
C *= (1 - .55 * lace * ss(.02, .30, k))[..., None]; mix(lace * ss(.17, .11, k), (.044, .041, .037), .9); mix(b * ss(.0045, .003, np.hypot(np.abs(u_ - .0235), ((w_ * 2) % 1 - .5) * .0105)) * ss(.052, .056, z), (.10, .09, .07), .4)
fill(part('black'), .022, .62); fill(part('strap'), .035, .85); fill(part('lens'), (.010, .011, .014), .07)
# Skin: the tint channel carries the tone, details stay as shading
m = part('face'); fill(m, 1., .52, 3); blotch = .93 + .12 * mid[m] + .03 * fine[m]; C[m] = np.stack([blotch, blotch * .985, blotch * .97], -1)
f = part('face').astype(np.float32); lips = f * np.exp(-(x / .021) ** 4 - ((z - 1.514) / .0085) ** 4) * (y < -.140); C *= 1 - lips[..., None] * np.float32([.18, .42, .40])
flush = f * np.exp(-((ax - .042) / .02) ** 2 - ((z - 1.545) / .02) ** 2) + f * np.exp(-(x / .012) ** 2 - ((z - 1.555) / .015) ** 2) * (y < -.15); C *= 1 - flush[..., None] * np.float32([.0, .12, .12])
beard = f * ss(1.535, 1.515, z) * ss(1.455, 1.475, z) * (y < -.07) * (1 - lips); C *= 1 - beard[..., None] * np.float32([.20, .17, .13]) * (.6 + .6 * fine[..., None])
# Coat: zip, reflective tape, webbing at the sides, tag
v = part('vest').astype(np.float32); vf, vb = v * front, v * back
side = v * ss(.135, .138, ax) * ss(.047, .044, np.abs(y + .035)) * ss(1.262, 1.258, z); mix(side, .045, .92, 1)
mix(v * ss(.934, .931, z), .04, .9, 1)
zipper = vf * ss(.0035, .0022, ax); mix(zipper, .06, .5, 1)
tape = np.zeros((S, S), np.float32)
for s in (1, -1): tape = np.maximum(tape, vf * box(s * x - .10 - (z - 1.30) * .25, z, -.021, .021, 1.262, 1.350))
tape = np.maximum(tape, vb * box(ax, z, -1, .105, 1.292, 1.342))
mix(vf * box(x, z, -.095, -.045, 1.358, 1.382), .03, .95, 1); mix(vf * box(x, z, .055, .125, 1.128, 1.158), .03, .95, 1)
mix(vb * box(ax, z, -1, .060, 1.352, 1.366), .03, .95, 1)
# Helmet: tape front and back, black hook-and-loop beside it, rivets along the edge
h = part('helmet').astype(np.float32); th = np.degrees(np.arctan2(x, -(y + .054)))
tape = np.maximum(tape, h * ss(-33, -32, th) * ss(-3, -4, th) * ss(1.643, 1.645, z) * ss(1.684, 1.682, z))
mix(h * ss(3, 4, th) * ss(30, 29, th) * ss(1.643, 1.645, z) * ss(1.684, 1.682, z), .03, .97, 1)
tb = np.abs(np.abs(th) - 180); tape = np.maximum(tape, h * ss(26, 25, tb) * ss(1.640, 1.642, z) * ss(1.686, 1.684, z))
for a in (-78, -44, 44, 78, 118, -118):
    d = np.hypot((th - a) * .0019, z - 1.652); rv = h * ss(.0046, .0038, d); mix(rv, (.20, .11, .06), .4); C *= (1 - .5 * h * np.exp(-((d - .0052) / .0008) ** 2))[..., None]
worn = .74 + .18 * mid - .34 * grime; mix(tape, .0, .42); C += (tape * worn)[..., None] * np.float32([.80, .81, .80]); K = tape

def bleed(a, m, px=12):                                       # carry the edge outwards so that small sizes show no seams
    i = ndimage.distance_transform_edt(~m, return_distances=False, return_indices=True); return a[tuple(i)]
m = I > 0; C, T, R, K, ao, n = (bleed(a, m) for a in (C, T, R, K, ao, n))
C = np.clip(C, 0, 1); srgb = np.where(C < .0031308, C * 12.92, 1.055 * np.maximum(C, 1e-9) ** (1 / 2.4) - .055)
shade = np.clip(ndimage.gaussian_filter(ao, .8), 0, 1) ** .8
u8 = lambda a: np.uint8(np.clip(a, 0, 1) * 255 + .5); half = lambda im: im.resize((S // 2, S // 2), Image.LANCZOS)
Image.fromarray(u8(srgb)).save(D + '/Color.webp', quality=88, method=6)
Image.fromarray(u8(n)).save(D + '/Normal.webp', quality=90, method=6)
half(Image.fromarray(u8(np.stack([shade, R, K], -1)))).save(D + '/Surface.webp', quality=86, method=6)
t = u8(T)                                                      # alpha would be premultiplied by browsers, so skin goes last as its own rule
rgb = t[..., :3].copy(); rgb[t[..., 3] > 127] = (255, 255, 255)
Image.fromarray(rgb).save(D + '/Tint.webp', quality=92, method=6)
