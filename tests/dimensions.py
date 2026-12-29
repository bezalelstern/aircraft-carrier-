"""Sizes of ship, aircraft and tractor in the built viewer against published ones (Ford/Data/Published.json),
and the outlines of the collision check against the shapes they stand for."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
MEASURE = """() => {
  const { app } = flightQA, { model, jet, flight, tractors } = app, M = model.matrixWorld.constructor, V = model.position.constructor, size = {}, slices = {}
  const aside = (o) => /Plume|Beam|Glow|Light_|Halo|Exhaust|contact|Shade|motion/i.test(o.name + o.parent.name) || o.material?.transparent
  const read = (node, frame, skip = aside) => {
    node.updateWorldMatrix(true, true); frame.updateWorldMatrix(true, false)
    const inv = frame.matrixWorld.clone().invert(), m = new M(), v = new V(), lo = new V(1e9, 1e9, 1e9), hi = new V(-1e9, -1e9, -1e9), wide = {}
    let far = 0
    node.traverse((o) => {
      const a = o.isMesh && !skip(o) && o.geometry.attributes.position
      if (!a) return
      m.multiplyMatrices(inv, o.matrixWorld)
      for (let i = 0; i < a.count; i++) {
        v.fromBufferAttribute(a, i).applyMatrix4(m); lo.min(v); hi.max(v); far = Math.max(far, Math.hypot(v.x, v.z))
        const k = Math.floor(v.x); wide[k] = Math.max(wide[k] || 0, Math.abs(v.z))
      }
    })
    return { x: hi.x - lo.x, y: hi.y - lo.y, z: hi.z - lo.z, lo, hi, far, wide }
  }
  const any = () => false, part = (n) => read(model.getObjectByName(n), model, any), ship = part('CVN78_Ford'), hull = part('Underwater')
  Object.assign(size, { 'ship.length': part('FlightDeck').hi.x, 'ship.deck': part('FlightDeck').z, 'ship.waterline': hull.z, 'ship.draft': -hull.lo.y, 'ship.angle': flight.recovery.a * 180 / Math.PI })
  jet.root.visible = true
  for (const fold of [0, 1]) {
    jet.pose({ wing_fold: fold, main_compress: .8, nose_compress: .8, gear: 0, hook: 0, flaps: 0, launch_bar: 0 })
    const b = read(jet.root, jet.root)
    if (fold) size['f18.folded'] = b.z
    else Object.assign(size, { 'f18.length': b.x, 'f18.span': b.z, 'f18.height': b.y })
    slices['F18F_' + (fold ? 'folded' : 'spread')] = b
  }
  for (const type of ['E2D', 'MH60R', 'MH60S']) {
    if (type !== 'E2D') flight.settings.helo.type = type
    flightQA.start(type === 'E2D' ? 'hawk' : 'helo')
    const g = flight.guest(), k = type.toLowerCase(), get = (n) => g.root.getObjectByName(type + '_' + n)
    for (const fold of [0, 1]) {
      g.pose(type === 'E2D' ? { wing_fold: fold, gear: 0, launch_bar: 0, flaps: 0, strut: .5 } : { rotor_fold: fold, cone: 0, stabilator: 0 }, { turns: 0, tail: 0, dome: 0, sweep: 0, lean: [0, 0] })
      const b = read(g.root, g.root)
      slices[type + (fold ? '_folded' : '_spread')] = b
      if (type === 'E2D') {
        if (fold) size['e2d.folded'] = 2 * Math.max(...[['R', 1], ['L', -1]].map(([s, w]) => { const q = read(get('WingOuter_' + s), g.root); return w > 0 ? q.hi.z : -q.lo.z }))
        else Object.assign(size, { 'e2d.length': b.x, 'e2d.span': b.z, 'e2d.height': b.y, 'e2d.dome': read(get('Dome'), get('Dome')).x })
      } else if (fold) size[k + '.folded'] = b.x
      else {
        const hub = g.root.worldToLocal(get('Hub').getWorldPosition(new V())), a = { far: 0 }
        for (let i = 1; i <= 4; i++) {
          const blade = get('Blade_' + i), q = read(blade, get('Hub'), any)
          a.far = Math.max(a.far, q.far)
        }
        Object.assign(size, { [k + '.rotor']: 2 * a.far, [k + '.length']: hub.x + a.far - b.lo.x, [k + '.height']: b.y })
      }
    }
    flightQA.stop()
  }
  tractors.select(tractors.list[0].id)
  const free = app.api.gear.loose.get(tractors.list[0].id), tug = read(free, free, (o) => aside(o) || /Chains/.test(o.name))
  size['tug.width'] = tug.z
  slices.tractor = tug
  tractors.reset(true)
  return { size, slices, back: tractors.list[0].back }
}"""
OUTLINES = """import { deck } from './tools/deck-bundle.mjs'
const { SHAPES, TUG } = await deck(); console.log(JSON.stringify({ SHAPES, TUG }))"""
import subprocess
shapes = json.loads(subprocess.run(['node', '--input-type=module', '-e', OUTLINES], cwd=root, check=True, capture_output=True, text=True).stdout)
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    page.goto((root / 'Ocean/dist/Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    # The published sizes are without weapons. The outlines have to cover the widest load.
    r = page.evaluate(MEASURE)
    page.evaluate("flightQA.app.weapons.crafts.forEach((c) => c.rows.forEach(([, o]) => o.removeFromParent()))")
    r['size'] = page.evaluate(MEASURE)['size']
    browser.close()
bad = []
for row in json.loads((root / 'Ford/Data/Published.json').read_text())['rows']:
    is_, off = r['size'][row['id']], r['size'][row['id']] - row['published']
    limit = max(row['tolerance'], row.get('known', 0) + 0.03)
    print(f"{row['name']:42} {row['published']:8.2f} {is_:8.2f} {off:+6.2f} {'known' if row.get('known') else ''}")
    if abs(off) > limit: bad.append(f"{row['name']}: {is_:.2f} m, published {row['published']} m")
# Nothing may stick out of its outline, and an outline may not be much wider than its shape.
parts = {k: v['high'] for k, v in shapes['SHAPES'].items()}
parts['tractor'] = [[r['back'], shapes['TUG']['front'], shapes['TUG']['half']]]
for kind, rows in parts.items():
    s = r['slices'][kind]
    a, b = min(p[0] for p in rows), max(p[1] for p in rows)
    if s['lo']['x'] < a - 0.02 or s['hi']['x'] > b + 0.02: bad.append(f"{kind}: {s['lo']['x']:.2f} to {s['hi']['x']:.2f} m, outline {a} to {b}")
    for k, w in s['wide'].items():
        x = max(a, int(k)) + 1e-6
        half = max([p[2] for p in rows if p[0] < int(k) + 1 - 1e-6 and p[1] > x] or [0])
        if w > half + 0.02: bad.append(f'{kind}: {w:.2f} m wide at {k} m, outline {half}')
print('Outlines checked:', ', '.join(parts))
if bad: sys.exit('\n'.join(bad))
print('PASS')
