"""Run after node Ocean/experience.mjs. Renders the sound of fixed scenes through the real
page and checks level, balance, timing and silence. It cannot tell whether it sounds right."""
import base64
import os
from pathlib import Path

import numpy as np
from playwright.sync_api import sync_playwright

R = 44100
page_file = Path(__file__).resolve().parents[1] / 'Ocean/dist/Ford-Experience.html'
RENDER = """async([seconds,step])=>{const Q=flightQA,f=new Function('t','Q',step||'');let most=0,mid=null;
 const b=await Q.audio.render(seconds,t=>{f(t,Q);Q.step(1/30);const s=Q.state().sound;most=Math.max(most,s.sounding);if(t<seconds/2)mid=s});
 const L=b.getChannelData(0),M=b.getChannelData(1),z=new Float32Array(L.length*2);
 for(let k=0;k<L.length;k++){z[2*k]=L[k];z[2*k+1]=M[k]}
 const u=new Uint8Array(z.buffer);let s='';for(let k=0;k<u.length;k+=32768)s+=String.fromCharCode(...u.subarray(k,k+32768));
 return[btoa(s),most,mid]}"""
errors = []


def level(x, a=0, b=None):
    x = x[int(a * R):None if b is None else int(b * R)]
    return 20 * np.log10(np.sqrt((x ** 2).mean()) + 1e-9)


def low(x, top=120):
    f = np.fft.rfft(x)
    f[int(top * len(x) / R):] = 0
    return np.fft.irfft(f, len(x))


with sync_playwright() as p:
    b = p.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    pg = b.new_page(viewport={'width': 320, 'height': 180})
    pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '300000')))
    pg.on('pageerror', lambda e: errors.append(str(e)[:400]))
    pg.on('console', lambda m: errors.append(m.text[:400]) if m.type == 'error' else None)
    pg.goto(page_file.as_uri() + '?qa')
    pg.wait_for_function('!!window.flightQA')
    js = pg.evaluate

    def render(seconds, before='', step=''):
        js('()=>{lightQA(0,0);' + before + '}')
        raw, most, mid = js(RENDER, [seconds, step])
        x = np.frombuffer(base64.b64decode(raw), 'f4').reshape(-1, 2)
        assert np.isfinite(x).all() and abs(x).max() < 0.96, 'clipping'
        assert most <= 24, most
        return x, mid

    deck = lambda name: f"document.querySelector('[data-deck={name}]').click();"
    stand = lambda *v: f'flightQA.stand({list(v[:3])},{list(v[3:])});'

    # The deck is never silent, and the place matters.
    mid, at_mid = render(5, deck('flight') + stand(196, 21.8, 8, 215, 21, -4))
    island, at_island = render(5, stand(98, 21.8, 16, 85, 24, 28))
    edge, at_edge = render(5, stand(150, 21.8, -37, 150, 10, -60))
    quiet, at_quiet = render(5, deck('parked') + stand(196, 21.8, 8, 215, 21, -4))
    rows = {k: round(level(x, 1), 1) for k, x in dict(mid=mid, island=island, edge=edge, parked=quiet).items()}
    print('levels', rows)
    assert all(-45 < v < -24 for v in rows.values())
    assert at_mid['jets'] == 2 and at_mid['tractors'] == 2 and at_quiet['jets'] == 0
    assert len([p for p in at_mid['propulsion'] if p['kind'] == 'jet']) == 2, at_mid
    assert not at_quiet['propulsion'], at_quiet
    assert rows['mid'] > rows['parked'] + 2
    assert at_edge['voices']['port'] > 2 * at_mid['voices']['port']
    assert at_island['voices']['fans'] > 4 * at_mid['voices']['fans']

    # Behind the island the running aircraft are dulled.
    _, lee = render(2, deck('flight') + stand(74, 21.8, 30, 70, 21, 30))
    _, free = render(2, stand(74, 21.8, -4, 70, 21, -4))
    assert lee['voices']['jet1'] < 0.75 * free['voices']['jet1'], (lee, free)

    # A driven tractor works harder, and its parked neighbour stays off.
    tug = ("const s=document.querySelector('#tug');s.value='Tractor_T7';s.onchange({target:s});" + stand(92, 21.8, 24, 84, 21, 17))
    drive = "if(Math.abs(t-1)<.01)document.querySelector('[data-drive=\"1\"]').dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,pointerId:1}))"
    x, s = render(5, tug, drive)
    assert s['tractors'] == 3, s
    js("()=>document.querySelector('[data-drive=\"1\"]').dispatchEvent(new PointerEvent('pointerup',{bubbles:true,pointerId:1}))")

    # A parked aircraft is heard when it folds its wings, with its engines off, and not before or after.
    here = deck('parked') + "document.querySelector('#jetTake').click();const r=Q0.app.jet.root,p=r.position;flightQA.stand([p.x+4,p.y+2.5,p.z+9],[p.x,p.y+2,p.z]);"
    fold = "if(Math.abs(t-1)<.01)[...document.querySelectorAll('#presets button')].find(b=>b.textContent==='Pilot boarding').click()"
    still, _ = render(4, here.replace('Q0', 'flightQA'))
    moved, _ = render(4, here.replace('Q0', 'flightQA'), fold)
    print('canopy', round(level(still, 2, 3.5), 1), round(level(moved, 2, 3.5), 1))
    assert level(moved, 2, 3.5) > level(still, 2, 3.5) + 3
    js("()=>{document.querySelector('#jetTake').click()}")

    # The actual I23 samples are mixed concurrently through the ambient Web Audio graph.
    # Synthetic positions isolate the mixer; the Node tests cover the live/parked state adapter.
    mixed = js("""async()=>{
      const Q=flightQA, audio=Q.audio, R=44100
      const run=async(mode)=>{
        let mid=null, peakVoices=0
        const b=await audio.render(4,t=>{
          const rows=[
            {id:'jet-a',kind:'jet',x:18,y:20,z:10,heading:0,spool:1,load:.12},
            {id:'jet-b',kind:'jet',x:32,y:20,z:-5,heading:0,spool:1,load:.3},
            {id:'hawk',kind:'propeller',x:12,y:20,z:-15,heading:0,spool:1,load:.45},
            {id:'helo',kind:'rotor',x:28,y:20,z:15,heading:0,spool:1,load:.65},
          ]
          audio.world.frame({cam:{x:0,y:22,z:0},ahead:{x:1,y:0,z:0},right:{x:0,y:0,z:1},
            speed:10,storm:0,dt:1/30,inside:false,rate:1,over:0,paused:mode==='pause'&&t>=2,
            jets:mode==='quiet'?[]:mode==='jet'?rows.slice(0,2):mode==='prop'?rows.slice(2,3):mode==='rotor'?rows.slice(3):rows,
            tractors:[],people:[]})
          const s=audio.world.state();peakVoices=Math.max(peakVoices,s.sounding)
          if(t>1&&t<2)mid=s
        },R)
        const a=b.getChannelData(0),z=b.getChannelData(1)
        function level(from,to){let e=0;for(let i=from*R;i<to*R;i++)e+=a[i]**2+z[i]**2;return 10*Math.log10(e/((to-from)*R*2)+1e-14)}
        let peak=0,bad=0;for(let i=0;i<a.length;i++){if(!Number.isFinite(a[i]+z[i]))bad++;peak=Math.max(peak,Math.abs(a[i]),Math.abs(z[i]))}
        return {mode,level:level(1,2),late:level(3,4),peak,bad,peakVoices,mid}
      }
      const results=[]; for(const mode of ['quiet','jet','prop','rotor','all','pause'])results.push(await run(mode))
      return results
    }""")
    print('propulsion mixer', [(r['mode'], round(r['level'], 1)) for r in mixed])
    assert all(not r['bad'] and r['peak'] < .96 and r['peakVoices'] <= 24 for r in mixed), mixed
    assert all(r['level'] > mixed[0]['level'] for r in mixed[1:5]), mixed
    assert len(mixed[4]['mid']['propulsion']) == 4, mixed
    assert mixed[4]['level'] > max(r['level'] for r in mixed[1:4]), mixed
    # Delay and the existing room return have time to decay.
    assert mixed[5]['late'] < mixed[5]['level'] - 30, mixed

    # The launch: quiet before, loud after, and the stop of the shuttle on time.
    x, s = render(20, deck('flight') + "flightQA.start('launch');flightQA.choose('deck');",
        "const s=Q.state();(self.log||=[]).push([t,s.t,s.slide])")
    log = np.array(js('self.log'))
    fired = log[np.argmax(log[:, 2] > 0.5), 0]
    print('launch: idle', round(level(x, 4, 8), 1), 'stroke', round(level(x, fired + 1, fired + 3), 1), 'fires at', round(fired, 2))
    assert level(x, fired + 1, fired + 3) > level(x, 4, 8) + 10
    # The blow follows the end of the stroke by the way of the sound, 343 m/s.
    end = log[np.argmax(log[:, 2] >= log[:, 2].max() - 0.05), 0]
    # It is a dull blow, so it is looked for below 120 Hz. It must be over soon: a long
    # rumble here was turned down by ear.
    deep = low(x[:, 0])
    env = np.array([level(deep, i, i + 0.04) for i in np.arange(end, end + 0.7, 0.01)])
    hit = end + env.argmax() * 0.01
    print('shuttle at rest', round(end, 2), 'blow heard', round(hit, 2), 'above', round(env.max() - level(deep, end - 0.4, end - 0.05), 1))
    assert 0 <= hit - end < 0.45
    assert level(x, hit + 0.45, hit + 0.8) < level(x, hit, hit + 0.1) - 2

    # In the cockpit both ends of the stroke are felt over the engines.
    x, s = render(20, deck('flight') + "flightQA.start('launch');flightQA.choose('pilot');")
    for name, at in dict(pull=fired, release=end).items():
        deep = low(x[:, 0])
        up = max(level(deep, i, i + 0.1) for i in np.arange(at - 0.15, at + 0.2, 0.02)) - level(deep, at - 0.6, at - 0.2)
        print('cockpit', name, 'above', round(up, 1))
        assert up > 6, name

    # The landing is heard, and pause is silent.
    x, _ = render(6, "flightQA.start('landing');flightQA.choose('deck');flightQA.seek(11);")
    assert level(x, 2, 4) > level(x, 0.3, 1) + 4, (level(x, 0.3, 1), level(x, 2, 4))
    js("()=>{flightQA.stop()}")
    x2, _ = render(3, '', 'Q.audio.world.world.mix(0,0,false,0,false);Q.audio.world.world.mix=()=>{}')
    assert level(x2, 1) < -80, level(x2, 1)
    assert not errors, errors
    b.close()
    print('PASS')
