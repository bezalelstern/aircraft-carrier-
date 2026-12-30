"""Do two builds draw the same pictures? For work that must not change how anything looks.

  python3 tests/pictures.py draw PAGE.html FOLDER [NAME ...]   draws the fixed views, always the same sea and light
  python3 tests/pictures.py compare BEFORE AFTER [SHEET.png]   compares two folders, writes the views that differ most

A pixel differs if one of its colors is more than 16 of 255 away. No quality loss means at most 0.25% of them
in any view, and those on thin edges. Software graphics is enough: only the pictures count here, not the time.
Without arguments it draws two views twice with the built page, which shows that the views repeat exactly."""
import base64, io, json, os, sys, tempfile
from pathlib import Path

LIMIT = 0.25  # percent of the pixels
SIZE = dict(width=1280, height=720)
# name: view, light (0 day, 1 sunset, 2 night), weather in percent. A view is a camera of the viewer or a close-up below.
VIEWS = {
    'ship-day': ('Golden', 0, 24), 'ship-sunset': ('Golden', 1, 24), 'ship-night': ('Golden', 2, 24), 'ship-storm': ('Low', 0, 100),
    'ship-calm-day': ('Hero', 0, 0), 'ship-storm-sunset': ('Hero', 1, 100), 'ship-storm-night': ('Low', 2, 100), 'ship-breeze-half': ('Broadside', 1, 55),
    'wide-aerial-day': ('Aerial', 0, 24), 'wide-aerial-sunset': ('Aerial', 1, 24), 'wake-day': ('Wake', 0, 24), 'wake-night': ('Wake', 2, 24), 'trail-sunset': ('Trail', 1, 24),
    'bow-day': ('Bow', 0, 24), 'bow-storm': ('Impact', 0, 100), 'waterline-sunset': ('Waterline', 1, 24), 'stern-sunset': ('Stern', 1, 24),
    'deck-day': ('Deck', 0, 24), 'deck-sunset': ('Deck', 1, 24), 'deck-night': ('Deck', 2, 24), 'deck-storm': ('Deck', 0, 100), 'deck-storm-night': ('Deck', 2, 100),
    'markings-day': ('markings', 0, 24), 'markings-sunset': ('markings', 1, 24), 'markings-night': ('markings', 2, 24), 'markings-storm': ('markings', 0, 100),
    'number-day': ('number', 0, 24), 'number-night': ('number', 2, 24),
    'catapult-day': ('Catapult', 0, 24), 'catapult-night': ('Catapult', 2, 24), 'bridge-sunset': ('Bridge', 1, 24), 'tractors-sunset': ('Tractors', 1, 24),
    'moon-night': ('Moon', 2, 24), 'hangar-day': ('hangar', 0, 24), 'hangar-night': ('hangar', 2, 24),
    'wheel-day': ('wheel', 0, 24), 'wheel-sunset': ('wheel', 1, 24), 'wheel-night': ('wheel', 2, 24),
    'F18-day': ('F18', 0, 24), 'F18-sunset': ('F18', 1, 24), 'F18-night': ('F18', 2, 24), 'F18-storm': ('F18', 0, 100),
    'E2D-day': ('E2D', 0, 24), 'E2D-sunset': ('E2D', 1, 24), 'E2D-night': ('E2D', 2, 24), 'MH60-day': ('MH60', 0, 24), 'MH60-sunset': ('MH60', 1, 24), 'MH60-night': ('MH60', 2, 24),
    'launch-sunset': ('launch', 1, 24), 'cockpit-day': ('cockpit', 0, 24), 'cockpit-night': ('cockpit', 2, 24), 'landing-sunset': ('landing', 1, 24),
}
VIEW = """([view, light, weather]) => {
  const { app } = flightQA, D = Math.PI / 180, mix = document.getElementById('mix')
  mix.value = weather; mix.oninput({ target: mix }); lightQA(light, 0)
  const V = app.cam.position.constructor, aircraft = (type) => (type === 'F18' ? app.fleet.rows() : app.squad.rows().filter((r) => r.type.startsWith(type)))[0]
  // Metres ahead, to starboard and up from an aircraft, as the eye and the point it looks at.
  const beside = (r, eye, to, fov) => {
    const h = r.heading * D, f = new V(Math.cos(h), 0, -Math.sin(h)), s = new V(Math.sin(h), 0, Math.cos(h))
    const at = ([a, b, c]) => new V(r.at.x, r.at.y, r.at.z).addScaledVector(f, a).addScaledVector(s, b).add(new V(0, c, 0)).add(app.model.position)
    app.api.stand(at(eye), at(to), fov)
  }
  const deck = (eye, to, fov) => app.api.stand(new V(...eye), new V(...to), fov)
  const flying = ['launch', 'cockpit', 'landing'].includes(view)
  if (!flying && app.flight.mode()) app.stop()
  const own = {
    markings: () => deck([20, 25, -14], [-6, 20, -22], 40),
    number: () => deck([150, 34, 6], [128, 20, 2], 40),
    hangar: () => deck([-64, 13.4, 34], [-64, 12.6, 0], 50),
    wheel: () => beside(aircraft('F18'), [5.6 + 4.5 * Math.cos(65 * D), -4.5 * Math.sin(65 * D), 1.1], [5.6, 0, 0.6], 34),
    F18: () => beside(aircraft('F18'), [13, 9, 3.4], [0, 0, 1.6], 38),
    E2D: () => beside(aircraft('E2D'), [14, 12, 4], [0, 0, 2.4], 42),
    MH60: () => beside(aircraft('MH60'), [12, 9, 3.4], [0, 0, 2], 40),
    launch: () => { app.start('launch'); app.seek(4); app.choose('director') },
    cockpit: () => { app.start('launch'); app.seek(4); app.choose('pilot') },
    landing: () => { app.start('landing'); app.seek(app.flight.solve('landing').sum.td - 4); app.choose('director') },
  }[view]
  // The first pictures only bring the sea and the aircraft into place. They are drawn very small.
  const R = app.api.renderer, ratio = R.getPixelRatio()
  R.setPixelRatio(0.06)
  // The ship takes her pose first, so that a camera aboard does not depend on the view before.
  shot(null, 19.85)
  shot(own ? 'Deck' : view, 19.9)
  own?.()
  shot(null, 19.95)
  // Near weapons cast a shadow and far ones do not, so the last map has to belong to this view.
  app.shadows.redraw()
  shot(null, 19.96)
  app.shadows.redraw()
  R.setPixelRatio(ratio)
  shot(null, 20)
  // One pixel of the screen for one of the picture, so that every edge counts.
  return document.querySelector('canvas').toDataURL('image/png')
}"""


def draw(page, folder, names=None):
    from playwright.sync_api import sync_playwright

    folder = Path(folder)
    folder.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
        g = b.new_page(viewport=SIZE)
        g.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '600000')))
        g.on('pageerror', lambda e: errors.append(str(e)[:400]))
        g.on('console', lambda m: errors.append(m.text[:2000]) if m.type == 'error' else None)
        g.goto(Path(page).resolve().as_uri() + '?qa')
        g.wait_for_function('!!window.flightQA')
        for name in names or VIEWS:
            data = g.evaluate(VIEW, list(VIEWS[name.split('+')[0]]))
            (folder / f'{name}.png').write_bytes(base64.b64decode(data.split(',')[1]))
        b.close()
    assert not errors, errors[:3]


def compare(before, after, sheet=None):
    import numpy as np
    from PIL import Image

    rows = []
    for old in sorted(Path(before).glob('*.png')):
        new = Path(after) / old.name
        if not new.exists():
            continue
        a, b = (np.asarray(Image.open(f).convert('RGB')).astype(int) for f in (old, new))
        off = np.abs(a - b)
        rows.append(dict(name=old.stem, share=round(float((off.max(2) > 16).mean() * 100), 4), rms=round(float(np.sqrt((off**2).mean())), 3), most=int(off.max())))
    for r in rows:
        print(f"{r['name']:20} {r['share']:8.4f}% over 16   rms {r['rms']:6.3f}   largest {r['most']:3}{'   <-- LOOK' if r['share'] > LIMIT else ''}")
    if sheet:
        worst = sorted(rows, key=lambda r: -r['share'])[:4]
        W, H = SIZE['width'] // 2, SIZE['height'] // 2
        out = Image.new('RGB', (W * 3, H * len(worst)))
        for i, r in enumerate(worst):
            a, b = (Image.open(Path(d) / f"{r['name']}.png").convert('RGB') for d in (before, after))
            off = np.clip(np.abs(np.asarray(a).astype(int) - np.asarray(b).astype(int)) * 6, 0, 255).astype('uint8')
            for k, m in enumerate((a, b, Image.fromarray(off))):
                out.paste(m.resize((W, H)), (k * W, i * H))
        out.save(sheet)
    return rows


if __name__ == '__main__':
    what, *rest = sys.argv[1:] or ['repeat']
    if what == 'draw':
        draw(rest[0], rest[1], rest[2:])
    elif what == 'compare':
        rows = compare(*rest)
        bad = [r['name'] for r in rows if r['share'] > LIMIT]
        assert rows and not bad, f'these views changed: {bad}'
        print('PASS', len(rows), 'views')
    else:
        page = Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html'
        with tempfile.TemporaryDirectory() as d:
            names = ['ship-sunset', 'markings-day']
            for k in 'ab':
                draw(page, Path(d) / k, names)
            rows = compare(Path(d) / 'a', Path(d) / 'b')
            assert len(rows) == 2 and all(r['share'] < 0.01 for r in rows), rows
        print('PASS')
