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
    # Same as the film goes with every sunset of the menu: the look stays, the menu keeps its choice, and no two pictures have the same color
    tones = page.evaluate("""() => { const A = flightQA.app, id = (x) => document.getElementById(x), menu = id('sunsetStyle'), pick = (v) => { menu.value = v; menu.dispatchEvent(new Event('change')) }, modes = () => Object.values(A.lamps.state).map(s => s.mode).join(), old = modes()
      pick('haze'); film.setLook(true); film.setSame(true); check(menu.value === 'haze', 'the look forgets the sunset: ' + menu.value)
      const tones = ['original', 'natural', 'haze', 'after'].map((v) => { pick(v); lightQA(1); check(film.same && film.look && menu.value === v && !/on|auto/.test(modes()), v + ' ends the look'); shot('Golden', 5); shot(null, 5); const l = look(); check(Math.max(...l.bar) < 1, v + ': no bars'); check(l.mid[0] > 12, v + ' is dark: ' + l.mid); return l.mid })
      // The film itself keeps its own sunset, then the choice is back
      film.play(); check(A.api.golden.filmLight(), 'the film takes the sunset of the menu'); film.end(); check(film.same && menu.value === 'after', 'the choice is lost: ' + menu.value)
      film.setLook(false); check(modes() === old && menu.value === 'after', 'not back: ' + menu.value); return tones }""")
    warmth = [t[0] / t[2] for t in tones]
    print('red to blue, original natural haze after:', *(round(w, 2) for w in warmth))
    assert warmth[0] > 1.3 and warmth[2] > warmth[1] > warmth[3], warmth
    # Golden Haze: away from the sun a distant ship takes the grey of the sky, it does not glow orange
    hull = page.evaluate("""() => { const menu = document.getElementById('sunsetStyle'), A = flightQA.app; menu.value = 'haze'; menu.dispatchEvent(new Event('change')); lightQA(1)
      const p = [0, 60, -1100, 0, 12, 0]; place(p); shot(null, 5); place(p); shot(null, 5); const g = A.api.renderer.getContext(), w = g.drawingBufferWidth, h = g.drawingBufferHeight, n = 24, m = 4, b = new Uint8Array(n * m * 4)
      g.readPixels((w - n) / 2, (h - m) / 2, n, m, g.RGBA, g.UNSIGNED_BYTE, b); const s = [0, 0, 0]; for (let i = 0; i < b.length; i++) if (i % 4 < 3) s[i % 4] += b[i] / (n * m); return s }""")
    print('hull in the haze:', *(round(x) for x in hull))
    assert hull[0] < hull[2] * 1.35, hull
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
