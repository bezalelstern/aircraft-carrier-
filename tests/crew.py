"""People on deck: places, the launch script on all four catapults, the deck story, and
stepping aside for a towed aircraft. Run after node Ocean/experience.mjs."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '400000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:400]))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' else None)
    page.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    page.evaluate("""() => {
      const V = flightQA.root.position.constructor
      window.check = (ok, msg) => { if (!ok) throw Error(msg) }
      // Everyone, in metres from the aircraft: ahead and to starboard.
      window.around = () => { const r = flightQA.root, m = r.parent; m.updateMatrixWorld(true)
        return flightQA.people().people.map(p => { const q = r.worldToLocal(m.localToWorld(new V(p.x, 20.02, p.z))); return { ...p, u: q.x, w: q.z, down: q.y } }) }
      window.same = (a, b) => JSON.stringify(a) === JSON.stringify(b)
      // Closer than 0.6 m to somebody else
      window.crowded = l => l.flatMap((p, i) => l.slice(i + 1).filter(q => Math.hypot(p.x - q.x, p.z - q.z) < .6).map(q => p.key + ' and ' + q.key))
    }""")
    print(page.evaluate("""() => {
      const out = []
      for (const name of ['flight', 'parked', 'none']) {
        document.querySelector(`[data-deck=${name}]`).click(); shot(null, 5)
        const s = flightQA.people(); check(!s.blocked.length, name + ' blocked: ' + s.blocked); check(!crowded(s.people).length, name + ' crowded: ' + crowded(s.people)); out.push([name, s.people.length])
        check(name === 'none' || s.people.length === 60, name + ' has ' + s.people.length)
      }
      document.querySelector('[data-deck=flight]').click()
      for (const n of [25, 0, 60]) { const b = document.querySelector(`#crewCount [data-n="${n}"]`); b.click(); check(n === 0 || flightQA.people().people.length === n, 'count ' + n) }
      return out }"""))
    for n in range(1, 5):
        print('catapult', n, page.evaluate("""n => {
          flightQA.stop(); document.querySelectorAll('#catPick button')[n - 1].click(); flightQA.start('launch')
          const clip = id => flightQA.people().people.find(p => p.key === 'launch ' + id)?.clip, at = t => { flightQA.seek(t); flightQA.refresh() ; return around() }
          let least = 99, who = ''
          for (let t = -6.5; t < 18; t += .25) {
            const l = at(t)
            for (const p of l) if (Math.abs(p.down) < 4) {
              const wing = p.u > -8 && p.u < 12, task = p.key === 'launch holdback' && t >= 0 && t < 6
              if (wing && !task && t > 7.5) { const g = Math.abs(p.w); if (g < least) { least = g; who = p.key + ' at ' + t } }
              check(!(p.u > -7.5 && p.u < 5 && Math.abs(p.w) < (p.u < 3 && p.u > -3.5 ? 6.8 : 2)) || task, `cat ${n}: ${p.key} under the aircraft at ${t}`)
            }
          }
          check(least > 7.2, 'wing tip: ' + who + ' ' + least)
          at(-3); check(/^come/.test(clip('director')), 'come ahead'); at(.2); check(clip('director') === 'stop', 'stop')
          at(3.2); check(/^tension/.test(clip('director')), 'tension'); at(2.2); check(clip('holdback') === 'kneel', 'holdback')
          at(10.4); check(/^launch/.test(clip('officer')), 'officer')
          const a = at(5), b = (at(9), at(5)); check(same(a, b), 'rewind')
          return [flightQA.people().side, flightQA.people().people.length, +least.toFixed(1)] }""", n), flush=True)
    print('story', page.evaluate("""() => {
      flightQA.stop(); document.querySelectorAll('#catPick button')[1].click(); flightQA.story()
      const s = () => flightQA.tell.state(), seen = {}
      let near = 99, who = ''
      for (let i = 0; i < 1600; i++) {
        flightQA.step(.25); const q = s(); check(!q.fault, 'story: ' + q.fault); seen[q.state] = 1
        if (!['circuit', 'go_around', 'landing'].includes(q.state) || q.state === 'landing') for (const p of around()) if (Math.abs(p.down) < 3) {
          const half = q.v.wing_fold < .5 ? 6.8 : 5.2, task = p.key === 'launch holdback' && q.state === 'launching'
          const g = Math.max(Math.abs(p.w) - (p.u > -3.4 && p.u < 3 ? half : 2), Math.max(-7.2 - p.u, p.u - 11.4))
          if (!task && g < near) { near = g; who = p.key + ' in ' + q.state }
          check(task || g > .1, 'story: ' + p.key + ' touches the aircraft, ' + q.state + ' ' + q.t.toFixed(1))
          const t = q.tugAt, dx = p.x - t.x, dz = p.z - t.z, c = Math.cos(t.heading), k = -Math.sin(t.heading)
          check(Math.abs(dx * c + dz * k) > 2.1 || Math.abs(dz * c - dx * k) > 1.15, 'story: ' + p.key + ' touches the tractor, ' + q.state)
        }
        if (q.cycle > 1) break
      }
      check(seen.taxi_out && seen.launching && seen.pushed, 'states ' + Object.keys(seen)); flightQA.stop()
      return [Object.keys(seen).length, +near.toFixed(2), who] }"""), flush=True)
    print('tractor', page.evaluate("""() => {
      flightQA.step(1); const $ = id => document.getElementById(id), start = flightQA.people().people
      const press = (sel, on) => document.querySelector(sel).dispatchEvent(new PointerEvent(on ? 'pointerdown' : 'pointerup', { bubbles: true, pointerId: 1 }))
      let most = 0, near = 99
      $('tug').selectedIndex = 1; $('tug').onchange?.({ target: $('tug') }); press('[data-drive="1"]', true); press('[data-steer="1"]', true)
      for (let i = 0; i < 120; i++) { flightQA.step(.1); const t = flightQA.state().tug
        for (const [k, p] of flightQA.people().people.entries()) { near = Math.min(near, Math.hypot(p.x - t.x, p.z - t.z)); if (!p.walks) most = Math.max(most, Math.hypot(p.x - start[k].x, p.z - start[k].z)) } }
      press('[data-drive="1"]', false); press('[data-steer="1"]', false); const drove = flightQA.state().tug
      $('tugAll').click(); flightQA.step(8)
      const back = Math.max(...flightQA.people().people.map((p, k) => p.walks ? 0 : Math.hypot(p.x - start[k].x, p.z - start[k].z)))
      check(most > .3, 'nobody stepped aside ' + JSON.stringify(drove)); check(near > 1, 'run over ' + near); check(back < .05, 'did not come back ' + back)
      return [+most.toFixed(2), +near.toFixed(2)] }"""), flush=True)
    assert not errors, errors
    browser.close()
    print('PASS')
