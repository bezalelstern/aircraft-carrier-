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
    f, item, length, loop, speed, about = CLIPS[name]; c = Clip(name, length, loop, speed, item=item, **about); r = f(c)
    if isinstance(r, Clip) and r is not c: return r
    return c.settle(MESH)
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
    """The same with the right arm, 40 degrees above level."""
    b = Clip('kneelSweep40', c.length); sweep(b, 1.80, .46); return mirror(b.settle(MESH), c.name)

# ---------------------------------------------------------------------------- writing
def pack(clips, stem='Crew-Opening'):
    """The two files, in the format of Crew-Motion."""
    rows, meta, at_ = [], {}, 0
    for n, (c, m) in clips.items():
        i = dict(start=at_, frames=c.frames, item=CLIPS[n][1], rank=c.about.get('rank', 'B'), length=c.length)
        if c.loop: i['loop'] = True
        else: i['once'] = True; i['zero'] = PAD
        if c.speed: i['speed'] = c.speed
        elif np.abs(c.route).max() > 1e-6: i['path'] = [[round(float(v), k) for v, k in zip(r, (4, 4, 2))] for r in c.route]
        for k in ('jersey', 'shots', 'pair', 'gap', 'grips', 'note'):
            if k in c.about: i[k] = c.about[k]
        i['slide'] = round(max([0] + list(m['slide_mm'].values())) / 1000, 4); meta[n] = i; at_ += c.frames; rows.append(c.rows())
    np.concatenate(rows).tofile(os.path.join(WEB, stem + '.bin')); json.dump({**{k: INFO[k] for k in ('fps', 'bones', 'above', 'rest', 'neck', 'grip')}, 'frames': at_, 'clips': meta}, open(os.path.join(WEB, stem + '.json'), 'w'), separators=(',', ':')); return at_

def one(n): c = build(n); m = measure(c, MESH); c.holds = c.after = []; c.about = {k: v for k, v in c.about.items() if not callable(v)}; return n, (c, m)
if __name__ == '__main__':
    from multiprocessing import Pool
    names = sys.argv[1:] or list(CLIPS)
    with Pool(4) as pool: done = dict(pool.imap(one, names))
    for n, (c, m) in done.items(): print(n, json.dumps(m))
    if not sys.argv[1:]: json.dump({n: m for n, (c, m) in done.items()}, open(os.path.join(HERE, '..', 'Review', 'opening', 'measured.json'), 'w'), indent=1); print(pack(done), 'frames')
