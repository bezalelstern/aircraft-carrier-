"""What one picture of the living deck costs: draw calls, triangles, textures on the graphics card and the size of the page.
Counted, not timed, so software graphics gives the same numbers as a graphics card. The limits are in tests/budget.json."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
page = root / 'Ocean/dist/Ford-Experience.html'
limit = json.loads((root / 'tests/budget.json').read_text())
COUNT = """(() => {
  const P = WebGL2RenderingContext.prototype, n = (self.spent = { calls: 0, shadowCalls: 0, triangles: 0 }), sizes = new Map(), bound = new Map()
  let unit = 0
  const wrap = (k, f) => { const o = P[k]; P[k] = function (...a) { f(a); return o.apply(this, a) } }
  // The square targets of 2048 pixels are the shadow map and the two depth maps of the floodlights.
  const draw = (count, times) => {
    const t = self.flightQA?.app.api.renderer.getRenderTarget()
    n.calls++; n.triangles += (count / 3) * times
    if (t?.width === 2048 && t.height === 2048) n.shadowCalls++
  }
  wrap('drawElements', (a) => draw(a[1], 1)); wrap('drawArrays', (a) => draw(a[2], 1)); wrap('drawRangeElements', (a) => draw(a[3], 1))
  wrap('drawElementsInstanced', (a) => draw(a[1], a[4])); wrap('drawArraysInstanced', (a) => draw(a[2], a[3]))
  wrap('activeTexture', (a) => (unit = a[0])); wrap('bindTexture', (a) => bound.set(unit + ':' + a[0], a[1]))
  const bytes = (f) => ({ 0x881A: 8, 0x8814: 16, 0x81A5: 2, 0x8229: 1, 0x822B: 2, 0x822D: 2 })[f] || 4
  const keep = (t, levels, f, w, h) => { let s = 0; for (let i = 0; i < levels; i++) s += Math.max(1, w >> i) * Math.max(1, h >> i) * bytes(f); sizes.set(bound.get(unit + ':' + t), s) }
  wrap('texStorage2D', (a) => keep(...a)); wrap('texImage2D', (a) => a[1] === 0 && a.length > 6 && keep(a[0], 1, a[2], a[3], a[4]))
  wrap('deleteTexture', (a) => sizes.delete(a[0]))
  self.spend = (f) => { Object.assign(n, { calls: 0, shadowCalls: 0, triangles: 0 }); f(); return { ...n, triangles: Math.round(n.triangles) } }
  self.held = () => ({ textureMB: Math.round([...sizes.values()].reduce((a, b) => a + b, 0) / 1e6), textures: sizes.size })
})()"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    g = b.new_page(viewport=dict(width=960, height=540))
    g.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    errors = []
    g.on('pageerror', lambda e: errors.append(str(e)[:300]))
    g.add_init_script(COUNT)
    g.goto(page.as_uri() + '?qa')
    g.wait_for_function('!!window.flightQA')
    out = g.evaluate("""() => {
      const { app, live: L } = flightQA
      document.getElementById('live').click()
      const first = L.flights().find((f) => f.cat)
      const at = (light, t) => {
        lightQA(light, 0); L.go(t); shot(null, 4)
        let r
        // What is parked joins the kept shadow maps after a few pictures without a change. The picture
        // in which it does so costs more. So: the middle one of the later pictures.
        const all = []
        for (let i = 1; i < 20; i++) all.push(spend(() => { app.tick(0.05, false); shot(null, 4 + i * 0.05) }))
        r = all.slice(10).sort((a, b) => a.calls - b.calls)[4]
        return r
      }
      const day = at(0, first.fire - 6), night = at(2, first.fire - 6), tow = at(2, L.zero + 300)
      return { day, night, tow, ...held() }
    }""")
    out['pageMB'] = round(page.stat().st_size / 1e6, 1)
    # The still parts are kept, so a part that starts to move has to leave them and still cast its shadow.
    moved = g.evaluate("""() => { flightQA.stop(); shot(null, 5); const o = flightQA.app.model.getObjectByName('JBD_3')
      const calls = () => spend(() => { flightQA.app.shadows.redraw(); shot(null, 5) }).shadowCalls
      const settled = () => { let n; for (let i = 0; i < 10; i++) n = calls(); return n }
      const rest = settled(); o.rotation.z += 0.3; const more = settled(); return [rest, more] }""")
    b.close()
print(json.dumps(out), 'a deflector that moves:', moved)
over = [f'{k}.{q}: {out[k][q]} > {v}' for k in ('day', 'night', 'tow') for q, v in limit[k].items() if out[k][q] > v]
over += [f'{k}: {out[k]} > {limit[k]}' for k in ('textureMB', 'textures', 'pageMB') if out[k] > limit[k]]
assert not over, 'over the budget of tests/budget.json: ' + ', '.join(over)
assert moved[1] > moved[0], 'a part that moves is not drawn again'
assert not errors, errors
print('PASS')
