"""The quality button in the integrated viewer: each choice reaches the scene and is remembered."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

page = Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html'
wait = int(os.environ.get('TEST_TIMEOUT_MS', 120000))
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.environ.get('CHROMIUM'),
        args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'],
    )
    c = b.new_context(viewport={'width': 390, 'height': 700})

    def load(query=''):
        g = c.new_page()
        g.set_default_timeout(wait)
        g.on('pageerror', lambda e: errors.append(str(e)))
        g.goto(page.as_uri() + query)
        g.wait_for_function("!document.querySelector('#load')", timeout=wait)
        return g

    state = "() => [document.getElementById('quality-open').textContent, document.getElementById('quality').value]"
    pick = "q => document.querySelector(`[data-quality='${q}']`).click()"

    # Exact counts need the test mode, which never reads or writes a saved choice.
    g = load('?qa&deck=flight&time=sunset')
    g.evaluate("() => document.getElementById('quality-open').click()")
    draw = """() => {
      let r, n = 0
      for (let i = 0; i < 6; i++) {
        r = shot('Golden', 5 + i * .05)
        n += parseFloat(document.getElementById('quality-info').textContent) / 6
      }
      return [n, r.jets.near, r.jets.aircraft]
    }"""
    count = {}
    for q in ('light', 'medium', 'high'):
        g.evaluate(pick, 'both ' + q)
        count[q] = g.evaluate(draw)
        assert g.evaluate(state)[0] == 'Quality: ' + q.capitalize()
    print(count)
    assert count['light'][0] < 0.85 * count['medium'][0] and count['medium'][0] < 0.9 * count['high'][0]
    assert count['light'][1] == 0 and count['high'][1] == count['high'][2] > 0
    g.close()

    g = load()
    assert g.evaluate(state)[0] == 'Quality: Medium'
    g.evaluate(pick, 'both light')
    g.evaluate(pick, 'models high')
    assert g.evaluate(state) == ['Quality: High models, light scene', 'mobile']
    g.close()
    g = load()
    assert g.evaluate(state) == ['Quality: High models, light scene', 'mobile'], 'the choice was not kept'
    b.close()
assert not errors, errors
print('PASS')
