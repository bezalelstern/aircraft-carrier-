"""Run after node Ocean/experience.mjs. Exercises every control group and saves
screenshots with the panel on a desktop and a phone viewport."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

# TEST_RATIO=0.4 draws fewer pixels and takes about half the time. The page is the same.
ratio = float(os.getenv('TEST_RATIO', '1'))
dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    # CI runners render in software and are slow, so they raise this.
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '90000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:320]))
    pg.on('console', lambda m: errors.append(m.text[:320]) if m.type == 'error' else None)
    pg.goto((dist / 'Ford-Experience.html').as_uri() + f'?qa&ratio={ratio}')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate
    click = lambda sel: js('s=>document.querySelector(s).click()', sel)
    state = lambda: js('flightQA.state()')
    step = lambda s: js('s=>flightQA.step(s)', s)
    draw = lambda: js('shot(null,5)')

    # Is the controlled jet or tractor near the middle of the picture?
    def framed():
        x, y = js('flightQA.screen()')
        print('subject on screen', round(x, 2), round(y, 2))
        return abs(x) < .35 and abs(y) < .6

    def tab(name):
        js("n=>{const t=[...document.querySelectorAll('#tabs button')].find(b=>b.textContent===n);"
           "if(t.getAttribute('aria-selected')!=='true'||document.querySelector('#ops.min'))t.click()}", name)

    def press(panel, text, index=0):
        js("([p,t,i])=>[...document.querySelectorAll(p+' button')].filter(b=>b.textContent===t)[i].click()",
           [panel, text, index])

    def shot(name):
        draw()
        pg.screenshot(path=str(dist / f'{name}.jpg'))
        print('saved', name, flush=True)

    click('#toggle')
    shot('ui-flight')

    # Every catapult launches from its own shuttle and leaves the others alone.
    for n in (1, 2, 3, 4):
        press('#catPick', str(n))
        click('#launch')
        js('flightQA.seek(11)')
        s = state()
        print('catapult', n, s['slide'], js("document.querySelector('#catNote').textContent"), draw()['jets'])
        assert s['slide'] > 1
        assert all(s['parts'][f'shuttle_{k}'] == 0 for k in (1, 2, 3, 4) if k != n)
        if n in (1, 4):
            shot(f'ui-catapult{n}')
        click('#explore')
        s = state()
        assert s['parts'][f'shuttle_{n}'] == 0 and s['parts']['deflector_2'] == 50, s['parts']

    # Conditions reach the flight model.
    click('#landing')
    seen = []
    for aim in (-12, 0, 10, 22):
        js("v=>{const i=document.querySelector('[aria-label=Touchdown]');i.value=v;i.oninput();i.onchange()}", aim)
        seen.append(js("document.querySelector('#result').textContent"))
    print(seen)
    assert 'wire 1' in seen[0] and 'wire 2' in seen[1] and 'wire 3' in seen[2] and 'Bolter' in seen[3]
    js('flightQA.seek(16)')
    shot('ui-bolter')
    click('#explore')

    # A wave-off turns the lamps red, takes the jet around and can be rewound.
    click('#landing')
    js("v=>{const i=document.querySelector('[aria-label=Touchdown]');i.value=v;i.oninput();i.onchange()}", 0)
    js('flightQA.seek(10)')
    shot('ui-ball')
    before = state()
    click('#waveOff')
    assert max(abs(a - b) for a, b in zip(state()['jet'], before['jet'])) < 1e-6, 'the jet jumps'
    js('flightQA.seek(10.62)')
    draw()
    s, lamps = state(), js('lampQA.levels()')
    assert s['aid']['wave'] and s['aid']['red'], s['aid']
    assert lamps['lens_waveoff'] > 0 and lamps['lens_datum'] == 0 and lamps['lens_ball'] > 0, lamps
    assert 'waved off' in js("document.querySelector('#result').textContent")
    shot('ui-waveoff')
    js('flightQA.seek(20)')
    s = state()
    assert all(s['parts'][f'wire_{k}'] == 0 for k in (1, 2, 3)) and s['jet'][1] > 60, s
    js('flightQA.seek(9)')
    assert not state()['aid']['wave']
    click('#nextPass')
    js('flightQA.seek(15)')
    assert sum(state()['parts'][f'wire_{k}'] > 0 for k in (1, 2, 3)) == 1
    click('#explore')

    # The approach light is amber in the air and off on deck. The burner is lit off the catapult.
    click('#landing')
    js("v=>{const i=document.querySelector('[aria-label=Touchdown]');i.value=v;i.oninput();i.onchange()}", 0)
    js('flightQA.seek(6)')
    step(.5)
    assert state()['signal'] == 'onspeed', state()['signal']
    js('flightQA.seek(16)')
    step(.5)
    assert state()['signal'] is None
    click('#explore')

    # Lifts carry what stands on them.
    tab('Ship')
    click('#liftsDown')
    step(16)
    s = state()
    assert all(abs(v - 10.52) < .01 for k, v in s['parts'].items() if k.startswith('lift_')), s['parts']
    press('#lifts', 'Look', 2)
    shot('ui-lifts')
    click('#liftsUp')
    step(16)
    assert all(v == 0 for k, v in state()['parts'].items() if k.startswith('lift_'))
    press('#cats', 'Shoot', 2)
    for _ in range(12):
        step(.5)
        js('new Promise(r=>setTimeout(r,0))')
    s = state()
    print('shot 3', s['parts'])
    assert s['parts']['shuttle_3'] > 20
    for _ in range(50):
        step(.5)
        js('new Promise(r=>setTimeout(r,0))')
    s = state()
    assert s['parts']['shuttle_3'] == 0 and s['parts']['deflector_3'] == 0, s['parts']

    # Recovery gear by hand. A flight puts it back.
    press('#recovery', 'Raise')
    step(9)
    press('#recovery', 'Pull out', 1)
    step(4)
    s = state()['parts']
    assert s['barricade'] == 88 and s['wire_2'] == 105 and s['wire_1'] == 0, s
    shot('ui-recovery')
    click('#landing')
    js('flightQA.seek(8)')
    s = state()['parts']
    assert s['barricade'] == 0 and s['wire_2'] == 0, s
    click('#explore')

    # A Hawkeye spreads its wings where there is room and parks again after folding.
    tab('Aircraft')
    planes = draw()['wing']['aircraft']
    press('#others', 'Spread wings')
    step(15)
    h = state()['hawkeyes']
    print('hawkeye', h, js("document.querySelector('#otherNote').textContent"))
    assert len(h) == 1 and h[0]['fold'] == 0 and draw()['wing']['aircraft'] == planes - 1
    shot('ui-hawkeye')
    press('#others', 'Fold wings')
    step(15)
    assert not state()['hawkeyes'] and draw()['wing']['aircraft'] == planes

    # The detailed jet takes a parked aircraft's place.
    tab('Aircraft')
    before = draw()['jets']['aircraft']
    click('#jetTake')
    assert draw()['jets']['aircraft'] == before - 1
    press('#presets', 'Ready to launch')
    step(10)
    v = state()['manual']
    assert v['wing_fold'] == 0 and abs(v['flaps'] - .62) < 1e-6, v
    click('#jetLights')
    draw()
    assert framed(), state()
    shot('ui-jet')
    js("const i=document.querySelector('[aria-label=Afterburner]');i.value=1;i.oninput()")
    step(2)
    assert state()['burner'] == dict(lit=1, plumes=2), state()['burner']
    shot('ui-jet-burner')
    # Light circuits and the approach light by hand.
    click('#jetLights')
    press('#jetGroups', 'Strobe')
    js("const i=document.querySelector('#jetIndexer');i.value='slow';i.onchange({target:i})")
    step(.5)
    assert state()['signal'] == 'slow'
    click('#jetTake')
    assert draw()['jets']['aircraft'] == before and state()['manual'] is None

    # Driving.
    tab('Tractors')
    js("const s=document.querySelector('#tug');s.value='Tractor_T1';s.onchange({target:s})")
    start = state()['tug']
    pg.keyboard.down('w')
    step(2)
    pg.keyboard.down('a')
    step(2)
    pg.keyboard.up('a')
    pg.keyboard.up('w')
    step(2)
    end = state()['tug']
    print('tug', start, end)
    assert abs(end['x'] - start['x']) + abs(end['z'] - start['z']) > 2
    draw()
    assert framed(), state()
    shot('ui-tractor')
    click('#tugAll')
    step(.1)
    assert state()['tug'] is None

    # Towing: a tractor drives to a parked jet, takes the bar and moves it.
    spot = lambda n: js("s=>{const e=document.querySelector('#towSpot');e.value=s;e.onchange()}", n)
    total = draw()['jets']['aircraft']
    spot('D3')
    click('#towGo')
    text = js("document.querySelector('#towNote').textContent")
    print(text)
    assert state()['tow'] is None and 'in front of the nose' in text
    spot('C2')
    click('#towGo')
    assert state()['tow']['state'] == 'coming'
    step(2)
    click('#towGo')
    assert state()['tow'] is None
    click('#towGo')
    for _ in range(300):
        step(.5)
        if state()['tow']['state'] != 'coming':
            break
    step(2)
    at = state()['tow']
    assert at['state'] == 'hooked' and state()['taxi'] == 0, at
    assert draw()['jets']['aircraft'] == total - 1
    pg.keyboard.down('w')
    step(8)
    assert state()['taxi'] == 0, 'the taxi light burns on deck'
    pg.keyboard.down('d')
    step(6)
    draw()
    assert framed(), state()
    shot('ui-tow')
    pg.keyboard.up('d')
    pg.keyboard.up('w')
    step(4)
    now = state()['tow']
    print('towed', at, now, state()['tug']['note'])
    assert abs(now['x'] - at['x']) + abs(now['z'] - at['z']) > 10 and abs(now['heading'] - at['heading']) > 10
    assert state()['taxi'] == 0
    # The sliders work on the towed aircraft too.
    tab('Aircraft')
    js("const s=document.querySelector('#jetSpot');s.value='C2'")
    click('#jetTake')
    assert state()['tow']['state'] == 'hooked' and state()['manual']
    press('#presets', 'Pilot boarding')
    step(5)
    assert state()['manual']['canopy'] == 1
    click('#jetTake')
    assert state()['tow']['state'] == 'hooked'
    tab('Tractors')
    click('#towGo')
    step(4)
    assert state()['tow'] is None and state()['manual'] is None
    assert draw()['jets']['aircraft'] == total
    # It stays where it was left, and can be fetched from there.
    click('#towGo')
    again = state()['tow']
    assert abs(again['x'] - now['x']) < .01 and abs(again['z'] - now['z']) < .01, again
    click('#towSkip')
    step(2)
    assert state()['tow']['state'] == 'hooked'
    # A launch clears the deck of towing.
    click('#launch')
    assert state()['tow'] is None
    js('flightQA.seek(11.5)')
    step(.5)
    assert state()['taxi'] == 0, state()
    js('flightQA.seek(20)')
    step(1)
    assert state()['taxi'] == 0, state()
    click('#explore')
    assert draw()['jets']['aircraft'] == total and js("document.querySelector('#towBack').hidden")
    click('#tugAll')

    tab('Scene')
    click('[data-deck=parked]')
    assert draw()['jets']['aircraft'] == 34
    click('[data-deck=none]')
    assert draw()['jets']['aircraft'] == 0
    click('[data-deck=flight]')
    assert draw()['jets']['aircraft'] == 24
    shot('ui-scene')

    # Night and the mesh view switch on from the panel and switch back.
    pressed = lambda sel: js('s=>document.querySelector(s).getAttribute("aria-pressed")', sel) == 'true'
    click('#night')
    assert pressed('#night') and not pressed('#sunset')
    js('lightQA(2,0)')
    shot('ui-night')
    click('#mesh')
    assert pressed('#mesh') and draw()['mesh']
    shot('ui-mesh')
    click('#through')
    assert pressed('#through') and draw()['mesh']
    click('#solid')
    assert pressed('#solid') and not draw()['mesh']
    click('#sunset')
    js('lightQA(1,0)')

    pg.set_viewport_size(dict(width=390, height=844))
    pg.wait_for_function(f'Math.abs(document.querySelector("canvas").height-{844 * ratio})<=1')
    tab('Fly')
    shot('ui-phone-flight')
    click('#launch')
    js('flightQA.seek(10)')
    shot('ui-phone-launch')
    click('#explore')
    tab('Aircraft')
    click('#jetTake')
    shot('ui-phone-jet')
    click('#jetTake')
    tab('Tractors')
    js("s=>{const e=document.querySelector('#towSpot');e.value=s;e.onchange()}", 'H3')
    click('#towGo')
    click('#towSkip')
    step(2)
    pg.keyboard.down('w')
    step(4)
    pg.keyboard.up('w')
    draw()
    assert framed(), state()
    shot('ui-phone-tow')
    click('#tugAll')
    pg.set_viewport_size(dict(width=844, height=390))
    pg.wait_for_function(f'Math.abs(document.querySelector("canvas").height-{390 * ratio})<=1')
    tab('Ship')
    shot('ui-landscape')
    assert not errors, errors
    b.close()
    print('PASS')
