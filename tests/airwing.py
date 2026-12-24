"""Run after node Ocean/experience.mjs. The E-2D and MH-60: both take-offs, their
propellers, rotors and lights, and the same aircraft under control on deck."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 960, 'height': 540})
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '90000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:320]))
    pg.on('console', lambda m: errors.append(m.text[:320]) if m.type == 'error' else None)
    pg.goto((dist / 'Ford-Experience.html').as_uri() + '?qa&time=night')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate
    click = lambda sel: js('s=>document.querySelector(s).click()', sel)
    state = lambda: js('flightQA.state()')
    draw = lambda: js('shot(null,5)')
    text = lambda sel: js('s=>document.querySelector(s).textContent', sel)

    def step(seconds):
        for _ in range(round(seconds * 2)):
            js('flightQA.step(.5)')

    def press(panel, name, index=0):
        js("([p,t,i])=>[...document.querySelectorAll(p+' button')].filter(b=>b.textContent===t)[i].click()",
           [panel, name, index])

    def shot(name):
        draw()
        pg.screenshot(path=str(dist / f'{name}.jpg'))
        print('saved', name, flush=True)

    click('#toggle')
    parked = draw()['wing']['aircraft']

    # E-2D from every catapult: leaves the deck, never touches the water, gear up after it.
    for n in (1, 2, 3, 4):
        press('#catPick', str(n))
        press('#plane', 'E-2D')
        click('#launch')
        js('flightQA.seek(0)')
        s = state()
        assert s['mode'] == 'hawk' and s['guest']['type'] == 'E2D' and s['guest']['blurred'], s['guest']
        assert 'W1' in s['cleared'] and not js('flightQA.root.visible')
        assert s['parts'][f'deflector_{n}'] == 0
        low = 99
        for k in range(24):
            js('t=>flightQA.seek(t)', 11 + k / 4)
            low = min(low, state()['guest']['at'][1])
        assert low > 15, low
        js('flightQA.seek(9.4)')
        step(2.6)
        s = state()
        print('catapult', n, s['cleared'], 'lowest', round(low, 1), s['guest'])
        assert s['parts'][f'shuttle_{n}'] > 40 and s['guest']['taxi'] > .9, s
        if n == 2:
            shot('air-hawkeye')
        click('#explore')
        s = state()
        assert s['guest'] is None and s['parts'][f'shuttle_{n}'] == 0
        assert draw()['wing']['aircraft'] == parked
    press('#catPick', '2')

    # Both Seahawks: unfold, start, lift off straight up and leave to port.
    for name, kind in (('MH-60R', 'MH60R'), ('MH-60S', 'MH60S')):
        press('#plane', name)
        assert text('#launch') == 'Take off' and js("document.querySelector('#landing').disabled")
        click('#launch')
        at = {}
        for t in (-34, -10, 4, 10, 40):
            js('t=>flightQA.seek(t)', t)
            at[t] = state()['guest']
        assert not at[-34]['blurred'] and at[4]['blurred'] and at[4]['type'] == kind
        assert abs(at[4]['at'][0] - at[-34]['at'][0]) < 1 and at[4]['at'][1] - at[-34]['at'][1] > 1.5
        assert at[40]['at'][1] > 80 and at[40]['at'][2] < at[-34]['at'][2] - 60, at[40]
        js('flightQA.seek(0)')
        step(2)
        assert state()['guest']['taxi'] > .9
        shot('air-' + kind.lower())
        # In slow motion a picture catches single blades.
        press('#rates', '0.1×')
        js('flightQA.seek(4)')
        press('#rates', '1×')
        click('#explore')

    # The F/A-18F still launches and lands.
    press('#plane', 'F/A-18F')
    click('#launch')
    s = state()
    assert s['mode'] == 'launch' and s['guest'] is None and js('flightQA.root.visible')
    click('#landing')
    assert state()['mode'] == 'landing'
    click('#explore')

    # On deck: engines, lights and surfaces by hand, then everything as it was.
    press('#tabs', 'Aircraft')
    press('#others', 'Control')
    press('#others', 'Exterior lights')
    press('#others', 'Taxi light')
    press('#others', 'Start engines')
    js("()=>{for(const [n,v] of [['Rudders',1],['Gear retract',0],['Launch bar',1]]){const i=document.querySelector(`#others [aria-label='${n}']`);i.value=v;i.oninput()}}")
    step(12)
    h, = state()['hawkeyes']
    assert h['spool'] == 1 and h['blurred'] and h['lights'] and h['fold'] == 1, h
    assert draw()['wing']['aircraft'] == parked - 1
    shot('air-panel')
    press('#others', 'Release')
    assert not state()['hawkeyes'] and draw()['wing']['aircraft'] == parked

    # A folded Seahawk spreads its rotor before it turns, and folds only when it stands.
    press('#others', 'Start engines', 1)
    step(8)
    h, = state()['hawkeyes']
    assert h['type'] == 'MH60S' and h['spool'] == 0 and 0 < h['fold'] < 1, h
    step(22)
    h, = state()['hawkeyes']
    assert h['spool'] == 1 and h['fold'] == 0, h
    press('#others', 'Fold rotor')
    step(8)
    h, = state()['hawkeyes']
    assert h['fold'] == 0 and 0 < h['spool'] < 1, h
    step(45)
    assert not state()['hawkeyes'] and draw()['wing']['aircraft'] == parked, state()['hawkeyes']
    b.close()
assert not errors, errors
print('ok')
