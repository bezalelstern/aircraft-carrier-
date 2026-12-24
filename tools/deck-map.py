"""Measure the flight deck on the built viewer and write apps/deck/Map.json.
node Ocean/experience.mjs && python3 tools/deck-map.py            write the file
python3 tools/deck-map.py --check                                 fail if it is not up to date
The map holds everything that decides where something may stand or drive: the deck
surface, the island, blast deflectors, lifts, catapults, wires, parked aircraft and
tractors. CHROMIUM names a browser, as for the tests."""
import json, os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
file = root / 'apps/deck/Map.json'
READ = """() => {
  flightQA.story(); flightQA.tell.stop()
  const { app } = flightQA, { machinery, flight, tractors, lifts, links, fixed, onDeck, jet } = app
  const ground = { cell: .5, x0: -20, z0: -60, nx: 760, nz: 240, runs: [] }
  let solid = false, n = 0
  for (let j = 0; j < ground.nz; j++) for (let i = 0; i < ground.nx; i++) {
    const s = onDeck(ground.x0 + (i + .5) * ground.cell, ground.z0 + (j + .5) * ground.cell)
    if (s !== solid) { ground.runs.push(n); n = 0; solid = s }
    n++
  }
  ground.runs.push(n)
  const parts = Object.values(machinery.parts).map(({ node, rest, dir, net, value, run, pull, ...row }) => ({ ...row, node: node.name, rest: rest.toArray() }))
  const p2 = ({ p, ...more }) => ({ ...more, p: { x: p.x, z: p.z } })
  return {
    ground, parts, fixed, gear: flight.gear,
    axle: { x: jet.axle.x, y: jet.axle.y },
    catapults: Object.fromEntries(Object.entries(flight.catapults).map(([n, c]) => [n, p2(c)])),
    recovery: p2(flight.recovery),
    lifts: lifts.map(({ part, box }) => ({ id: part.id, min: [box.min.x, box.min.z], max: [box.max.x, box.max.z] })),
    tractors: tractors.list.map((t) => ({ id: t.id, x: t.home.x, y: t.home.y, z: t.home.z, heading: t.heading0 })),
    aircraft: links.obstacles.parked().map(({ kind, label, spot, x, z, heading }) => ({ kind, label, spot, x, z, heading })),
  }
}"""

def lines(value, depth=0):
    """One entry on each line, so that a change is easy to read."""
    if isinstance(value, dict) and depth < 2 and any(isinstance(v, (dict, list)) for v in value.values()):
        return '{\n' + ',\n'.join(f'{json.dumps(k)}: {lines(v, depth + 1)}' for k, v in value.items()) + '\n}'
    if isinstance(value, list) and value and isinstance(value[0], dict):
        return '[\n' + ',\n'.join(json.dumps(v, ensure_ascii=False) for v in value) + '\n]'
    return json.dumps(value, ensure_ascii=False)

def read(page):
    data = page.evaluate(READ)
    versions = json.loads((root / 'config/versions.json').read_text())
    return {'about': 'Measured by tools/deck-map.py. Do not edit.', 'versions': {k: versions[k] for k in ('ship', 'equipment', 'layout')}, **data}

if __name__ == '__main__':
    with sync_playwright() as play:
        browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
            args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
        page = browser.new_page(viewport={'width': 640, 'height': 360})
        page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
        page.goto((root / 'Ocean/dist/Ford-Experience.html').as_uri() + '?qa')
        page.wait_for_function('!!window.flightQA')
        now = lines(read(page)) + '\n'
        browser.close()
    if '--check' in sys.argv:
        if json.loads(now) != json.loads(file.read_text()):
            sys.exit('apps/deck/Map.json is not up to date. Run tools/deck-map.py')
        print('Map.json is up to date')
    else:
        file.write_text(now)
        print('Wrote', file.relative_to(root), len(now), 'bytes')
