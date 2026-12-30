"""The living deck in the built viewer: it follows the plan of the handler, second by second, and starts by itself."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    errors = []

    def open_page(size, query):
        page = browser.new_page(viewport=size)
        page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
        page.on('pageerror', lambda e: errors.append(str(e)[:300]))
        page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' and 'ERR_' not in m.text else None)
        page.goto((dist / 'Ford-Experience.html').as_uri() + query)
        return page

    page = open_page(dict(width=640, height=360), '?qa')
    page.wait_for_function('!!window.flightQA')
    result = page.evaluate("""() => {
      const Q = flightQA, L = Q.live, { app } = Q, $ = (id) => document.getElementById(id), check = (ok, why) => { if (!ok) throw Error(why) }
      const before = app.fleet.rows().map((r) => [r.spot, r.at.x, r.at.z].join()).join('|')
      $('live').click()
      check(L.on && L.ready, 'the recorded day is not there at once')
      check([...document.querySelectorAll('[data-tab]')].filter((s) => s.inert).length === 3, 'deck controls stay open')
      const worst = {}, seen = new Set(), last = new Map(), [, end] = L.range()
      const spots = app.fleet.rows().length
      for (let s = -20; s < end; s += 0.5) {
        L.go(L.zero + s)
        const f = L.flight()
        if (f) {
          // The solved flight and the plan are the same aircraft.
          const p = L.at(f.jet), o = app.flight.subject().root.position
          seen.add(f.key)
          if (p.y < 15) worst[f.key] = Math.max(worst[f.key] || 0, Math.hypot(o.x - p.x, o.z - p.z))
        }
        for (const r of app.fleet.rows()) {
          const q = last.get(r.spot)
          // On deck nothing is faster than a launch.
          if (q && r.at.y < 25 && q.y < 25) check(Math.hypot(r.at.x - q.x, r.at.z - q.z) < 45, `${r.spot} jumps at ${s}`)
          last.set(r.spot, r.at.clone())
        }
        const lifts = ['lift_starboard_aft', 'lift_starboard_forward'].map((id) => Q.parts[id].value)
        check(lifts.every((v) => v >= 0 && v <= 10.53), 'lift')
        lifts.forEach((v, i) => v > 10 && seen.add('lift ' + i))
      }
      check(Object.values(worst).every((d) => d < 0.6), 'away from the plan: ' + JSON.stringify(worst))
      check(['launch', 'hawk', 'landing', 'trap', 'lift 0', 'lift 1'].every((k) => seen.has(k)), 'seen: ' + [...seen])
      // People walk to their next place. Nobody appears there, nobody waits in the way of an aircraft.
      const inside = (h, x, z) => { const dx = x - h.x, dz = z - h.z, c = Math.cos(h.heading), k = Math.sin(h.heading), u = dx * c - dz * k, v = Math.abs(-dx * k - dz * c)
        return h.y > -1 && h.y < 4 && ((u > -7 && u < 6 && v < 1.7) || (u > 6 && u < 11 && v < 0.5)) }
      let old = null, walked = 0, near = 0
      for (let s = -10; s < 130; s += 0.25) {
        L.go(L.zero + s); app.crowd(0)
        const jets = L.ids().filter((id) => /^2/.test(id)).map((id) => L.at(id)), now = new Map(Q.people().people.map((p) => [p.key, p]))
        for (const p of now.values()) {
          walked += p.walks
          const q = old?.get(p.key)
          if (q) check(Math.hypot(p.x - q.x, p.z - q.z) < 1.4, `${p.key} jumps at ${s}`)
          if (!/holdback/.test(p.key) && jets.some((h) => inside(h, p.x, p.z))) near++
        }
        old = now
      }
      check(old.size >= 70 && walked > 300, `people: ${old.size}, steps ${walked}`)
      check(near === 0, `inside an aircraft: ${near}`)
      // Dark on deck after sunset. The lights come on at full power, before the catapult fires.
      const first = L.flights()[0], lit = (s) => { L.go(first.fire + s); app.tick(0.001, false); return L.shows().filter((id) => /^2/.test(id)) }
      lightQA(2, 0); shot(null, 1); app.tick(0.01, false)
      check(!lit(-20).length, 'lights on deck at night: ' + lit(-20)); check(lit(-2).join() === first.jet, 'no lights for the launch: ' + lit(-2))
      // The landing area is lit around the landings only, and an aircraft goes dark in the wire.
      const home = L.flights().find((f) => !f.cat), open = (s) => { L.go(s); app.tick(0.001, false); shot(null, 1); return lampQA.levels().landing_center > 0.9 }
      check(!open(first.fire - 20) && open(home.at + 5), 'landing area lights')
      L.go(home.at + 25); app.tick(0.001, false); check(!L.shows().includes(home.jet), 'lit after the landing')
      lightQA(0, 0); shot(null, 1); app.tick(0.01, false)
      check(lit(-20).length > 10, 'the rule holds by day, too')
      lightQA(1, 0)
      // Below deck one aircraft goes in and another one comes out, on the same platform.
      const ride = L.rides()[0], B = ride.t0 + 20
      L.go(B + 30); check(L.at(ride.down).y < -10 && L.bay(ride.down), 'the broken one is not below')
      const z0 = Math.abs(L.at(ride.down).z); L.go(B + 130); check(z0 - Math.abs(L.at(ride.down).z) > 25, 'it is not towed in')
      L.go(B + 200); check(Math.abs(Math.abs(L.at(ride.up).z) - z0) < 0.1, 'the ready one is not on the platform')
      // On the way down and up the wheels stay on the platform.
      const top = Q.parts[ride.lift]
      for (const [id, from] of [[ride.down, ride.t0 + 5], [ride.up, ride.t1 - 15]])
        for (let s = 0.05; s < 15; s += 0.35) {
          L.go(from + s)
          const gap = L.at(id).y * 10.52 / 11 + top.value
          check(L.at(id).state === 'lift' && Math.abs(gap) < 0.01, `${id} is ${gap.toFixed(2)} m off the lift at ${s.toFixed(1)}`)
        }
      // The clock runs, steps over hours without movement, and the cameras find something.
      L.go(L.zero + 560)
      for (let i = 0; i < 200; i++) app.tick(0.25, false)
      check(L.clock > 3500, 'the quiet hour is not skipped: ' + L.clock)
      L.go(L.zero + 5790)
      app.tick(0.05, false)
      const people = Q.people()
      check(people.people.length > 65, 'people')
      Q.stop()
      check(!L.on && !app.flight.mode(), 'it does not stop')
      const after = app.fleet.rows().map((r) => [r.spot, r.at.x, r.at.z].join()).join('|')
      check(after === before, 'the deck is not as before')
      check([...document.querySelectorAll('[data-tab]')].every((s) => !s.inert), 'controls stay closed')
      check(Object.values(Q.parts).filter((p) => p.group === 'lifts').every((p) => p.value === 0), 'a lift stays down')
      // Another flight still works after it.
      Q.start('landing'); Q.seek(14)
      check(Q.state().mode === 'landing', 'landing'); Q.stop()
      return worst
    }""")
    print('Largest distance from the plan, m:', result)
    # Another plan is decided now, in the background.
    page.evaluate("""() => { const s = document.querySelectorAll('#livePlan select'); s[1].value = 1; s[1].onchange(); s[2].value = 4; s[2].onchange(); s[3].value = 0; s[3].onchange(); document.getElementById('liveRun').click() }""")
    page.wait_for_function('flightQA.live.report()')
    report = page.evaluate('flightQA.live.report()')
    assert report['launched'] == 5 and not report['fault'], report
    page.close()

    # A visitor finds the deck alive.
    for size in (dict(width=960, height=540), dict(width=390, height=780)):
        page = open_page(size, '')
        page.wait_for_function("!document.querySelector('#load') && document.querySelector('#stamp').textContent.startsWith('T')")
        # The loading screen hides the controls. A visitor can skip its way down, which takes
        # minutes with software graphics.
        page.evaluate('self.loadingScreen.skipped = true')
        page.wait_for_function("!document.querySelector('#arrival')")
        # A slow stretch of the loading must not leave anything of the rehearsal behind
        assert page.evaluate('prepared.objects > 100 && prepared.pictures > 50'), 'nothing was prepared'
        assert page.inner_text('#live') == 'Stop the living deck' or size['width'] < 700
        assert page.evaluate('document.documentElement.scrollWidth') <= size['width']
        page.close()
    assert not errors, errors
    browser.close()
    print('PASS')
