"""Run after node Ocean/experience.mjs. Exercises every control group and saves
screenshots with the panel on a desktop and a phone viewport."""
import os, sys
from pathlib import Path
from playwright.sync_api import sync_playwright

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
    pg.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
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

    # Lifts carry what stands on them.
    tab('Deck')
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

    # The detailed jet takes a parked aircraft's place.
    tab('Jet')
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
    shot('ui-jet-burner')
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
    pg.wait_for_function('document.querySelector("canvas").height===844')
    tab('Flight')
    shot('ui-phone-flight')
    click('#launch')
    js('flightQA.seek(10)')
    shot('ui-phone-launch')
    click('#explore')
    tab('Jet')
    click('#jetTake')
    shot('ui-phone-jet')
    pg.set_viewport_size(dict(width=844, height=390))
    pg.wait_for_function('document.querySelector("canvas").height===390')
    tab('Deck')
    shot('ui-landscape')
    assert not errors, errors
    b.close()
    print('PASS')
