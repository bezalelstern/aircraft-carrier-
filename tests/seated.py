"""Occupants must follow their seats through batching, motion and view changes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    page.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    result = page.evaluate("""() => {
      const q = flightQA, { model, fleet, tractors, api, jet } = q.app
      const check = (ok, what) => { if (!ok) throw Error(what) }
      const parked = () => model.getObjectByName('ParkedDrivers')
      const n = tractors.list.length, t = tractors.list[0]
      const count = () => {
        const frame = shot(null, 4)
        const near = fleet.group.getObjectByName('ParkedAircrew')
        const far = fleet.group.getObjectByName('DistantAircrew')
        check(near.count + far.count === frame.jets.aircraft, 'missing or duplicate aircraft crew')
        check(near.count <= near.instanceMatrix.count && far.count <= far.instanceMatrix.count, 'overflow')
        return frame.jets.aircraft
      }
      const normal = count()
      check(parked().count === n, 'one driver per tractor')
      const geometry = parked().geometry
      check(tractors.copies(2).group.children.filter(o => o.geometry === geometry).length === 1, 'hangar copy')
      tractors.select(t.id)
      const free = api.gear.loose.get(t.id), seat = free.getObjectByName('TractorDriver')
      check(parked().count === n-1 && seat.geometry === geometry, 'release')
      tractors.put(t, { x:t.x+1, z:t.z-1, heading:t.heading+.2, dy:-.5 })
      free.updateWorldMatrix(true,true)
      check(seat.matrixWorld.equals(free.matrixWorld) && free.position.y === t.home.y-.5, 'moving driver')
      for (const other of tractors.list.slice(1,-1)) tractors.select(other.id)
      check(parked().count === 1 && parked().geometry.attributes.color, 'last parked driver')
      tractors.reset(true)
      check(parked().count === n && api.gear.loose.size === 0, 'reset')
      q.start('launch')
      q.seek(5)
      q.choose('pilot')
      check(count() === normal-1, 'replaced aircraft')
      const part = name => jet.root.getObjectByName(name)
      check(!part('PilotHelmet').visible && part('PilotBody').visible && part('WeaponsOfficer').visible, 'cockpit view')
      q.choose('side')
      count()
      check(part('PilotHelmet').visible, 'helmet did not return')
      q.stop()
      document.querySelector('[data-deck=parked]').click()
      check(count() === 34, 'full layout')
      document.querySelector('[data-deck=none]').click()
      check(count() === 0, 'empty layout')
      q.startLive()
      count()
      check(q.live.on, 'living deck')
      let doubles = 0
      model.traverse(o => { if (o.name === 'WeaponsOfficer' && o !== part('WeaponsOfficer')) doubles++ })
      check(doubles > 0, 'missing rear crew in doubles')
      return { drivers:n, doubles, normal }
    }""")
    assert not errors, errors
    print('PASS', result, flush=True)
    browser.close()
