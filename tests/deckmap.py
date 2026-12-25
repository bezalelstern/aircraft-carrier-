"""The deck map against the built viewer: the same deck, the same story at the same times and places."""
import json, math, os, subprocess, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(root / 'tools'))
deck_map = __import__('deck-map')
HEADLESS = """import { deck } from './tools/deck-bundle.mjs'
const { createDeck, run, map } = await deck(), r = run(createDeck(map))
console.log(JSON.stringify([r.fault, r.log, r.frames.map((f) => [f.t, f.at.x, f.at.y, f.at.z, ...f.tractors[f.tractors.length - 1], ...f.wires, ...f.shuttles])]))"""
subprocess.run(['node', 'tools/deck-page.mjs'], cwd=root, check=True)
fault, log, frames = json.loads(subprocess.run(['node', '--input-type=module', '-e', HEADLESS], cwd=root, check=True, capture_output=True, text=True).stdout)
assert not fault, fault
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.goto((root / 'Ocean/dist/Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    now, kept = json.loads(deck_map.lines(deck_map.read(page))), json.loads(deck_map.file.read_text())
    assert now == kept, 'apps/deck/Map.json is old, run tools/deck-map.py: ' + ', '.join(k for k in now if now[k] != kept.get(k))
    live_log, live = page.evaluate("""(n) => {
      flightQA.stop(); flightQA.story()
      const q = flightQA.tell, { app } = flightQA, out = [], part = (id) => app.machinery.parts[id].value
      const keep = () => { const s = q.state(), p = app.jet.root.position, t = app.tractors.list.at(-1)
        out.push([s.clock, p.x, p.y, p.z, t.x, t.z, t.heading, ...[1, 2, 3].map((i) => part('wire_' + i)), ...[1, 2, 3, 4].map((i) => part('shuttle_' + i))]) }
      keep()
      for (let i = 1; i < n; i++) { for (let k = 0; k < 5; k++) q.step(.05); keep() }
      while (q.state().cycle < 2 && !q.state().fault) q.step(.05)
      return [q.state().log, out] }""", len(frames))
    assert live_log == log, (live_log, log)
    far = 0
    air = [next(t for t, s in log if s == 'launching') + 9, next(t for t, s in log if s == 'landing') + 13.5]
    for a, b in zip(frames, live):
        # In the air the viewer takes the waves out of the aircraft, which moves it against the ship.
        if not air[0] < a[0] < air[1]:
            # Without the height: only the drawn aircraft has springs, which settle by 3 cm.
            far = max(far, math.hypot(a[1] - b[1], a[3] - b[3]))
        assert max(abs(p - q) for p, q in zip(a[4:], b[4:])) < 1e-6, (a, b)
    print('Same', len(log), 'steps. Largest distance on deck', far, 'm')
    assert far < 1e-6, far

    for size, name in ((dict(width=1280, height=720), 'Deck-Map'), (dict(width=390, height=780), 'Deck-Map-Mobile')):
        page.set_viewport_size(size)
        page.goto((root / 'Ocean/dist/Ford-Deck-Map.html').as_uri() + '?qa')
        page.wait_for_function('!!window.mapQA')
        # The event of eight aircraft comes first, with something at work in it.
        page.evaluate('mapQA.go(mapQA.bar(150))')
        assert '4 in the air' in page.inner_text('#why'), page.inner_text('#why')
        # Tap an aircraft and a place: it finds its way there, in the picture's own coordinates.
        page.select_option('#program', 'live')
        page.wait_for_function("window.mapQA.program === 'live'")
        def tap(x, z):
            box, (u, v) = page.locator('#map').bounding_box(), page.evaluate('([x, z]) => mapQA.screen(x, z)', [x, z])
            page.mouse.click(box['x'] + u, box['y'] + v)
        spot = "(id) => (({ x, z }) => [x, z])(mapQA.live.frame(mapQA.t).jets.find((j) => j.id === id))"
        tap(*page.evaluate(spot, '207')); tap(200, -20)
        page.wait_for_function("document.querySelector('#state').textContent.startsWith('207 taxis')")
        page.select_option('#rate', '64')
        page.wait_for_function("mapQA.t > 5 && !mapQA.live.frame(mapQA.t).working")
        assert math.dist(page.evaluate(spot, '207'), (200, -20)) < 1
        assert page.evaluate('document.documentElement.scrollWidth') <= size['width']
        # The handler decides a small plan while the page shows it, and its rules are on the page.
        page.select_option('#program', 'handler')
        page.click('#open')
        assert page.locator('#book input[type=checkbox]').count() > 15
        page.locator('#book select').nth(2).select_option('4')
        page.click('#run')
        page.wait_for_function('mapQA.wave.report && mapQA.wave.report.launched === 5')
        report = page.evaluate('mapQA.wave.report')
        assert not report['fault'] and report['landed'] == 5 and report['rescue'] == 'done', report
        page.evaluate('mapQA.go(100)')
        assert 'in the air' in page.inner_text('#why'), page.inner_text('#why')
        assert page.evaluate('document.documentElement.scrollWidth') <= size['width']
        page.screenshot(path=str(root / f'Ocean/dist/{name}-Handler.jpg'))
        page.select_option('#program', 'story')
        page.wait_for_function("window.mapQA.program === 'story'")
        assert page.evaluate('mapQA.fault') == '' and page.evaluate('mapQA.log.length') == len(log)
        assert page.evaluate('document.documentElement.scrollWidth') <= size['width']
        page.evaluate('mapQA.go(35)')
        assert 'Towed' in page.inner_text('#state')
        page.locator('#seek').focus(); page.keyboard.press('ArrowRight')
        for box in ('names', 'boxes', 'follow'): page.click('#' + box)
        page.wait_for_timeout(200)
        page.click('#fit'); page.evaluate('mapQA.go(35)')
        page.screenshot(path=str(root / f'Ocean/dist/{name}.jpg'))
        page.click('#play'); page.wait_for_timeout(500)
        assert page.evaluate("+document.querySelector('#seek').value") > 35
    assert not errors, errors
    browser.close()
    print('PASS')
