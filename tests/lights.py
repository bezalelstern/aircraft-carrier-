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

    js('lightQA(2,0)'); js("shot('Deck',5)")
    lit = level(); r0, b0 = bright()
    assert all(v > .9 for k, v in lit.items() if k != 'lens_waveoff') and lit['lens_waveoff'] == 0, lit
    pg.screenshot(path=str(dist / 'lights-deck.jpg'))

    click('#floods'); draw(); r1, b1 = bright()                 # amber only
    assert level()['flood_blue'] == 0 and level()['flood_amber'] > .9
    click('#floods'); draw(); r2, b2 = bright()                 # blue only
    assert level()['flood_amber'] == 0 and r2 < r1 and level()['flood_blue'] > .9
    click('#floods'); draw(); r3, b3 = bright()                 # off
    print('red', r0, r1, r2, r3)
    assert r3 < r0 * .97
    click('#floods')
    click('#runway'); draw()
    assert level()['landing_center'] == level()['lens_datum'] == level()['drop_line'] == 0 and level()['deck_edge'] > .9
    click('#runway')
    click('#lamps'); click('#lamps'); draw()
    assert max(level().values()) == 0, 'off button'
    click('#lamps'); draw()
    assert level()['masthead'] > .9

    # A night landing. The controlled aircraft joins late and must be lit too.
    js("flightQA.start('landing');flightQA.choose('pilot')")
    for t in (3, 7, 9.5):
        js('t=>flightQA.seek(t)', t); draw(t)
        pg.screenshot(path=str(dist / f'lights-pilot-{t}.jpg')); print('pilot', t, flush=True)
    js("flightQA.start('launch')")
    js('flightQA.seek(6)'); draw(6)
    pg.screenshot(path=str(dist / 'lights-launch.jpg'))
    assert not errors, errors
    b.close()
    print('PASS')
