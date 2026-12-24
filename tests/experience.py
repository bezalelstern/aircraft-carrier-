"""Run after node Ocean/experience.mjs. Uses Playwright with software WebGL."""
import base64,os,sys,json
from pathlib import Path
from playwright.sync_api import sync_playwright
dist=Path(__file__).resolve().parents[1]/'Ocean/dist'
errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
 pg=b.new_page(viewport={'width':960,'height':540})
 # CI runners render in software and are slow, so they raise this.
 pg.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '90000')))
 pg.on('pageerror',lambda e:errors.append(str(e)[:320]))
 pg.on('console',lambda msg:errors.append(msg.text[:320]) if msg.type=='error' else None)
 pg.goto((dist/'Ford-Experience.html').as_uri()+'?qa')
 pg.wait_for_function('!!window.flightQA')
 pg.evaluate("document.querySelector('#toggle').click()")
 def sample(k,t,n):
  a,j=pg.evaluate("""([k,t])=>{if(flightQA.state().mode!==k)document.getElementById(k).click()
   flightQA.seek(t);const a=shot(null,4+t);return [flightQA.state(),a.jets.aircraft]}""",[k,t])
  print(k,t,a,j,flush=True)
  assert j==n and a['nodes']>0 and not errors,errors
  return a
 sample('explore',0,24)
 pg.click('#audio')
 pg.wait_for_function('document.querySelector("#audio").disabled===false')
 a=sample('launch',11,23)
 assert a['slide']>0 and a['audio']=='running'
 pg.screenshot(path=str(dist/'Launch.jpg'))
 pg.evaluate("document.querySelector('#side').click()")
 assert sample('launch',18,23)['view']=='side'
 a=sample('landing',9,23)
 assert a['slide']==0
 data=pg.evaluate("document.querySelector('canvas').toDataURL('image/jpeg',0.94).split(',')[1]")
 (dist/(json.loads((dist/'experience.json').read_text())['experience']+'.jpg')).write_bytes(base64.b64decode(data))
 pg.set_viewport_size(dict(width=390,height=844))
 pg.wait_for_function('document.querySelector("canvas").height===844')
 sample('landing',13.6,23)
 pg.screenshot(path=str(dist/'Mobile.jpg'))
 pg.evaluate("document.querySelector('#pause').click()")
 assert pg.inner_text('#pause')=='Play'
 pg.evaluate("document.querySelector('#again').click()")
 assert pg.evaluate('flightQA.state().t')==0
 a=sample('explore',0,24)
 assert a['mode'] is None and a['slide']==0
 pg.evaluate("document.querySelector('[data-deck=parked]').click()")
 assert pg.evaluate('shot(null,5).jets.aircraft')==34
 assert not errors,errors
 b.close()
 print('PASS')
