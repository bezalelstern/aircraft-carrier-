"""The benchmark runs every scenario and reports. Software WebGL, so only the report is checked, not the times.
Run after node Ocean/experience.mjs."""
import json, os
from pathlib import Path
from playwright.sync_api import sync_playwright

page = Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html'
wait = int(os.environ.get('TEST_TIMEOUT_MS', 90000))
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(
        executable_path=os.environ.get('CHROMIUM'),
        args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--disable-dev-shm-usage', '--ignore-gpu-blocklist'],
    )
    g = b.new_page(viewport={'width': 900, 'height': 600})
    g.set_default_timeout(wait)
    g.on('pageerror', lambda e: errors.append(str(e)[:300]))
    g.on('console', lambda m: errors.append(m.text[:300]) if m.type in ('error', 'warning') and 'benchmark' in m.text else None)
    g.goto(page.as_uri() + '?bench&warm=0&secs=0&frames=1&size=160x90&levels=medium')
    g.wait_for_selector('#benchCopy', timeout=wait * 15)
    r = json.loads(g.input_value('#bench textarea'))
    for s in r['scenarios']:
        print(s['id'], s['quality'], s['frames'], s['ms']['median'], round(s['triangles'] / 1e6, 2), s['calls'], s['textures'], flush=True)
    assert not errors and not r['errors'], (errors, r['errors'])
    runs = [(s['id'], s['quality'], s['again']) for s in r['scenarios']]
    assert len(runs) == 10 and len(set(runs)) == 10, runs
    assert all(s['valid'] and s['frames'] >= 1 and s['triangles'] > 1e5 and s['calls'] > 20 for s in r['scenarios'])
    assert r['software'] and r['size'] == [160, 90] and not r['stopped'] and r['loadSeconds'] > 0
    assert g.evaluate("[document.querySelector('canvas').width, document.querySelector('canvas').height]") == [160, 90]
    if os.environ.get('SHOT'):
        g.screenshot(path=os.environ['SHOT'])
    g.close()
    # The button in the panel, and Stop. A small picture: without a graphics card one full-size picture
    # takes so long that the click on Stop does not get through.
    g = b.new_page(viewport={'width': 900, 'height': 600})
    g.set_default_timeout(wait)
    g.on('pageerror', lambda e: errors.append(str(e)[:300]))
    g.goto(page.as_uri() + '?size=160x90')
    g.wait_for_function("!document.querySelector('#load')")
    # From the living deck, which runs when the page opens: it has to stop first.
    g.evaluate("document.querySelector('#benchRun').click()")
    g.click('#benchStop')
    g.wait_for_selector('#benchCopy')
    assert json.loads(g.input_value('#bench textarea'))['stopped']
    g.close()
    g = b.new_page(viewport={'width': 900, 'height': 600})
    g.set_default_timeout(wait * 5)
    g.on('pageerror', lambda e: errors.append(str(e)[:300]))
    g.goto(page.as_uri() + '?warm=0&secs=0&size=160x90&only=ship&levels=medium')
    g.wait_for_function("!document.querySelector('#load')")
    g.wait_for_timeout(3000)
    g.evaluate("document.querySelector('#benchRun').click()")
    g.wait_for_selector('#benchCopy')
    runs = json.loads(g.input_value('#bench textarea'))['scenarios']
    # The first scenario and its repeat show the same picture, although the living deck ran before.
    calls = [s['calls'] for s in runs]
    assert len(calls) == 2, runs
    assert abs(calls[0] - calls[1]) <= 0.1 * calls[1], calls
    b.close()
assert not errors, errors
print('PASS')
