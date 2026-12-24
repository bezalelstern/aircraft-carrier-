"""Run after node Ocean/experience.mjs. Radars, antennas and searchlight through the panel."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 960, 'height': 540})
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '180000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:320]))
    pg.on('console', lambda m: errors.append(m.text[:320]) if m.type == 'error' else None)
    pg.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate
    step = lambda s: js('s=>flightQA.step(s)', s)
    parts = lambda: js('flightQA.state().parts')
    text = lambda s: js('s=>document.querySelector(s).textContent', s)
    press = lambda box, name, i=0: js("([p,t,i])=>[...document.querySelectorAll(p+' button')].filter(b=>b.textContent===t)[i].click()", [box, name, i])

    def shot(name):
        js('shot(null,5)')
        pg.screenshot(path=str(dist / f'{name}.jpg'))

    js("document.querySelector('#toggle').click()")
    js("[...document.querySelectorAll('#tabs button')].find(b=>b.textContent==='Masts').click()")
    for k in ('radar_port', 'radar_starboard'):
        a = parts()[k]
        step(1)
        assert abs((parts()[k] - a) % 360 - 144) < 1, k
    press('#radars', 'Look')
    shot('Masts-Radars')
    press('#radars', 'Stop')
    a = parts()['radar_port']
    step(1)
    assert parts()['radar_port'] == a and 'Stopped' in text('#radars')
    press('#radars', 'Turn')

    for i, k in enumerate(('whip_aft', 'whip_forward')):
        press('#antennas', 'Fold', i)
        step(4)
        assert 5 < parts()[k] < 85
        step(6)
        assert parts()[k] == 88 and 'Folded outward' in text('#antennas')
        if not i:
            shot('Masts-Antenna')
        press('#antennas', 'Raise')
        step(10)
        assert parts()[k] == 0

    js("()=>{const e=document.querySelector('#searchlight input');e.value=60;e.oninput()}")
    step(.5)
    assert 25 < parts()['searchlight'] < 40, parts()['searchlight']
    step(2)
    assert parts()['searchlight'] == 60 and 'At 60°' in text('#searchlight')
    press('#searchlight', 'Look')
    shot('Masts-Searchlight')

    # Pause freezes them. They turn on during a flight and in the deck story.
    before = parts()
    js('flightQA.refresh()')
    assert parts() == before
    js("()=>{flightQA.start('launch');flightQA.seek(12)}")
    a = parts()['radar_port']
    step(1)
    assert parts()['radar_port'] != a
    js('()=>{flightQA.stop();flightQA.story()}')
    a = parts()['radar_port']
    step(1)
    assert parts()['radar_port'] != a and js("document.querySelector('[data-tab=Masts]').inert")
    js('flightQA.stop()')
    assert not js("document.querySelector('[data-tab=Masts]').inert")

    # Six tabs fit on a small phone.
    pg.set_viewport_size({'width': 360, 'height': 780})
    pg.wait_for_function('innerWidth===360')
    wide = js("[...document.querySelectorAll('#tabs button')].filter(b=>b.scrollWidth>b.clientWidth).map(b=>b.textContent)")
    assert not wide and js("document.querySelector('#ops').scrollWidth<=innerWidth"), wide
    shot('Masts-Phone')
    assert not errors, errors
    b.close()
    print('PASS')
