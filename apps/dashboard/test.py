"""Opens the dashboard with a stand-in for the project data and drives every screen.
python3 apps/dashboard/test.py SEED.json SITE_DIR [SHOTS_DIR]
SITE_DIR holds models/ and rigs/ as they are published. The page files come from apps/dashboard."""
import json, os, sys, threading, http.server, functools
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[2]
seed, site = json.loads(Path(sys.argv[1]).read_text()), Path(sys.argv[2])
shots = Path(sys.argv[3]) if len(sys.argv) > 3 else None
TYPES = {'.js': 'text/javascript', '.html': 'text/html', '.css': 'text/css', '.json': 'application/json'}
MOCK = """
const seed=__SEED__, subs=[], calls=[];self.CALLS=calls;self.STORE=seed
const snap=k=>({docs:Object.entries(seed[k]||{}).map(([id,d])=>({id,data:()=>JSON.parse(JSON.stringify(d))})),metadata:{fromCache:false}})
const tell=k=>subs.filter(s=>s[0]===k).forEach(s=>s[1](snap(k)))
self.TELL=tell
const q=k=>({orderBy:()=>q(k),limit:()=>q(k),onSnapshot(f){subs.push([k,f]);setTimeout(()=>f(snap(k)))}})
self.EMBED=new URLSearchParams(location.search).get('embed')||''
const merge=(a,b)=>{for(const k in b)a[k]=b[k];return a}
const db={collection:q,doc:p=>{const [k,id]=p.split('/');return{set:async d=>{(seed[k]??={})[id]=d;tell(k)},update:async d=>{merge(seed[k][id],d);tell(k)}}}}
self.claude={use:async n=>n==='db'?db:n==='mcp'?{callTool:async(...a)=>{calls.push(a);return{}}}:n==='embed'?(self.EMBED==='none'?null:self.EMBED==='late'?new Promise(()=>{}):{render:async(el,c)=>{calls.push(['embed',c.input.slug]);return{status:self.EMBED||'live',remove(){},onStatus(f){self.STATUS=f}}}}):null}
"""
errors = []
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'), args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 1440, 'height': 860})
    pg.set_default_timeout(120000)
    pg.on('pageerror', lambda e: errors.append(str(e)[:300]))
    pg.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)

    def serve(route):
        u = route.request.url.split('?')[0]
        if u.startswith('http://page.test/'):
            name = u[17:] or 'index.html'
            f = next((d / name for d in (root / 'apps/dashboard', site) if (d / name).is_file()), None)
        elif '/npm/three@0.180.0/' in u:
            f = Path(os.getenv('THREE', root / 'Ocean/node_modules/three')) / u.split('/npm/three@0.180.0/')[1]
        else:
            return route.fulfill(status=200, content_type='text/css', body='')
        if not f:
            return route.fulfill(status=404, body='')
        route.fulfill(status=200, content_type=TYPES.get(f.suffix, 'application/octet-stream'), body=f.read_bytes())
    pg.route('**/*', serve)
    pg.add_init_script(MOCK.replace('__SEED__', json.dumps(seed)))
    js = pg.evaluate
    shot = lambda n: shots and pg.screenshot(path=str(shots / f'{n}.png'))
    ready = lambda: pg.wait_for_function("document.querySelector('#loading').hidden&&document.querySelectorAll('#motions .row').length>0")

    pg.goto('http://page.test/index.html?qa')
    pg.wait_for_selector('.topic')
    assert [c[1] for c in js('CALLS')] == [seed['system']['environment']['url']]

    # The flight deck shows in every kind of view, also where artifacts do not run inside artifacts.
    for kind, copy in (('live', False), ('none', True), ('late', True), ('blocked', True), ('fallback', True)):
        pg.goto(f'http://page.test/index.html?qa&embed={kind}'); pg.wait_for_selector('.topic')
        pg.wait_for_timeout(6500 if kind == 'late' else 700)
        assert js("!!document.querySelector('#env iframe')") == copy, kind
        if copy: assert 'one merge behind' in js("document.querySelector('#env-note').textContent")
    if (site / 'deck/index.html').is_file(): assert pg.frames[1].evaluate('document.body.innerText'), 'the copy is empty'
    pg.goto('http://page.test/index.html?qa&embed=none#review'); pg.wait_for_selector('.verdict')
    pg.locator('#queue .card', has_text=next(r['title'] for r in seed['reviews'].values() if r['kind'] == 'scene' and r['status'] == 'open')).click(); pg.wait_for_selector('.hold a.open')

    # Topics: every task once, model and effort per agent, start, stop.
    pg.goto('http://page.test/index.html?qa'); pg.wait_for_selector('.topic'); shot('topics')
    js("document.querySelectorAll('#topics details').forEach(d=>d.open=true)")
    while pg.locator('text=/^Show \\d+ finished$/').count(): pg.locator('text=/^Show \\d+ finished$/').first.click()
    ids = js("[...document.querySelectorAll('#topics .task')].length")
    assert ids >= len([t for t in seed['tasks'].values() if t['who'] != 'You']), ids
    pg.select_option('[aria-label="Model for Traffic and towing"]', 'sonnet'); pg.select_option('[aria-label="Effort for Traffic and towing"]', 'max')
    assert (js('STORE.agents.traffic.model'), js('STORE.agents.traffic.effort')) == ('sonnet', 'max')
    js('document.activeElement.blur()'); pg.evaluate("document.querySelector('#find').dispatchEvent(new Event('input'))")
    box = pg.locator('details.agent-box', has=pg.locator('[aria-label="Model for Traffic and towing"]')); shot('agent')
    assert 'Sonnet, maximum effort' in box.inner_text()
    box.locator('button', has_text='Instructions').click(); pg.fill('#brief', '<i>New</i> text'); pg.click('dialog .go'); pg.wait_for_timeout(100)
    assert js('STORE.agents.traffic.brief') == '<i>New</i> text'
    box.locator('.agent-set .go').click(); pg.wait_for_selector('#run-task'); shot('start')
    pg.fill('#run-note', 'Be careful'); pg.click('dialog .go'); pg.wait_for_timeout(300)
    run = js('Object.entries(STORE.runs)[0]')
    assert run[1]['state'] == 'asked' and (run[1]['model'], run[1]['effort'], run[1]['note']) == ('sonnet', 'max', 'Be careful') and run[1]['task'], run
    call = js('CALLS').pop(); assert call[1:] == ['fire_trigger', {'trigger_id': seed['system']['worker']['trigger'], 'text': f'Topic agent run {run[0]}.'}], call
    assert box.locator('.agent-set .go').count() == 0, 'an agent can be started twice'
    js("([id])=>{STORE.runs[id].state='running';STORE.runs[id].seen=Date.now();STORE.runs[id].note='Measures';TELL('runs')}", run); box.locator('.agent-set button', has_text='Stop').click(); pg.wait_for_timeout(100)
    assert js("Object.values(STORE.runs)[0].stop") is True and 'asked to stop' in box.inner_text()

    # Without the starter, the same dialog hands out the text for a chat.
    js("()=>{delete STORE.system.worker;TELL('system')}"); pg.click('text=Deck crew'); pg.wait_for_timeout(100)
    crew = pg.locator('details.agent-box', has=pg.locator('[aria-label="Model for Deck crew"]'))
    if not crew.locator('.agent-set .go').is_visible(): crew.locator('summary').click()
    crew.locator('.agent-set .go').click(); pg.wait_for_selector('#run-task'); pg.click('dialog .go'); pg.wait_for_timeout(400)
    text = js("document.querySelector('dialog[open] textarea[readonly]')?.value || ''")
    assert not text or ('model opus and the effort high' in text and 'Do not merge' in text), text
    assert js('Object.keys(STORE.runs).length') == 1
    pg.keyboard.press('Escape')

    pg.select_option('#by', 'state')
    n = js("[...document.querySelectorAll('#lists i')].reduce((s,e)=>s+ +e.textContent,0)")
    assert n == len(seed['tasks']), n
    shot('main')
    pg.click('#lists .task:visible >> nth=0'); pg.wait_for_selector('dialog[open]'); shot('task'); pg.keyboard.press('Escape')
    pg.select_option('#by', 'topics')

    # The deck map is a page of its own. It loads once and stays where it was.
    if (site / 'map/index.html').is_file():
        assert not js("!!document.querySelector('#screen-map iframe')")
        pg.click('nav a[href="#map"]'); pg.wait_for_selector('#screen-map iframe')
        chart = next(f for f in (pg.wait_for_timeout(1500), pg.frames)[1] if f.url.endswith('map/index.html'))
        chart.wait_for_function("document.querySelectorAll('#log li').length===16"); shot('map')
        pg.click('nav a[href="#main"]'); pg.click('nav a[href="#map"]')
        assert js("document.querySelectorAll('#screen-map iframe').length") == 1

    pg.goto('http://page.test/index.html?qa#models')
    ready()
    for card in range(js("document.querySelectorAll('#shelf .card').length")):
        pg.click(f'#shelf .card >> nth={card}')
        pg.wait_for_function("k=>document.querySelector('#facts h3')&&document.querySelectorAll('#shelf .card')[k].getAttribute('aria-pressed')==='true'", arg=card)
        pg.wait_for_timeout(300); ready(); pg.wait_for_timeout(900)
        name = js("document.querySelector('#facts h3').textContent")
        print(name, js("document.querySelectorAll('#motions .row').length"), 'moving parts')
        shot(f'model-{card}')
        # Every part reaches both ends without a number that is not finite.
        bad = js("""()=>{const s=dashboardQA.stage,out=[];for(const r of s.items())for(const v of [r.max,r.min,r.value]){s.set(r.id,v);s.qa.slots[0].root.updateMatrixWorld(true);
          s.qa.slots[0].root.traverse(o=>{if(o.matrixWorld.elements.some(x=>!Number.isFinite(x)))out.push(r.id+' '+o.name)})}return out}""")
        assert not bad, bad[:5]
    if len(seed['models']['ship']['rounds']) > 1:
        pg.click('#shelf .card >> nth=0'); pg.wait_for_timeout(300); ready()
        pg.select_option('#round-old', seed['models']['ship']['rounds'][1]['id']); pg.wait_for_timeout(500); ready()
        for m in ('side', 'slider', 'flicker'):
            pg.click(f'[data-mode={m}]'); pg.wait_for_timeout(1200); shot('compare-' + m)
    pg.click('#shelf .card >> nth=1'); pg.wait_for_timeout(300); ready()
    pg.click("text=Move everything"); pg.wait_for_timeout(1500)
    assert js("Object.values([...document.querySelectorAll('#motions output')].map(e=>e.textContent)).some(t=>!/^0/.test(t))")
    pg.click("text=Back to rest")
    pg.click('#canvas canvas', position={'x': 430, 'y': 380}); pg.wait_for_timeout(500)
    if not js("document.querySelector('#part').hidden"):
        pg.click("text=Add a note"); pg.fill('#note-text', '<b>Test</b> note'); pg.click('text=Save note'); pg.wait_for_timeout(500); shot('note')
        assert js("document.querySelector('.note').textContent.includes('<b>Test</b>')")
    else: print('no part under the pointer')

    # An agent whose files are in an open review waits, and says for what.
    chained = next((r for r in seed['reviews'].values() if r.get('contains')), None)
    if chained:
        pg.click('nav a[href="#main"]'); pg.wait_for_selector('.topic')
        js("document.querySelectorAll('#topics details').forEach(d=>d.open=true)")
        panel = pg.locator('details.agent-box', has=pg.locator('[aria-label="Model for Panel and page"]'))
        assert panel.locator('.agent-set .go').is_disabled() and chained['title'] in panel.inner_text(), panel.inner_text()
    pg.click('nav a[href="#review"]'); pg.wait_for_selector('.verdict')
    if chained:
        # The rounds inside a chain have no card of their own. A review that does not fit main cannot be approved.
        cards = pg.locator('#queue .card'); inner = next(r for r in seed['reviews'].values() if r['branch'] == chained['contains'][0]['branch'])
        assert not cards.filter(has_text=inner['title']).count() and '2 rounds together' in cards.filter(has_text=chained['title']).inner_text()
        cards.filter(has_text='Deck sound').click(); pg.wait_for_selector('.stop'); shot('blocked')
        assert pg.locator('.act .go').is_disabled()
        pg.click('text=Let an agent update it'); pg.wait_for_selector('#run-note'); assert 'solve the conflicts' in pg.input_value('#run-note'); shot('update'); pg.keyboard.press('Escape')
        cards.filter(has_text=chained['title']).click(); pg.wait_for_selector('text=This approval also covers'); shot('chain')
        pg.locator('.verdict .link', has_text=inner['title']).click(); pg.wait_for_selector('text=Part of'); pg.locator('.verdict .link', has_text=chained['title']).click()
        pg.click('text=Approve 2 rounds'); pg.wait_for_selector('dialog[open]'); shot('approve'); pg.click('dialog .go'); pg.wait_for_timeout(500)
        d = js('Object.values(STORE.decisions||{})')[0]
        assert d['covers'] == [{'review': 'i14', 'branch': inner['branch'], 'commit': inner['commit']}], d
        pg.click('nav a[href="#review"]'); pg.wait_for_selector('.verdict'); js('STORE.decisions={}')
        assert not cards.filter(has_text=inner['title']).count(), 'a round of an approved chain came back'
        cards.filter(has_text='Dashboard').first.click()
    pg.wait_for_timeout(1000); shot('review')
    pg.click('text=Approve merge'); pg.wait_for_selector('dialog[open]'); pg.click('dialog .go'); pg.wait_for_timeout(500)
    d = js('Object.values(STORE.decisions||{})'); assert d and d[0]['action'] == 'approve' and len(d[0]['commit']) == 40, d
    fired = [c for c in js('CALLS') if c[0] == 'Claude Code Remote']; assert fired and fired[0][1] == 'fire_trigger', fired
    shot('merges')
    pg.evaluate("localStorage.clear()"); pg.set_viewport_size({'width': 390, 'height': 800}); pg.goto('http://page.test/index.html?qa#main'); pg.wait_for_selector('.topic')
    assert js('document.documentElement.scrollWidth') <= 390, js('document.documentElement.scrollWidth')
    shot('phone')
    b.close()
assert not errors, errors[:6]
print('dashboard passes')
