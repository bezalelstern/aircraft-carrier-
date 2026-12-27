"""Weapons, carts and holdback bars. Run after node Ocean/experience.mjs.
Loads follow the aircraft number and the panel, carts keep clear of aircraft and of each other,
and the bar holds the nose gear from the hook-up until the catapult pulls."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 640, 'height': 360})
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '300000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:400]))
    pg.on('console', lambda m: errors.append(m.text[:600]) if m.type == 'error' else None)
    pg.goto((Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html').as_uri() + '?qa&ratio=1')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate

    # What hangs on the rigged jet for a number and a choice in the panel.
    seen = """() => { const { jet, weapons } = flightQA.app, out = new Set()
      weapons.crafts[0].root.traverse(o => { if (/^Load_(?!bare)/.test(o.name) && o.visible) out.add(o.name.split('_')[1]) }); return [...out] }"""
    choose = "t => [...document.querySelectorAll('#loads button')].find(b => b.textContent === t).click()"
    for number, load in [('202', ['gbu12']), ('201', ['gbu38']), ('203', ['air']), ('200', ['tips']), ('204', [])]:
        js('n => flightQA.app.jet.number(n)', number)
        assert js(seen) == load, (number, js(seen))
    js(choose, 'None')
    js("flightQA.app.jet.number('202')")
    assert js(seen) == []
    js(choose, 'All armed')
    js("flightQA.app.jet.number('204')")
    assert js(seen) == ['gbu12']
    js(choose, 'Mixed')
    parked = js("() => { shot(null, 5); let n = 0; flightQA.app.weapons.group.traverse(o => { if (o.isInstancedMesh && o.name !== 'Parked_bare') n += o.count }); return [n, flightQA.app.fleet.rows().filter(r => +r.modex % 5 < 4).length] }")
    print('parked aircraft with a load', parked)
    assert parked[0] and parked[0] <= parked[1]
    assert js('flightQA.app.weapons.crafts.length') > 1, 'the doubles of the living deck carry nothing'

    # Carts: a tractor sees them, nothing stands in them.
    touching = js("""() => { const { links } = flightQA.app, all = links.obstacles.around({ part: 'low' }), carts = all.filter(o => /^weapons cart/.test(o.label)), bad = []
      const corners = b => [[1,1],[1,-1],[-1,-1],[-1,1]].map(([i,j]) => [b.x + b.c*b.a*i - b.s*b.b*j, b.z + b.s*b.a*i + b.c*b.b*j])
      const apart = (p, q) => [p, q].some(b => [[b.c, b.s], [-b.s, b.c]].some(([u, v]) => { const f = r => corners(r).map(([x, z]) => x*u + z*v), P = f(p), Q = f(q); return Math.max(...P) < Math.min(...Q) || Math.max(...Q) < Math.min(...P) }))
      for (const c of carts) for (const o of all) if (o !== c && c.boxes.some(a => o.boxes.some(d => !apart(a, d)))) bad.push(c.label + ' and ' + o.label)
      return [carts.length, bad, all.filter(o => /613|600/.test(o.label)).map(o => [o.label, o.boxes.map(b => [b.x, b.z, b.a, b.b, b.c].map(v => +v.toFixed(2)))])] }""")
    print('carts', touching)
    assert touching[0] == 7 and not touching[1], touching

    # The bar.
    js("flightQA.start('launch')")
    bar = "(() => { const b = flightQA.app.weapons.bars[flightQA.app.flight.catapult() - 1]; return [flightQA.state().t, b.lift, flightQA.parts['shuttle_' + flightQA.app.flight.catapult()].value] })()"
    rows = []
    while not rows or rows[-1][0] < 11.5:
        js('flightQA.step(.1)')
        rows.append(js(bar))
    up = [t for t, lift, _ in rows if lift > .99]
    print('bar holds from', round(up[0], 1), 'to', round(up[-1], 1))
    assert all(lift == 0 for t, lift, _ in rows if t < 1), 'the bar is up before the aircraft stands'
    assert 2 < up[0] < 5
    assert all(lift > .99 for t, lift, s in rows if up[0] < t and s < .05), 'the bar lets go too early'
    assert rows[-1][1] == 0, 'the bar flies along'
    b.close()
assert not errors, errors
print('OK')
