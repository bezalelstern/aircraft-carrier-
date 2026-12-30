"""Shadows that are joined or kept follow what casts them. Moving aircraft cast as one shape for each part
(Ocean/caster.js), so nothing inside such a shape may move against it. Parked vehicles stay in the picture when the
kept shadow map is drawn again and the filter leaves out what the camera does not see, both in one picture."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

page = Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html'
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    g = b.new_page(viewport=dict(width=480, height=270))
    g.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)[:300]))
    g.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    g.goto(page.as_uri() + '?qa')
    g.wait_for_function('!!window.flightQA')
    # Pixels of the parked tractors that change between a quiet picture and one that draws the shadows again
    lost = g.evaluate("""() => {
      const { app } = flightQA, gl = app.api.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight
      const read = () => { const a = new Uint8Array(W * H * 4); gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, a); return a }
      shot('Tractors', 10); for (let i = 0; i < 3; i++) shot(null, 10)
      const quiet = read(); let most = 0
      for (let i = 0; i < 12; i++) {
        app.shadows.redraw(); shot(null, 10); const now = read(); let n = 0
        for (let k = 0; k < now.length; k += 4) if (Math.abs(now[k] - quiet[k]) > 60) n++
        most = Math.max(most, n / (W * H))
      }
      return most
    }""")
    moved, watched = g.evaluate("""() => {
      const { app, live: L } = flightQA, seen = new Map(), out = new Set()
      const look = () => app.model.traverse((o) => {
        if (!o.isMesh || o.isInstancedMesh || !o.userData.proxied) return
        const k = [...o.matrix.elements, o.visible].join()
        if (!seen.has(o)) seen.set(o, k); else if (seen.get(o) !== k) out.add(o.name)
      })
      look()
      app.start('launch'); for (let t = 0; t < 14; t += 0.5) { app.seek(t); shot(null, 20 + t); look() }
      app.start('landing'); const down = app.flight.solve('landing').sum.td
      for (let t = down - 12; t < down + 6; t += 0.5) { app.seek(Math.max(0, t)); shot(null, 50 + t); look() }
      app.stop(); document.getElementById('live').click()
      for (const f of L.flights().slice(0, 6)) for (const d of [-20, -2, 4]) { L.go((f.fire ?? f.from) + d); app.tick(0.05, false); shot(null, 200); look() }
      return [[...out], seen.size]
    }""")
    b.close()
print('changed while the shadows were drawn again:', round(lost * 100, 3), '%. joined parts:', watched, 'moved inside:', moved)
assert lost < 0.002, 'something parked disappears while the shadows are drawn again'
assert watched > 30 and not moved, moved
assert not errors, errors[:2]
print('PASS')
