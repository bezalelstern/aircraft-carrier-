"""Run after node Ocean/experience.mjs. The E-2D and MH-60: take-offs and landings, their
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
            js('t=>flightQA.seek(t)', 14.3 + k / 4)
            low = min(low, state()['guest']['at'][1])
        assert low > 15, low
        js('flightQA.seek(12.7)')
        step(2.6)
        s = state()
        print('catapult', n, s['cleared'], 'lowest', round(low, 1), s['guest'])
        assert s['parts'][f'shuttle_{n}'] > 40 and s['guest']['taxi'] == 0, s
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
        assert text('#launch') == 'Take off'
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

    # The E-2D lands: the hook takes a wire, the aircraft stops, the hook goes up, the wings fold.
    press('#plane', 'E-2D')
    click('#landing')
    s = state()
    assert s['mode'] == 'trap' and s['guest']['type'] == 'E2D' and 'W1' in s['cleared'], s
    assert not js("document.querySelector('#lso').hidden")
    js('flightQA.seek(12.5)')
    p = state()['guest']['pose']
    assert p['hook'] == 1 and p['strut'] == 1 and p['flaps'] == 1 and p['gear'] == 0, p
    js('flightQA.seek(14)')
    s = state()
    assert max(s['parts'][f'wire_{k}'] for k in (1, 2, 3)) > 20, s['parts']
    shot('air-hawkeye-trap')
    js('flightQA.seek(36)')
    s = state()
    p = s['guest']['pose']
    assert p['hook'] == 0 and p['wing_fold'] > .99 and abs(p['strut']) < .1 and s['guest']['at'][0] < 60, p
    print('E-2D', text('#result'))
    # Touch down late: it bolters and climbs away. A wave-off never touches the deck.
    js("()=>{const i=document.querySelector(`#conditions [aria-label='Touchdown']`);i.value=25;i.oninput();i.onchange()}")
    assert 'Bolter' in text('#result')
    js('flightQA.seek(28)')
    assert state()['guest']['at'][1] > 60
    js("()=>{const i=document.querySelector(`#conditions [aria-label='Touchdown']`);i.value=0;i.oninput();i.onchange()}")
    js('flightQA.seek(6)')
    click('#waveOff')
    assert 'waved off, your signal' in text('#result')
    low = 99
    for k in range(20):
        js('t=>flightQA.seek(t)', 6 + k)
        low = min(low, state()['guest']['at'][1])
    assert low > 24, low
    click('#explore')
    assert draw()['wing']['aircraft'] == parked

    # Both Seahawks land on their spots, stop the rotor and fold. The port antennas make way.
    up = {k: state()['parts'][k] for k in ('whip_aft', 'whip_forward')}
    for name, kind in (('MH-60R', 'MH60R'), ('MH-60S', 'MH60S')):
        press('#plane', name)
        click('#landing')
        at = {}
        for t in (-57, -20, -9, 1, 37):
            js('t=>flightQA.seek(t)', t)
            at[t] = state()['guest']
        assert state()['mode'] == 'touch' and state()['parts']['whip_aft'] > 80
        assert at[-57]['at'][1] > 45 and at[-57]['at'][0] < at[1]['at'][0] - 400, at
        assert at[-20]['at'][2] < at[1]['at'][2] - 10 and at[-9]['at'][1] - at[1]['at'][1] > 3
        assert at[-9]['blurred'] and at[-57]['pose']['stabilator'] < .3 < at[-9]['pose']['stabilator']
        assert not at[37]['blurred'] and at[37]['pose']['rotor_fold'] == 1
        assert max(abs(a - b) for a, b in zip(at[37]['at'], at[1]['at'])) < 1.5
        js('flightQA.seek(-14)')
        shot('air-' + kind.lower() + '-landing')
        click('#explore')
        s = state()
        assert all(s['parts'][k] == up[k] for k in up)
        assert draw()['wing']['aircraft'] == parked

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
    js("()=>{for(const [n,v] of [['Rudders',1],['Elevators',1],['Tail hook',1],['Gear retract',0],['Launch bar',1]]){const i=document.querySelector(`#others [aria-label='${n}']`);i.value=v;i.oninput()}}")
    step(12)
    h, = state()['hawkeyes']
    assert h['spool'] == 1 and h['blurred'] and h['lights'] and h['fold'] == 1, h
    assert h['pose']['hook'] == 1 and h['pose']['pitch'] == 1, h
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
