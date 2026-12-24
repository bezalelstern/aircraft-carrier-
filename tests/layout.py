"""Run after node Ocean/experience.mjs. Nothing of the panel overlaps or leaves the window,
at the sizes of a computer, of the dashboard's frame and of phones."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
errors = []
CHECK = """()=>{const box=s=>{const e=document.querySelector(s);if(!e||!e.getClientRects().length)return null;const r=e.getBoundingClientRect();return [r.left,r.top,r.right,r.bottom]},
 parts={rail:box('#rail'),drawer:box('#drawer'),player:box('#ops footer'),tools:box('#tools')},bad=[];
 for(const [k,r] of Object.entries(parts))if(r&&(r[0]<-1||r[1]<-1||r[2]>innerWidth+1||r[3]>innerHeight+1))bad.push(k+' leaves the window '+r);
 const names=Object.keys(parts).filter(k=>parts[k]);
 for(const a of names)for(const b of names)if(a<b&&!(a==='rail'&&b==='tools')){const p=parts[a],q=parts[b];if(p[0]<q[2]-1&&q[0]<p[2]-1&&p[1]<q[3]-1&&q[1]<p[3]-1)bad.push(a+' covers '+b)}
 for(const b of document.querySelectorAll('#ops button,#ops select'))if(b.getClientRects().length&&b.scrollWidth>b.clientWidth+1)bad.push('cut text: '+b.textContent.slice(0,30));
 const p=document.querySelector('#panels');if(p.getClientRects().length&&p.scrollWidth>p.clientWidth+1)bad.push('drawer scrolls sideways');
 return bad}"""
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 1280, 'height': 720})
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '180000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:320]))
    pg.on('console', lambda m: errors.append(m.text[:320]) if m.type == 'error' else None)
    pg.goto((dist / 'Ford-Experience.html').as_uri() + '?qa&ratio=.3')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate
    js("document.querySelector('#toggle').click()")
    tabs = js("[...document.querySelectorAll('#tabs button')].map(b=>b.textContent)")
    assert tabs == ['Fly', 'Aircraft', 'Ship', 'Tractors', 'Lights', 'Scene'], tabs
    # Every group open, every aircraft and light circuit shown
    js("()=>{for(const d of document.querySelectorAll('#ops details'))d.open=true;for(const m of document.querySelectorAll('.model .more'))m.click();document.querySelector('#quality-open').click()}")
    open_tab = lambda n: js("n=>{const t=[...document.querySelectorAll('#tabs button')].find(b=>b.textContent===n);if(t.getAttribute('aria-selected')!=='true'||document.querySelector('#ops.min'))t.click()}", n)
    for w, h in ((1920, 1080), (1280, 720), (960, 640), (820, 600), (390, 844), (360, 740), (844, 390)):
        for mode in (None, 'landing'):
            js("m=>m?flightQA.start(m):flightQA.stop()", mode)
            pg.set_viewport_size({'width': w, 'height': h})
            pg.wait_for_timeout(60)
            for name in tabs + ['closed']:
                if name == 'closed':
                    js("document.querySelector('#fold').click()")
                else:
                    open_tab(name)
                bad = js(CHECK)
                assert not bad, (w, h, mode, name, bad)
            if mode:
                assert js("!!document.querySelector('#ops footer').getClientRects().length"), 'no player'
        print(w, h, 'ok', flush=True)
    # The player pauses, and says what the pause button says.
    js("document.querySelector('#play').click()")
    pg.wait_for_timeout(50)
    a, c = js("[document.querySelector('#play').textContent,document.querySelector('#pause').textContent]")
    assert a == c, (a, c)
    # The frame counter counts drawn pictures, and leads to the quality settings.
    pg.set_viewport_size({'width': 1280, 'height': 720})
    # The first picture after a new size can take many seconds in software WebGL, so it does not count.
    rate = js('''()=>new Promise(done=>{const b=document.querySelector('#fps b');shot(null,5);
      setTimeout(()=>{const start=performance.now();let n=0;
        const go=()=>{shot(null,5);n++;const t=(performance.now()-start)/1000;t<3||n<3?setTimeout(go,20):setTimeout(()=>done([+b.textContent,n/t]),600)};go()},700)})''')
    print('frames a second: shown, counted', rate)
    assert 0 < rate[0] and abs(rate[0] - rate[1]) < 3 + rate[1] * .5, rate
    js("document.querySelector('#fps').click()")
    assert js("document.querySelector('#picture').open&&!document.querySelector('#quality-rows').hidden&&document.querySelector('#drawerTitle').textContent==='Scene'")
    assert not errors, errors
    b.close()
    print('PASS')
