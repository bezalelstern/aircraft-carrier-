"""Run after node Ocean/experience.mjs. Ship lights by day and night, their
controls, and a night landing seen from the cockpit."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 960, 'height': 540})
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '120000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:400]))
    pg.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' else None)
    pg.goto((dist / 'Ford-Experience.html').as_uri() + '?qa&time=day')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate
    click = lambda s: js('s=>document.querySelector(s).click()', s)
    draw = lambda t=5: js('t=>shot(null,t)', t)
    level = lambda: js('lampQA.levels()')
    bright = lambda: js("""()=>{const c=document.querySelector('canvas'),d=document.createElement('canvas');d.width=96;d.height=54;
      const x=d.getContext('2d');x.drawImage(c,0,0,96,54);const a=x.getImageData(0,0,96,54).data;let r=0,b=0;
      for(let i=0;i<a.length;i+=4){r+=a[i];b+=a[i+2]}return [r/5184,b/5184]}""")

    js("shot('Deck',5)")
    assert max(level().values()) == 0, 'lights are on by day'

    # At night without a landing: the landing area is closed and dark, and so are parked aircraft.
    landing = {'landing_center', 'landing_edge', 'landing_ramp', 'drop_line', 'lens_datum', 'lens_ball'}
    js('lightQA(2,0)'); js("shot('Deck',5)"); js('flightQA.step(.05)'); draw()
    now = level()
    assert all((v == 0) == (k in landing or k in ('lens_waveoff', 'lens_cut')) for k, v in now.items()), now
    pg.screenshot(path=str(dist / 'lights-closed.jpg'))
    js("[...document.querySelectorAll('[data-model=ship] .seg button')].find(b=>b.textContent==='On').click()"); draw()
    lit = level(); r0, b0 = bright()
    assert all(v > .9 for k, v in lit.items() if k not in ('lens_waveoff', 'lens_cut')) and lit['lens_waveoff'] == lit['lens_cut'] == 0, lit
    pg.screenshot(path=str(dist / 'lights-deck.jpg'))

    # Every lamp of the deck has a body. One on a lift goes down with it, and its glow too.
    assert js('lampQA.bodies') == dict(flush=14, aft=57, edge=66, can=19, bar=13)
    ride = lambda: js("""()=>{const m=flightQA.app.model,f=m.getObjectByName('LampFittings'),g=m.getObjectByName('ShipLights').geometry.attributes.position;
      const e=f.children.filter(o=>o.count===66)[0].instanceMatrix.array;return [e[46*16+13],g.getY(46),e[13],g.getY(0)]}""")
    up = ride()
    js("flightQA.app.machinery.set('lift_starboard_forward',10)"); draw()
    fallen = ride()
    assert abs(up[0] - fallen[0] - 10) < .01 and abs(up[1] - fallen[1] - 10) < .01 and up[2:] == fallen[2:], (up, fallen)
    js("flightQA.app.machinery.set('lift_starboard_forward',0)"); draw()
    assert max(abs(a - b) for a, b in zip(up, ride())) < 1e-4

    # Each model has a switch of its own, and each circuit too.
    mode = lambda model, m: (js("([k,m])=>[...document.querySelectorAll(`[data-model=${k}] .seg button`)].find(b=>b.textContent===m).click()", [model, m]), draw())
    circuit = lambda model, name: (js("([k,n])=>[...document.querySelectorAll(`[data-model=${k}] .circuits button`)].find(b=>b.textContent===n).click()", [model, name]), draw())
    lamps = lambda: js('flightQA.state().lamps')
    text = lambda model: js("k=>document.querySelector(`[data-model=${k}] small`).textContent", model)
    circuit('ship', 'Cyan floodlights'); r1, b1 = bright()
    assert level()['flood_blue'] == 0 and level()['flood_amber'] > .9 and '1 circuit off' in text('ship')
    circuit('ship', 'Cyan floodlights'); circuit('ship', 'Amber floodlights'); r2, b2 = bright()
    assert level()['flood_amber'] == 0 and r2 < r1 and level()['flood_blue'] > .9
    circuit('ship', 'Cyan floodlights'); r3, b3 = bright()
    print('red', r0, r1, r2, r3)
    assert r3 < r0 * .97
    circuit('ship', 'Cyan floodlights'); circuit('ship', 'Amber floodlights')
    for name, groups in {'Navigation': ['masthead', 'side_port', 'side_starboard', 'stern', 'mast_red'], 'Deck edge': ['deck_edge'],
                         'Landing area': ['landing_center', 'landing_edge', 'landing_ramp', 'drop_line'],
                         'Landing aid': ['lens_datum', 'lens_ball'], 'Foul line and island': ['deck_status', 'island_status']}.items():
        circuit('ship', name)
        dark = {k for k, v in level().items() if v == 0} - {'lens_waveoff', 'lens_cut'}
        assert dark == set(groups), (name, dark)
        circuit('ship', name)
    mode('ship', 'Off')
    assert max(level().values()) == 0 and text('ship') == 'Off'
    assert lamps()['F18F']['level'] == 1, 'the ship switches the aircraft off'
    mode('ship', 'On')
    for model in ('F18F', 'E2D', 'MH60R', 'MH60S'):
        mode(model, 'Off')
        now = lamps()
        assert now[model]['level'] == 0 and now['ship']['level'] == 1, now
        mode(model, 'Auto')
    # The lamps that were not in the scene before.
    assert js('flightQA.state().deckLamps') == dict(tractors=0, searchlight=0)
    mode('tractors', 'On')
    js('flightQA.step(.05)')
    assert js('flightQA.state().deckLamps')['tractors'] == 9
    circuit('ship', 'Searchlight')
    js('flightQA.step(.05)')
    assert js('flightQA.state().deckLamps')['searchlight'] == 1
    circuit('ship', 'Searchlight'); mode('tractors', 'Off')
    # By day everything can be switched on at once, and goes back to automatic.
    js('lightQA(0,0)')
    whole = lambda m: (js("m=>[...document.querySelectorAll('#lightsAll button')].find(b=>b.textContent===m).click()", m), draw(), js('flightQA.step(.05)'))
    whole('On')
    assert all(s['level'] == 1 for s in lamps().values()) and level()['masthead'] > .3
    whole('Auto')
    assert all(s['level'] == 0 for s in lamps().values()) and max(level().values()) == 0
    js('lightQA(2,0)'); draw()

    # Lit from the salute to the wire. The approach light flashes only with the hook up.
    state = lambda: js('flightQA.state()')
    js("flightQA.start('launch')")
    at = {}
    for t in (3, 8, 10):
        js('t=>flightQA.seek(t)', t); js('flightQA.step(.05)'); at[t] = state()['shows']
    assert at == {3: False, 8: False, 10: True}, at
    assert level()['landing_center'] == 0
    for name in ('F/A-18F', 'E-2D'):
        js("n=>[...document.querySelectorAll('#plane button')].find(b=>b.textContent===n).click()", name); js("document.querySelector('#landing').click()")
        td = js('flightQA.td()')
        js('t=>flightQA.seek(t)', td - 4); js('flightQA.step(.2)'); draw()
        s = state()
        assert s['signal'] and s['shows'] and level()['landing_center'] > .9, (name, s['signal'])
        js('t=>flightQA.seek(t)', td + 9); js('flightQA.step(.5)'); draw()
        s = state()
        assert not s['signal'] and not s['shows'], name
        # Waved off: six seconds later the hook goes up and the light flashes.
        js('t=>flightQA.seek(t)', td - 5); js("document.querySelector('#waveOff').click()")
        seen = []
        for k in range(28):
            js('t=>flightQA.seek(t)', td + 4 + k * .15); js('flightQA.step(.15)'); seen.append(bool(state()['signal']))
        print(name, 'after the wave-off', seen)
        assert True in seen and False in seen, seen
    # The white strobe burns in the daytime approach, not at night.
    js("n=>[...document.querySelectorAll('#plane button')].find(b=>b.textContent===n).click()", 'F/A-18F')
    for hour, wanted in ((0, True), (2, False)):
        js('h=>lightQA(h,0)', hour); draw(); js("document.querySelector('#landing').click()")
        flashes = []
        for k in range(12):
            js('t=>flightQA.seek(t)', 3 + k * .1); js('flightQA.step(.05)'); flashes.append(state()['identified'])
        assert (True in flashes) == wanted, (hour, flashes)

    # A night landing. The controlled aircraft joins late and must be lit too.
    js("flightQA.start('landing');flightQA.choose('pilot')")
    for t in (3, 7, 9.5):
        js('t=>flightQA.seek(t)', t); draw(t)
        # The lens shows the pilot what the flight model says, within one cell of 0.14 degrees.
        # Far out the beam is held still over the sea, so world height counts. See Ocean/landing-aid-plan.js.
        seen, said = js("""()=>{const {model,cam}=flightQA.app,l=model.localToWorld(cam.position.clone().set(158.5,19.295,-41.8)),p=cam.position;
          const far=Math.hypot(p.x-l.x,p.z-l.z),k=Math.min(1,Math.max(0,(far-20)/100)),still=k*k*(3-2*k);
          return [Math.atan2((p.y-l.y)*(1-still)+(p.y-19.295)*still,far)*180/Math.PI-3.5,flightQA.state().ball]}""")
        print('ball', t, round(seen, 3), round(said, 3))
        assert abs(seen - said) < .14, (t, seen, said)
        pg.screenshot(path=str(dist / f'lights-pilot-{t}.jpg')); print('pilot', t, flush=True)
    js("flightQA.start('launch')")
    js('flightQA.seek(10)'); draw(10)
    pg.screenshot(path=str(dist / 'lights-launch.jpg'))
    assert not errors, errors
    b.close()
    print('PASS')
