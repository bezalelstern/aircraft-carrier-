"""Integrated first-person camera, controls and ship-relative motion.
Run after node Ocean/experience.mjs, with software WebGL or a browser on a GPU."""
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
url = (dist / 'Ford-Experience.html').as_uri() + '?qa&ratio=' + os.getenv('TEST_RATIO', '0.4')
errors = []

def setup(browser, **opts):
    page = browser.new_page(**opts)
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '90000')))
    page.on('pageerror', lambda e: errors.append(str(e)[:320]))
    page.goto(url)
    page.wait_for_function('!!window.flightQA?.app.walk')
    return page

def state(page):
    return page.evaluate('flightQA.app.walk.state()')

def step(page, seconds):
    page.evaluate('dt => flightQA.step(dt)', seconds)

def relative_eye(page):
    return page.evaluate('''() => {
      const {model, cam} = flightQA.app
      return model.worldToLocal(cam.position.clone()).toArray()
    }''')

def press(page, key, seconds):
    page.keyboard.down(key)
    step(page, seconds)
    page.keyboard.up(key)

def distance(a, b):
    return math.hypot(a['x'] - b['x'], a['z'] - b['z'])

def assert_spawn(page):
    # Independently measure the crew and aircraft clearance from the public
    # deck obstacle/crew APIs, and check where the actual camera is pointing.
    result = page.evaluate("""() => {
      const {walk, people, links, model, cam} = flightQA.app
      const s = walk.state()
      const planes = links.obstacles.around({part:'high',dy:0})
        .filter(o => o.spot != null || /^(aircraft |E2D |MH60S )/.test(o.label))
        .flatMap(o => o.boxes)
      const clearance = b => {
        const dx = s.x-b.x, dz = s.z-b.z
        const u = Math.abs(dx*b.c+dz*b.s)-b.a
        const v = Math.abs(dz*b.c-dx*b.s)-b.b
        return Math.hypot(Math.max(0,u),Math.max(0,v))+Math.min(0,Math.max(u,v))
      }
      const persons = people.places()
      const eye = model.worldToLocal(cam.position.clone())
      const front = model.worldToLocal(cam.getWorldDirection(cam.position.clone()).add(cam.position)).sub(eye).normalize()
      const sight = b => {
        const dx=b.x-s.x, dz=b.z-s.z, d=Math.hypot(dx,dz)
        return (front.x*dx+front.z*dz)/d
      }
      return {s, count:persons.length, aircraft:planes.length,
        person:Math.min(...persons.map(p=>Math.hypot(p.x-s.x,p.z-s.z))),
        plane:Math.min(...planes.map(clearance)), facing:Math.max(...planes.map(sight))}
    }""")
    assert result['s']['active'] and result['s']['support'], result
    assert result['count'] > 0 and result['aircraft'] > 0, result
    assert result['person'] >= 3 and result['plane'] >= 6, result
    assert result['facing'] > .98, result

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = setup(b, viewport={'width': 1280, 'height': 720})
    step(pg, 0.05)  # Populate the actual deck crew before checking spawn clearance.
    # Use a programmatic click to avoid depending on pointer lock in test runners.
    pg.evaluate("document.querySelector('#walkEnter').click()")
    s = state(pg)
    assert s['active'] and s['grounded'] and s['support'], s
    assert s['inland'], s  # the spray beside the hull is off here
    assert abs(s['eye'] - 1.7) < 1e-6
    assert abs(relative_eye(pg)[1] - (s['y'] + s['eye'])) < 1e-4
    assert pg.locator('#walkHud').is_visible()
    assert not pg.evaluate('flightQA.app.c.enabled')
    assert_spawn(pg)
    start = s
    press(pg, 'w', 0.5)
    s = state(pg)
    assert distance(start, s) > 0.2, (start, s)
    # Jump and crouch use keyboard controls in place of flight pause/scrubbing.
    press(pg, 'Space', 0.15)
    assert state(pg)['y'] > 20.2
    step(pg, 1.0)
    assert state(pg)['grounded']
    press(pg, 'Control', 0.35)
    assert state(pg)['eye'] > 1.65, 'Ctrl must no longer crouch'
    before_crouch = state(pg)
    pg.keyboard.down('c')
    pg.keyboard.down('w')
    step(pg, 0.35)
    pg.keyboard.up('w')
    pg.keyboard.up('c')
    crouched = state(pg)
    assert crouched['eye'] < 1.3 and distance(before_crouch, crouched) > .1, crouched
    step(pg, 0.6)
    assert state(pg)['eye'] > 1.65
    # Move the ship's parent as the ocean would: eye stays in model coordinates.
    pg.evaluate('''() => {
      const {model, walk} = flightQA.app
      model.parent.position.y += 0.6
      model.parent.rotation.z += 0.02
      walk.update(0)
    }''')
    s = state(pg)
    eye = relative_eye(pg)
    assert max(abs(a-b) for a,b in zip(eye, [s['x'], s['y'] + s['eye'] + s['bob'], s['z']])) < 1e-4
    # Drag-look fallback: pointer lock is not required in offline/sandboxed pages.
    yaw_before = state(pg)['yaw']
    pg.mouse.move(550, 300)
    pg.mouse.down()
    pg.mouse.move(610, 330, steps=4)
    pg.mouse.up()
    step(pg, 0.05)
    assert abs(math.sin(state(pg)['yaw'] - yaw_before)) > 0.1
    # A deterministic crew circle from the read-only places() interface. No
    # underlying body is moved; restore the real provider immediately afterwards.
    # Inject one person just ahead, within the otherwise clear spawn radius.
    pg.evaluate("document.querySelector('#walkReset').click()")
    assert_spawn(pg)
    pg.evaluate('''() => {
      const {walk, people} = flightQA.app, s = walk.state()
      window.realPlaces = people.places
      window.testPerson = people.places()[0].clone()
      window.testPerson.x = s.x+.95*Math.cos(s.yaw)
      window.testPerson.z = s.z+.95*Math.sin(s.yaw)
      people.places = () => [window.testPerson]
    }''')
    try:
        press(pg, 'w', 0.85)
        hit = state(pg)
        person = pg.evaluate('window.testPerson')
        assert hit['block'] == 'crew member' and .66 <= distance(hit, person) <= .72, (hit, person)
        # A crew member walks onto a stationary player. The player can back out.
        pg.evaluate('''() => {
          const s = flightQA.app.walk.state()
          window.testPerson.set(s.x, window.testPerson.y, s.z)
        }''')
        press(pg, 's', 0.85)
        assert distance(state(pg), pg.evaluate('window.testPerson')) > .67
        # Reset also avoids a person placed at the previous safe start.
        pg.evaluate('''() => {
          const {walk} = flightQA.app
          walk.reset()
          const s = walk.state()
          window.testPerson.set(s.x, window.testPerson.y, s.z)
          walk.reset()
        }''')
        assert distance(state(pg), pg.evaluate('window.testPerson')) >= 3
    finally:
        pg.evaluate("flightQA.app.people.places = window.realPlaces; delete window.realPlaces; delete window.testPerson")
    pg.evaluate("document.querySelector('#walkReset').click()")
    assert_spawn(pg)
    # The hints fade, but Exit and Reset remain usable.
    pg.wait_for_function("getComputedStyle(document.querySelector('#walkHelp')).opacity === '0'", timeout=8000)
    assert pg.locator('#walkExit').is_visible() and pg.locator('#walkReset').is_visible()
    # A camera choice leaves walking mode.
    pg.evaluate("flightQA.choose('director')")
    assert not state(pg)['active'] and not pg.locator('#walkHud').is_visible()
    pg.evaluate("document.querySelector('#walkEnter').click()")
    pg.keyboard.press('Escape')
    assert not state(pg)['active'] and not state(pg)['inland']
    # Live deck and walking can coexist; director must not overwrite the walking eye.
    pg.evaluate('flightQA.startLive()')
    pg.wait_for_function('flightQA.live.ready')
    step(pg, 0.05)
    pg.evaluate("document.querySelector('#walkEnter').click()")
    assert state(pg)['active']
    assert not pg.evaluate('flightQA.app.live.skipQuiet')
    step(pg, 0.1)
    s = state(pg)
    assert abs(relative_eye(pg)[1] - (s['y'] + s['eye'] + s['bob'])) < 1e-4
    # The recorded day's quiet hour ordinarily jumps past 3500 (see livedeck.py).
    # Advance the same 50 simulated seconds while walking without a fast-forward.
    clock = pg.evaluate('''() => {
      const {live, cam} = flightQA.app
      live.go(live.zero + 560)
      for (let i = 0; i < 200; i++) live.step(.25, cam)
      return live.clock
    }''')
    assert abs(clock - 610) < .01, clock
    pg.keyboard.press('Escape')
    assert pg.evaluate('flightQA.app.live.skipQuiet')
    pg.close()

    mobile = setup(b, viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True,
                   device_scale_factor=1)
    mobile.evaluate("document.querySelector('#walkEnter').click()")
    assert mobile.locator('#walkStick').is_visible()
    start = state(mobile)
    r = mobile.locator('#walkStick').bounding_box()
    x, y = r['x'] + r['width']/2, r['y'] + r['height']/2
    mobile.mouse.move(x, y)
    mobile.mouse.down()
    mobile.mouse.move(x, y-32)
    step(mobile, 0.5)
    mobile.mouse.up()
    assert distance(start, state(mobile)) > 0.15
    mobile.locator('#walkExit').click()
    assert not state(mobile)['active']
    b.close()
assert not errors, errors
print('Walk: C crouch, crew blocking/escape, safe scenic spawn/reset, HUD fade, ship-relative eye, living deck and mobile joystick passed.')
