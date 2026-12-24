"""Exterior lights of the ship -> Ford/Data/Lights.json

  python Source/D/ship_lights.py Models/Ford-E04.blend      (bpy 4.3)

Lamp heads that exist in the model give their own position. All other lights are
placed from the rows below. Coordinates are those of the web files: X forward
from the stern, Y up, Z starboard, metres. Evidence and sources: Docs/Ford-Lights.md
"""
import bpy, sys, json, math
from mathutils import Vector
ship = next(a for a in sys.argv[1:] if a.endswith('.blend'))
bpy.ops.wm.open_mainfile(filepath=ship)
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
R = lambda v: [round(x, 2) for x in v]

def meshes(prefix, material=None):
    """Centre of every object with this name, in web coordinates."""
    out = []
    for o in bpy.data.objects:
        if o.type != 'MESH' or not o.name.startswith(prefix) or o.hide_render: continue
        e = o.evaluated_get(dg); m = e.to_mesh(); w = [e.matrix_world @ v.co for v in m.vertices]
        c = [(min(p[k] for p in w) + max(p[k] for p in w)) / 2 for k in range(3)]
        out.append(R((c[0], c[2], -c[1])))
    return sorted(out, key=lambda p: (p[2], p[0]))

# ---- the angled landing area: s along the landing line, off to port
O, A, DECK = (60.83, -1.83), math.radians(9.09), 20.14
at = lambda s, off=0, y=DECK: R((O[0] + s * math.cos(A) - off * math.sin(A), y, O[1] - s * math.sin(A) - off * math.cos(A)))
STEP, EDGE, RAMP = 13.72, 12.0, -54.0       # 45 ft, painted edge, first light after the round-down
AFT = R((-math.cos(A), .06, math.sin(A)))

# ---- foul line: the starboard dashed line, from measured paint
def foul():
    o = next(o for o in bpy.data.objects if o.name.startswith('Deck paint | foul lines'))
    e = o.evaluated_get(dg); m = e.to_mesh(); par = {}
    def f(a):
        while par.setdefault(a, a) != a: a = par[a]
        return a
    for p in m.polygons:
        for v in p.vertices[1:]: par[f(v)] = f(p.vertices[0])
    g = {}
    for i in par: g.setdefault(f(i), []).append(e.matrix_world @ m.vertices[i].co)
    c = [sum(v, Vector()) / len(v) for v in g.values()]
    line = sorted((p.x, -p.y) for p in c if (-p.y - O[1]) * math.cos(A) + (p.x - O[0]) * math.sin(A) > 10)
    out, due = [], 0
    for (x, z), (u, v) in zip(line, line[1:]):
        d = math.hypot(u - x, v - z)
        while due <= d: out.append(R((x + (u - x) * due / d, DECK, z + (v - z) * due / d))); due += STEP
        due -= d
    return [p for p in out if 40 < p[0] < 226]

def edge(step=12.):
    rows = [list(map(float, l.split(',')[1:3])) for l in open('Ford/Data/Deck.csv').read().strip().split('\n')[1:]]
    area = sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(rows, rows[1:] + rows[:1]))
    out = []
    for (x, z), (u, v) in zip(rows, rows[1:] + rows[:1]):
        L = math.hypot(u - x, v - z); n = max(1, round(L / step)); k = .5 / L * (1 if area > 0 else -1)
        out += [R((x + (u - x) * i / n - (v - z) * k, DECK + .16, z + (v - z) * i / n + (u - x) * k)) for i in range(n)]
    return out

crown = meshes('Crown flood | lamp glass'); yard = meshes('Yard | lamp glass')
bank = meshes('Bridge | lamp bank'); front = meshes('Crown front | lamp glass'); fly = meshes('Flight control front | lamp glass')
half = math.cos(math.radians(112.5))
G = lambda id, color, lights, evidence, **k: dict(id=id, color=color, evidence=evidence, lights=lights, **k)
groups = [
    # deck
    G('deck_edge', 'blue', edge(), 'photo', size=.6, note='Color from photo and video. Spacing is an estimate'),
    G('landing_center', 'white', [at(RAMP + i * STEP) for i in range(17)], 'document', size=.9, facing=AFT, arc=.05, note='17 lights, 45 ft apart, flash in sequence toward the bow'),
    G('landing_edge', 'white', [at(RAMP + i * STEP, s * EDGE) for s in (1, -1) for i in range(17)], 'photo', size=.8, facing=AFT, arc=.05, note='On the painted edge, 12 m from the center line. Spacing is an estimate'),
    G('landing_ramp', 'white', [at(RAMP - 2.2, o) for o in (-9, -6, -3, 3, 6, 9)], 'document', size=.5, facing=AFT, arc=.05, note='Row across the landing area. Number is an estimate'),
    G('drop_line', 'red', [at(-58.6, 0, y) for y in (17.4, 15.4, 13.4, 11.4, 9.4, 7.4)], 'document', size=.7, facing=AFT, arc=.1, note='Number and spacing are estimates'),
    G('deck_status', 'red', foul(), 'video', size=.75, note='On the starboard foul line, 13.7 m apart'),
    G('lens_datum', 'green', [], 'photo', size=.4, facing=[-1, .06, 0], arc=.25),
    G('lens_ball', 'amber', [], 'photo', size=.6, facing=[-1, .06, 0], arc=.25),
    G('lens_waveoff', 'red', [], 'document', size=.6, facing=[-1, .06, 0], arc=.25, note='Only during a wave-off'),
    # island
    G('flood_amber', 'sodium', crown + bank, 'video', size=2.6, facing='own', arc=-.05),
    G('flood_blue', 'cyan', front + fly + yard, 'video', size=1.5, facing=[1, -.25, 0], arc=-.05),
    G('wall_lamps', 'sodium', [[85.65, 25.7, 27.4], [86.4, 27.35, 34.0], [86.4, 26.9, 20.6], [85.7, 26.9, 20.0], [82.6, 27.2, 22.6]], 'video', size=1.1),
    G('island_status', 'red', [[87.7, 32.9, 20.3], [87.7, 32.9, 21.6], [87.7, 32.9, 23.0]], 'video', size=.7, facing=[1, 0, -.2], arc=0),
    # navigation. The forward masthead light and the side lights follow 32 CFR 706.2, Tables Two and Three
    G('masthead', 'white', [[80.9, 49.2, 31.57]], 'rule', size=1.1, facing=[1, 0, 0], arc=round(half, 3), note='31.57 m to starboard of the keel. Height is from a photo'),
    G('side_port', 'red', [[165, 19.87, -37.2]], 'rule', size=1.0, between=[-1, 115.6], note='0.13 m below the flight deck, arc 115.6 degrees. Position along the ship is an estimate'),
    G('side_starboard', 'green', [[165, 19.87, 36.6]], 'rule', size=1.0, between=[1, 115.6], note='As port'),
    G('stern', 'white', [[.2, 16.6, 0]], 'rule', size=.9, facing=[-1, 0, 0], arc=round(math.cos(math.radians(67.5)), 3), note='Arc of 135 degrees. Position is an estimate'),
    G('mast_red', 'red', [[77.4, 53.2, 27.6]], 'photo', size=.8),
]
for o in bpy.data.objects:
    for name, id in (('Landing aid | datum', 'lens_datum'), ('Landing aid | ball', 'lens_ball'), ('Landing aid | waveoff', 'lens_waveoff')):
        if o.type == 'MESH' and o.name.startswith(name):
            e = o.evaluated_get(dg); m = e.to_mesh(); par = {}
            def f(a):
                while par.setdefault(a, a) != a: a = par[a]
                return a
            for p in m.polygons:
                for v in p.vertices[1:]: par[f(v)] = f(p.vertices[0])
            g = {}
            for i in par: g.setdefault(f(i), []).append(e.matrix_world @ m.vertices[i].co)
            next(x for x in groups if x['id'] == id)['lights'] += [R((c.x, c.z, -c.y)) for c in (sum(v, Vector()) / len(v) for v in g.values())]
mean = lambda ps: R([sum(p[k] for p in ps) / len(ps) for k in range(3)])
low = [p for p in crown if p[2] < 30]; high = [p for p in crown if p[2] > 30]
# Light that falls on the ship: position, aim, color, strength, cone (cosines) and reach
floods = [
    dict(id='amber_forward', at=mean(crown), aim=[170, 20, 8], color='sodium', power=4.2, cone=[.05, .72], reach=330, shadow=0),
    dict(id='amber_port', at=mean(bank), aim=[88, 20, -34], color='sodium', power=4.2, cone=[-.05, .62], reach=190, shadow=1),
    dict(id='blue_forward', at=mean(front + fly + yard), aim=[185, 20, 5], color='cyan', power=.9, cone=[.0, .75], reach=330, shadow=0),
    dict(id='wall_front', at=[86.3, 26.6, 27.4], aim=[84.6, 20, 27.4], color='sodium', power=4, cone=[-.6, .4], reach=16),
    dict(id='wall_port', at=[82.2, 27.0, 22.1], aim=[80.4, 22, 24.6], color='sodium', power=4, cone=[-.6, .4], reach=16),
    dict(id='wall_corner', at=[87.0, 27.0, 20.4], aim=[87, 20, 21], color='sodium', power=3.5, cone=[-.6, .4], reach=14),
    dict(id='mast_red', at=[77.2, 54.2, 26.6], aim=[77.2, 60, 28], color='red', power=1.6, cone=[-.2, .5], reach=9),
]
data = dict(source=ship.split('/')[-1], landing=dict(origin=O, degrees=9.09, edge=EDGE, step=STEP), groups=groups, floods=floods)
text = json.dumps(data, separators=(',', ':')).replace('{"id"', '\n{"id"')
open('Ford/Data/Lights.json', 'w').write(text + '\n')
for g in groups: print(g['id'], len(g['lights']), g['lights'][:2], g['lights'][-1:])
for x in floods: print(x['id'], x['at'])
