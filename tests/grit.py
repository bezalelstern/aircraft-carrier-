"""The flight deck up close. Run after node Ocean/experience.mjs.
From far away the picture must be the same with and without the close detail. Near the
camera there must be clearly more detail, but the same overall tone."""
import base64
import io
import os
from pathlib import Path

import numpy as np
from PIL import Image
from playwright.sync_api import sync_playwright

# from, to, lens. Ship metres: forward, up, starboard.
FAR = dict(island=([60, 60, 70], [150, 20, -5], 45), above=([150, 170, 1], [150, 20, 0], 45), sea=([330, 60, -160], [150, 20, 0], 40))
CLOSE = dict(down=([128, 21.7, -9], [129.2, 20, -9.6], 50), low=([128, 20.45, -9], [134, 20, -12], 50))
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

    def picture(view, on):
        data = pg.evaluate("""([[from, to, lens], on]) => {
          gritQA(on); const { app } = flightQA; app.view = 'orbit'; app.cam.fov = lens; app.cam.updateProjectionMatrix()
          for (let i = 0; i < 3; i++) { flightQA.stand(from, to); shot(null, 5) }
          return document.querySelector('canvas').toDataURL('image/png').split(',')[1] }""", [view, on])
        return np.asarray(Image.open(io.BytesIO(base64.b64decode(data))).convert('RGB'), float)

    pg.evaluate("()=>{lightQA(0,0);flightQA.crowd(0)}")
    for name, view in FAR.items():
        d = np.abs(picture(view, True) - picture(view, False)).max(2)
        print('far', name, 'largest difference', d.max(), 'pixels', int((d > 3).sum()))
        assert (d > 3).mean() < 2e-4, name
    # Fine contrast: what is left after a blur over about nine pixels.
    def fine(x):
        g = x[180:].mean(2)
        k = np.ones(9) / 9
        soft = np.apply_along_axis(lambda r: np.convolve(r, k, 'same'), 1, np.apply_along_axis(lambda r: np.convolve(r, k, 'same'), 0, g))
        return (g - soft)[9:-9, 9:-9].std()
    for name, view in CLOSE.items():
        new, old = picture(view, True), picture(view, False)
        tone = new[180:].mean() / old[180:].mean()
        print('close', name, 'fine contrast', round(fine(old), 2), '->', round(fine(new), 2), 'tone', round(tone, 3))
        assert fine(new) > 1.25 * fine(old), name
        assert 0.93 < tone < 1.07, name
    # The lightest quality leaves it out.
    for name, on in dict(light=False, medium=True).items():
        pg.evaluate("n => document.querySelector(`[data-quality='scene ${n}']`).click()", name)
        assert pg.evaluate('gritQA()') is on, name
    assert not errors, errors
    b.close()
    print('PASS')
