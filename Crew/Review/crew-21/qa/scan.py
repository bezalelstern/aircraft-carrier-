"""Run from any directory: python3 Crew/Review/crew-21/qa/scan.py VIEWER_HTML.
Requires playwright, numpy and a Chromium installation; set CHROMIUM if needed.
By default the scan uses the checkout's gait implementation. --recorded-gait
reproduces the exact I19 gait implementation archived for the original review.
"""
import argparse, json, os, shutil
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
root = here.parents[3]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('viewer', type=Path)
parser.add_argument('--recorded-gait', action='store_true')
parser.add_argument('--out', type=Path)
args = parser.parse_args()
gait = (here / 'gait-main-snapshot.js' if args.recorded_gait else root / 'Crew/Web/gait.js').read_text()
gait = gait.replace('export function planWalk', 'function planWalk')
scan = (here / 'feet.js').read_text().split('return Object.fromEntries')[0]
scan = '()=>{'+gait+'\n'+scan+"""
return Object.fromEntries(Object.keys(c.info.clips).map(k=>[k,[101,301,501].map(s=>scan(k,s))]))
}"""
exe = os.environ.get('CHROMIUM') or shutil.which('chromium') or shutil.which('google-chrome')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=exe or None, args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 850, 'height': 510})
    errors = []
    page.on('pageerror', lambda ex: errors.append(str(ex)))
    page.goto(args.viewer.resolve().as_uri()+'?test', timeout=90000)
    page.wait_for_function('!!window.draw', timeout=90000)
    for action in ['walk', 'jog', 'wait', 'launch', 'kneel', 'pair']:
        page.select_option('#action', action)
        page.evaluate("seek.value=action.value==='launch'?4.1:2.23;seek.oninput()")
        if action in ('walk','wait','kneel'):
            page.evaluate('boots.click();draw(+seek.value)')
    page.set_viewport_size({'width':390,'height':796})
    page.select_option('#action','walk')
    page.evaluate('draw(1.1)')
    stats = page.evaluate(scan)
    browser.close()
assert not errors, errors
assert len(stats) == 24, list(stats)
if args.out:
    args.out.write_text(json.dumps(stats))
total = 0
for name, seeds in stats.items():
    a = np.vstack(seeds)
    m = a.min(axis=1)
    high, low = int(sum(m>5)), int(sum(m<-5))
    total += len(a)
    print(name, len(a), np.percentile(m,[0,50,100]), high, low)
    assert np.isfinite(a).all(), name
    assert low == 0, (name, 'sole penetration', low)
    if name != 'jog':
        assert high == 0, (name, 'both boots above deck', high)
print(f'PASS {len(stats)} clips and {total} frames/seeds')
