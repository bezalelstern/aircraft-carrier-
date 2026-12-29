"""The viewer goes on after an error in one picture, keeps the own view when the window changes, and says so when the graphics memory is gone."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

page = Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    g = b.new_page(viewport=dict(width=480, height=270))
    g.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    said = []
    g.on('console', lambda m: said.append(m.text) if m.type == 'error' else None)
    # Counts the pictures and lets one of them fail.
    g.add_init_script("""(() => { const real = self.requestAnimationFrame.bind(self); self.pictures = 0
      self.requestAnimationFrame = (f) => real((t) => { self.pictures++; f(t) })
      const clear = WebGL2RenderingContext.prototype.clear
      WebGL2RenderingContext.prototype.clear = function (m) { if (self.breakOnce) { self.breakOnce = false; throw Error('broken on purpose') } return clear.call(this, m) } })()""")
    g.goto(page.as_uri() + '?live=0&scene=light&models=light&time=day')
    g.wait_for_function("!document.querySelector('#load')")
    g.evaluate('self.loadingScreen && (self.loadingScreen.skipped = true)')
    g.wait_for_function("!document.querySelector('#arrival')")
    more = lambda n: g.wait_for_function('(n) => pictures > n', arg=g.evaluate('pictures') + n)
    more(3)
    g.evaluate('breakOnce = true')
    more(5)
    assert g.evaluate('breakOnce') is False and sum('broken on purpose' in s for s in said) == 1, said
    assert not g.evaluate("!!document.getElementById('notice')")

    # Ctrl+F is the search of the browser. F alone hides the panels.
    hidden = "document.querySelector('#toggle').hidden"
    was = g.evaluate(hidden)
    g.keyboard.press('Control+f')
    assert g.evaluate(hidden) == was, 'Ctrl+F hid the panels'
    g.keyboard.press('f')
    assert g.evaluate(hidden) != was
    g.keyboard.press('f')

    g.evaluate("document.querySelector('canvas').dispatchEvent(new Event('webglcontextlost', { cancelable: true }))")
    assert 'Reload' in g.inner_text('#notice')
    g.close()

    # A view that somebody chose by hand stays when a phone is turned. A preset is set up again.
    g = b.new_page(viewport=dict(width=390, height=700))
    g.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    g.goto(page.as_uri() + '?qa')
    g.wait_for_function('!!window.flightQA')
    pose = "(() => { const { cam, c } = flightQA.app; return [...cam.position.toArray(), ...c.target.toArray(), cam.fov] })()"
    turn = lambda w, h: (g.set_viewport_size(dict(width=w, height=h)), g.wait_for_function('(w) => flightQA.app.cam.aspect > 1 === w', arg=w > h))
    g.evaluate("flightQA.app.cameraView('Golden')")
    first = g.evaluate(pose)
    turn(700, 390)
    assert g.evaluate(pose)[:3] != first[:3], 'the preset did not follow the shape'
    g.evaluate("(() => { const { cam, c } = flightQA.app; c.dispatchEvent({ type: 'start' }); cam.position.set(120, 60, 90); c.target.set(20, 20, 0) })()")
    own = g.evaluate(pose)
    turn(390, 700)
    after = g.evaluate(pose)
    assert after[:6] == own[:6], (own, after)
    assert after[6] > own[6] + 5, 'the lens did not follow the shape'
    b.close()
print('PASS')
