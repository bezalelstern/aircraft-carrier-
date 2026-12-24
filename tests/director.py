"""Exercise the integrated director, replay and E04 wires after building the viewer."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 800, 'height': 450})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '120000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    page.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    result = page.evaluate("""() => {
      const qa = flightQA, $ = id => document.getElementById(id)
      const check = (ok, msg) => { if (!ok) throw Error(msg) }
      const at = t => { qa.seek(t); return qa.state() }
      qa.start('launch')
      check(at(-6).active === 'signal' && at(0).active === 'marshal' && at(8.8).active === 'officer', 'launch shots')
      $('take').click()
      check(at(-6).active === 'marshal', 'alternate opening')
      $('take').click()
      qa.start('landing')
      check(at(8).active === 'pilot', 'approach')
      const manual = Array.from($('framing').options, o => o.value).filter(k => k !== 'director')
      check(manual.length === 27, 'camera count')
      for(const key of manual){
        qa.choose(key)
        const s = qa.state()
        check(s.active === key && s.eye.every(Number.isFinite), key)
      }
      $('pilot').click()
      $('saveLens').click()
      $('director').click()
      $('recall').click()
      check(qa.state().view === 'pilot', 'recall')
      $('director').click()
      $('nextFrame').click()
      check(Math.abs(qa.state().t - 8 - 1/30) < 1e-7, 'next frame')
      $('backFrame').click()
      check(qa.state().t === 8 && $('pause').textContent === 'Play', 'back frame')
      $('rates').firstElementChild.click()
      check(qa.state().rate === 0.1, 'slow playback')
      qa.step(0.5)
      check(Math.abs(qa.state().t - 8.05) < 1e-7, 'slow step')
      for (const [aim,wire] of [[-12,1],[10,3],[22,0],[0,2]]) {
        const i = document.querySelector('[aria-label=Touchdown]')
        i.value=aim; i.oninput(); i.onchange()
        const a = at(15), before = at(8), b = at(15)
        for (const n of [1,2,3]){
          const key = 'wire_'+n
          check(before.parts[key] === 0, 'rewind '+key)
          check((a.parts[key] > 0) === (wire === n), 'catch '+key)
          check(a.parts[key] === b.parts[key], 'repeat '+key)
        }
        check(a.active === b.active && a.eye.every((v,j)=>Math.abs(v-b.eye[j])<1e-6), 'repeat camera')
      }
      return manual.length
    }""")
    print('Checked', result, 'cameras, both cuts, replay and all four landing outcomes')
    with page.expect_download() as pending:
        page.evaluate("flightQA.seek(8); document.getElementById('photo').click(); shot(null,12)")
    png = pending.value.path().read_bytes()
    assert png.startswith(b'\x89PNG') and len(png) > 10000
    page.evaluate('flightQA.stop()')
    assert page.evaluate('flightQA.state().parts.wire_2') == 0
    assert not errors, errors
    browser.close()
    print('PASS')
