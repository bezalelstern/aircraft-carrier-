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

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=[
        '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = setup(b, viewport={'width': 1280, 'height': 720})
    # Use a programmatic click to avoid depending on pointer lock in test runners.
    pg.evaluate("document.querySelector('#walkEnter').click()")
    s = state(pg)
    assert s['active'] and s['grounded'] and s['support'], s
    assert abs(s['eye'] - 1.7) < 1e-6
    assert abs(relative_eye(pg)[1] - (s['y'] + s['eye'])) < 1e-4
    assert pg.locator('#walkHud').is_visible()
    assert not pg.evaluate('flightQA.app.c.enabled')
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
    assert state(pg)['eye'] < 1.3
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
    pg.mouse.move(550, 300)
    pg.mouse.down()
    pg.mouse.move(610, 330, steps=4)
    pg.mouse.up()
    step(pg, 0.05)
    assert abs(state(pg)['yaw']) > 0.1
    # Reset is safe and a camera choice leaves walking mode.
    pg.evaluate("document.querySelector('#walkReset').click()")
    assert state(pg)['support']
    pg.evaluate("flightQA.choose('director')")
    assert not state(pg)['active'] and not pg.locator('#walkHud').is_visible()
    pg.evaluate("document.querySelector('#walkEnter').click()")
    pg.keyboard.press('Escape')
    assert not state(pg)['active']
    # Live deck and walking can coexist; director must not overwrite the walking eye.
    pg.evaluate('flightQA.startLive()')
    pg.wait_for_function('flightQA.live.ready')
    step(pg, 0.05)
    pg.evaluate("document.querySelector('#walkEnter').click()")
    assert state(pg)['active']
    step(pg, 0.1)
    s = state(pg)
    assert abs(relative_eye(pg)[1] - (s['y'] + s['eye'] + s['bob'])) < 1e-4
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
print('Walk: ship-relative eye, controls, restore, living deck and mobile joystick passed.')
