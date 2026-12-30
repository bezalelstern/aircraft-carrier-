"""Cinematic mode: the film plays its eight shots, cuts by itself, and leaves everything as it was."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640, 'height': 400})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '400000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:400]))
    page.on('console', lambda m: errors.append(m.text[:400]) if m.type in ('error', 'warning') and 'Performance' not in m.text and ('GL' in m.text or 'THREE' in m.text or 'shader' in m.text.lower()) else None)
    page.goto((dist / 'Ford-Experience.html').as_uri() + '?qa&deck=flight&time=day')
    page.wait_for_function('!!window.flightQA')
    page.evaluate("""() => {
      window.check = (ok, msg) => { if (!ok) throw Error(msg) }
      window.film = flightQA.app.film
      // Mean brightness of the picture, and of the bar above it
      window.look = () => { const g = flightQA.app.api.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, p = new Uint8Array(w * h * 4)
        g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, p); const mean = (y0, y1) => { let s = [0, 0, 0], n = 0; for (let y = y0; y < y1; y++) for (let x = 0; x < w; x += 3) { const i = (y * w + x) * 4; s[0] += p[i]; s[1] += p[i + 1]; s[2] += p[i + 2]; n++ } return s.map(v => v / n) }
        return { bar: mean(h - 8, h), mid: mean(Math.round(h * .25), Math.round(h * .75)) } }
    }""")
    before = page.evaluate("""() => { shot(null, 5); const A = flightQA.app
      return { aspect: A.cam.aspect, modes: Object.values(A.lamps.state).map(s => s.mode).join(), catapult: A.flight.settings.catapult } }""")
    # Every shot: its own camera, a picture that is not empty, black bars, gold in the evening
    rows = page.evaluate("""() => { document.getElementById('filmPlay').click(); lightQA(1); check(film.on, 'the film does not start')
      check(!document.getElementById('cine').hidden, 'no film controls'); check(getComputedStyle(document.getElementById('ops')).display === 'none', 'the panel stays')
      return film.shots.map((s, i) => { film.go(i, (s.start + s.end) / 2); shot(null); shot(null); const l = look(), c = flightQA.app.cam
        check(Math.abs(c.aspect - 2.39) < 1e-6, s.id + ': aspect'); check(isFinite(c.position.x + film.focus) && film.focus > .1, s.id + ': focus ' + film.focus)
        check(Math.max(...l.bar) < 1, s.id + ': bar ' + l.bar); check(l.mid[0] > 12, s.id + ': dark ' + l.mid); check(l.mid[0] > l.mid[2] * 1.3, s.id + ': not gold ' + l.mid)
        return [s.id, +c.fov.toFixed(1), +film.focus.toFixed(1), l.mid.map(Math.round).join()] }) }""")
    for r in rows: print(*r)
    assert len({(r[1], r[2]) for r in rows}) == len(rows), 'two shots have the same camera'
    # The film cuts by itself, in order, and starts again. The clock never runs past the end of a shot.
    order = page.evaluate("""() => { const A = flightQA.app, seen = []; film.go(0)
      for (let n = 0; n < 420 && seen.length < 9; n++) { film.advance(1 / 24, false); if (seen.at(-1) !== film.shot) seen.push(film.shot); if (!A.pending) A.flight.advance(1 / 24); A.pending = false
        const s = film.shots[film.shot]; check(A.flight.time() <= s.end + .05, s.id + ' runs over') }
      return seen }""")
    assert order == [0, 1, 2, 3, 4, 5, 6, 7, 0], order
    # Keys, pause and end
    page.keyboard.press('ArrowRight'); assert page.evaluate('film.shot') == 1
    page.keyboard.press('Escape')
    after = page.evaluate("""() => { check(!film.on, 'Escape does not end the film'); shot(null, 5); const A = flightQA.app
      check(document.getElementById('cine').hidden, 'controls stay'); check(document.getElementById('day').getAttribute('aria-pressed') === 'true', 'the time of day is not back')
      return { aspect: A.cam.aspect, modes: Object.values(A.lamps.state).map(s => s.mode).join(), catapult: A.flight.settings.catapult } }""")
    assert after == before, (before, after)
    # The film look on an ordinary camera: whole window, no bars
    page.evaluate("""() => { lightQA(1); shot('Golden', 5); const a = look(); document.getElementById('filmLook').click(); shot('Golden', 5); shot(null, 5); const b = look()
      check(film.look && Math.max(...b.bar) > 5, 'bars in the film look'); check(JSON.stringify(a.mid) !== JSON.stringify(b.mid), 'the look changes nothing')
      document.getElementById('filmLook').click(); shot('Golden', 5); const c = look(); check(Math.abs(c.mid[0] - a.mid[0]) < 2, 'the old picture is not back: ' + a.mid + ' ' + c.mid) }""")
    # The second reel leaves the original film untouched. Force Light so that
    # a high-detail instance cannot simply be attributed to the saved setting.
    report = page.evaluate("""() => {
      const A = flightQA.app, pick = document.getElementById('anglePick')
      const set = value => { pick.value = value; pick.onchange(); document.getElementById('anglePlay').click() }
      const light = document.querySelector('[data-quality="models light"]')
      light.click()
      document.querySelector('#crewCount [data-n="25"]').click()
      set('all')
      check(film.shots.length === 10, 'missing angles')
      const results = film.shots.map((s, i) => {
        film.go(i, (s.start + s.end) / 2)
        shot(null)
        const people = A.people.state()
        check(A.cam.near > 0 && Math.abs(A.cam.near - (s.near ?? .25)) < .011, s.id + ' lens clipping')
        check(film.padding() === s.padding && film.focus > .1, s.id + ' missing coverage')
        const f = A.fleet.state(), w = A.squad.state()
        if (s.id === 'aerial') {
          check(f.near + w.near > 0, 'Light did not promote aircraft')
          check(people.drawn[0] > 0, 'people stayed low in the aerial')
        }
        if (s.space.startsWith('crew:')) {
          check(people.people.find(p => p.key === s.space.slice(5))?.level === 0, 'crew target ' + s.id)
        }
        return [s.id, f.near + w.near, people.drawn[0]]
      })
      check(results.some(row => row[1] < A.fleet.state().aircraft + A.squad.state().aircraft), 'all aircraft always high')
      film.end()
      set('cockpit')
      check(film.shots.length === 1 && film.shots[0].from === 0, 'single angle loop')
      film.end()
      shot(null)
      check(A.people.count() === 25 && film.padding() == null, 'coverage or people leaked')
      check(film.shots.length === 8 && A.fleet.state().near + A.squad.state().near === 0, 'Light not restored')
      check(light.getAttribute('aria-pressed') === 'true', 'quality control changed')
      return results
    }""")
    print('Angle, detailed aircraft, near crew', report)
    # The long edit has its own lighting, cuts and timeline. Closing it restores the original film.
    page.evaluate("""() => {
      const golden = flightQA.app.api.golden, prior = golden.enabled
      document.getElementById('firstLightPlay').click()
      check(film.on && golden.enabled && film.shots.length === 20, 'First Light did not start')
      check(document.getElementById('cineShots').children.length === 20, 'missing cuts')
      const last = film.shots.at(-1)
      check(last.from + last.frames === 1284, 'wrong duration')
      film.go(19, last.end - .01)
      film.advance(.02, false)
      check(film.shot === 0, 'First Light did not loop')
      film.end()
      check(film.shots.length === 8 && golden.enabled === prior, 'First Light leaked state')
    }""")
    # The film look, same as the film: sunset, dark lamps, wide picture, the light and color of a shot. Then everything is back
    page.evaluate("""() => { const A = flightQA.app, id = (x) => document.getElementById(x), modes = () => Object.values(A.lamps.state).map(s => s.mode).join(), day = () => id('day').getAttribute('aria-pressed') === 'true'
      lightQA(0); id('filmLook').click(); const old = modes(), aspect = A.cam.aspect; check(!id('filmStyle').hidden, 'no choice of light'); id('lookFilm').click(); lightQA(1); shot('Golden', 5); shot(null, 5); const l = look(), [w, h] = film.lens.size()
      check(Math.max(...l.bar) < 1, 'no bars: ' + l.bar); check(l.mid[0] > l.mid[2] * 1.3, 'not gold: ' + l.mid); check(Math.abs(w / h - 2.39) < .02, 'size ' + w + ' ' + h)
      check(!/on|auto/.test(modes()), 'lamps: ' + modes()); check(!A.cam.view?.enabled && A.cam.aspect === aspect, 'the camera is changed')
      id('lookAny').click(); check(day() && modes() === old, 'not back: ' + modes()); lightQA(0); shot(null, 5); check(Math.max(...look().bar) > 5, 'the bars stay')
      // A time of day chosen by hand ends it and stays. So does the film itself, and golden hour
      id('lookFilm').click(); id('night').click(); check(!film.same && film.look && id('night').getAttribute('aria-pressed') === 'true' && modes() === old, 'night by hand')
      id('day').click(); id('lookFilm').click(); film.play(); film.end(); check(film.same && !/on|auto/.test(modes()), 'the film ends it'); id('lookAny').click(); check(day() && modes() === old, 'not back after the film')
      id('lookFilm').click(); id('goldenHour').click(); check(!film.same && A.api.golden.enabled, 'golden hour'); id('goldenHour').click(); id('day').click(); lightQA(0)
      if (film.look) id('filmLook').click(); check(id('filmStyle').hidden && modes() === old, 'the choice stays') }""")
    # An upright phone shows the whole width
    page.set_viewport_size({'width': 390, 'height': 780})
    size = page.evaluate("() => { flightQA.app.film.play(); shot(null); return film.lens.size() }")
    assert abs(size[0] / size[1] - 2.39) < 0.02, size
    wide = page.evaluate("() => [document.documentElement.scrollWidth, document.getElementById('cine').getBoundingClientRect().right]")
    assert max(wide) <= 391, wide
    page.screenshot(path=os.getenv('SHOT_DIR', '/tmp') + '/film-phone.png')
    browser.close()
assert not errors, errors
print('PASS')
