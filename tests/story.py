"""Ten rounds of the deck story in the built viewer: no fault, no contact, no jump."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 960, 'height': 540})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' and 'ERR_' not in m.text else None)
    page.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    page.evaluate("document.querySelector('#toggle').click()")
    page.evaluate("""() => {
      window.check = (ok, msg) => { if (!ok) throw Error(msg) }
      // Play until a condition holds. Watch every step for jumps.
      window.play = (until, dt = 0.05) => {
        const q = flightQA.tell, root = flightQA.root, seen = []
        let p = root.position.clone(), r = root.quaternion.clone(), v = null, last = '', t0 = q.state().clock, tug = q.state().tugAt
        for (let n = 0; ; n++) {
          check(n < 200000, 'the story does not get there')
          q.step(dt)
          const s = q.state()
          check(!s.fault, s.fault)
          const now = root.position.distanceTo(p) / dt, turn = root.quaternion.angleTo(r) / dt
          if (v != null) check(Math.abs(now - v) < 5, `speed jumps by ${now - v} in ${last} > ${s.state} at ${s.clock}`)
          check(turn < 0.7, `attitude jumps in ${last} > ${s.state} at ${s.clock}`)
          check(Math.hypot(s.tugAt.x - tug.x, s.tugAt.z - tug.z) / dt < 5, 'tractor jumps')
          p.copy(root.position); r.copy(root.quaternion); v = now; tug = s.tugAt
          if (s.state !== last) seen.push(last = s.state)
          if (until(s)) return { seen, seconds: s.clock - t0, state: s }
        }
      }
    }""")
    result = page.evaluate("""() => {
      const $ = id => document.getElementById(id), before = flightQA.state().parts
      $('story').click()
      check(flightQA.tell.on, $('storyNote').textContent)
      check([...document.querySelectorAll('[data-tab]')].filter(s => s.inert).length === 3, 'deck controls stay open')
      const round = ['parked', 'hooking', 'towed', 'unhooking', 'starting', 'taxi_out', 'spreading', 'launching', 'circuit', 'landing', 'taxi_in', 'stopping', 'waiting', 'hooking', 'pushed', 'unhooking', 'parked']
      const first = play(s => s.cycle === 2)
      check(JSON.stringify(first.seen) === JSON.stringify(round), 'order: ' + first.seen)
      const home = first.state.at
      check(Math.hypot(home.x - 210, home.z - 26.1) < 1e-6, 'it does not come back to its spot')
      const all = play(s => s.cycle === 11)
      check(all.state.landed === 10, 'landings')
      const rules = new Set(all.state.asked)
      check(rules.size === 7, 'rules asked: ' + [...rules])
      return { round: first.seconds, rounds: all.state.landed }
    }""")
    print('Played', result['rounds'], 'rounds of', round(result['round']), 'seconds')
    # A fast replay takes the same decisions.
    fast = page.evaluate("""() => { flightQA.stop(); flightQA.story(); const q = flightQA.tell
      for (let n = 0; q.state().cycle < 2 && !q.state().fault; n++) q.step(0.93)
      return [q.state().fault, q.state().landed] }""")
    assert fast == ['', 1], fast
    # The deck is not clear when the aircraft arrives: it flies another circuit, then lands.
    log = page.evaluate("""() => {
      flightQA.stop(); flightQA.story()
      play(s => s.state === 'circuit')
      flightQA.parts.barricade.value = 80
      const a = play(s => s.state === 'go_around')
      check(/barricade/.test(a.state.note), a.state.note)
      flightQA.parts.barricade.value = 0
      return play(s => s.landed === 1).seen
    }""")
    assert log == ['go_around', 'landing', 'taxi_in'], log
    # Something in the way stops the story with a reason. It does not drive through it.
    note = page.evaluate("""() => {
      flightQA.stop(); flightQA.story(); const q = flightQA.tell
      play(s => s.state === 'taxi_out')
      flightQA.parts.deflector_2.value = 50
      for (let n = 0; n < 2000 && !q.state().fault; n++) q.step(0.05)
      return q.state().fault
    }""")
    assert 'deflector 2' in note, note
    # Leaving the story gives the deck back.
    page.evaluate("""() => {
      document.getElementById('explore').click()
      const s = flightQA.state()
      check(!flightQA.tell.on && !s.mode && !s.manual, 'story still on')
      check(s.parts.shuttle_2 === 0 && s.parts.deflector_2 === 50, 'catapult 2')
      check(![...document.querySelectorAll('[data-tab]')].some(x => x.inert), 'controls stay locked')
      check(shot(null, 5).jets.aircraft === 24, 'aircraft on deck')
      flightQA.start('launch'); check(flightQA.state().mode === 'launch', 'launch after the story')
      flightQA.stop()
    }""")
    page.evaluate("flightQA.story()")
    for name, until in [('Story-Tow', "s.state==='towed'&&s.t>9"), ('Story-Circuit', "s.state==='circuit'&&s.t>62")]:
        page.evaluate("()=>{play(s=>%s);flightQA.step(1e-6);shot(null,0)}" % until)
        page.screenshot(path=str(dist / (name + '.jpg')))
    page.set_viewport_size(dict(width=390, height=844))
    page.wait_for_function('document.querySelector("canvas").height===844')
    page.evaluate("()=>{play(s=>s.state==='taxi_in'&&s.t>4);flightQA.step(1e-6);shot(null,0)}")
    page.screenshot(path=str(dist / 'Story-Mobile.jpg'))
    assert not errors, errors
    browser.close()
    print('PASS')
