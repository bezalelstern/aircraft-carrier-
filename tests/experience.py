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
 # Most Windows computers let a program read 16 textures. Software WebGL allows 32, so
 # a program with more draws here and stays empty there. The sea vanished that way.
 pg.add_init_script("""(()=>{const P=WebGL2RenderingContext.prototype,link=P.linkProgram,all=new Set()
  P.linkProgram=function(p){all.add([this,p]);return link.call(this,p)}
  const samplers=new Set([0x8B5E,0x8B5F,0x8B60,0x8B62,0x8DC1,0x8DC4,0x8DC5,0x8DCA,0x8DCB,0x8DCC,0x8DCF,0x8DD2,0x8DD3,0x8DD4,0x8DD7])
  self.textureCounts=()=>[...all].filter(([g,p])=>g.isProgram(p)&&g.getProgramParameter(p,g.LINK_STATUS)).map(([g,p])=>{
   const names=[];let n=0
   for(let i=0;i<g.getProgramParameter(p,g.ACTIVE_UNIFORMS);i++){const u=g.getActiveUniform(p,i);if(samplers.has(u.type)){n+=u.size;names.push(u.name)}}
   return [n,names.join(' ')]}).sort((a,b)=>b[0]-a[0])})()""")
 pg.goto((dist/'Ford-Experience.html').as_uri()+'?qa')
 pg.wait_for_function('!!window.flightQA')
 pg.evaluate("document.querySelector('#toggle').click()")
 # Lens drops are opt-in. The scene weather control is independent.
 assert pg.locator('#lensRain').input_value()=='off'
 assert pg.evaluate('flightQA.app.lensRain') is False
 weather=pg.locator('#mix').input_value()
 # Sunset styles can be selected directly from a different hour or Golden Hour.
 pg.evaluate("document.getElementById('night').click()")
 for style in ('natural','haze','after','original'):
  if style=='after': pg.evaluate("document.getElementById('goldenHour').click()")
  pg.eval_on_selector('#sunsetStyle',"""(el,v)=>{el.value=v; el.dispatchEvent(new Event('change'))}""",style)
  assert pg.locator('#sunsetStyle').input_value()==style
  assert pg.locator('#sunset').get_attribute('aria-pressed')=='true'
  assert not pg.evaluate('flightQA.app.api.golden.enabled')
  assert pg.locator('#mix').input_value()==weather
  assert pg.locator('#lensRain').input_value()=='off'
 for setting in ('on','off'):
  pg.locator('#lensRain').select_option(setting,force=True)
  assert pg.evaluate('flightQA.app.lensRain')==(setting=='on')
  assert pg.locator('#mix').input_value()==weather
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
 most=pg.evaluate("[...document.querySelectorAll('#sunset,#night')].flatMap(b=>{b.click();shot(null,6);return textureCounts()}).sort((a,b)=>b[0]-a[0])[0]")
 print('most textures in one program',most,flush=True)
 assert most[0]<=16,most
 assert not errors,errors
 b.close()
 print('PASS')
