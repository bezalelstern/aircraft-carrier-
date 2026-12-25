"""Measure loaded tire clearance on the actual rig, including missed catches,
the spray of a wet deck, and the tires and smoke of the E-2D and MH-60."""
from pathlib import Path
import os
from playwright.sync_api import sync_playwright
dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width':640,'height':360})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '180000')))
    errors = []
    page.on('pageerror',lambda e: errors.append(str(e)[:250]))
    page.on('console',lambda e: errors.append(e.text[:250]) if e.type=='error' else None)
    page.goto((dist/'Ford-Experience.html').as_uri()+'?qa&weather=storm')
    page.wait_for_function('!!window.flightQA')
    summary = page.evaluate("""() => {
      const qa=flightQA, cases=[]
      for (const aim of [null,-12,0,10,22]){
        qa.start(aim===null?'launch':'landing')
        if (aim!==null) {
          let o=document.querySelector('[aria-label=Touchdown]')
          o.value=aim;o.oninput();o.onchange()
        }
        let worst=0,time=0,samples=0,missing=0,deep=0,down=null
        for (let i=600; i<=1140; i++) {
          qa.seek(i/60)
          const a=qa.state()
          for (const [loaded,gap,shadow] of a.contact) if(loaded){
            samples++
            down??=i/60
            if(!shadow)missing++
            deep=Math.min(deep,gap)
            // In a gust one wheel touches first. Half a second later all carry load.
            if((aim===null||i/60>down+.5)&&Math.abs(gap)>worst) {worst=Math.abs(gap);time=i/60}
          }
        }
        cases.push({aim,worst,time,samples,missing,deep})
      }
      return cases
    }""")
    print(summary,flush=True)
    for wet in (100, 0):
        samples = page.evaluate("""wet => {
          const input=document.getElementById('mix')
          input.value=wet; input.dispatchEvent(new Event('input'))
          const qa=flightQA
          qa.start('landing')
          const aim=document.querySelector('[aria-label=Touchdown]')
          aim.value=0;aim.oninput();aim.onchange()
          qa.seek(13.76);shot(null,17.76)
          return [13.76,10,13.76,21].map(t=>{
            qa.seek(t)
            const {spray,contact}=qa.state()
            return [spray,contact]
          })
        }""",wet)
        assert samples[0] == samples[2]
        assert [s[0] for s in samples] == [bool(wet),False,bool(wet),False],samples
    # The other types. The weight presses each tire by 1 to 6 cm, and none hangs in the air.
    guests = page.evaluate("""() => {
      const qa=flightQA, out={}, choose=n=>[...document.querySelectorAll('#plane button')].find(b=>b.textContent===n).click()
      const wet=document.getElementById('mix');wet.value=0;wet.dispatchEvent(new Event('input'));
      for(const n of ['F/A-18F','E-2D']){
        choose(n);document.querySelector('#landing').click()
        const td=qa.td()
        out[n+' smoke']=[-.1,.3,8].map(s=>{qa.seek(td+s);return qa.smoking()})
      }
      qa.seek(30);out['E-2D']=qa.state().guestContact
      for(const n of ['MH-60R','MH-60S']){
        choose(n);document.querySelector('#landing').click();qa.seek(10);out[n]=qa.state().guestContact
      }
      return out
    }""")
    print(guests,flush=True)
    for name in ('F/A-18F','E-2D'):
        assert guests[name+' smoke'] == [False,True,False],guests
    for name,wheels in (('E-2D',4),('MH-60R',4),('MH-60S',3)):
        assert len(guests[name]) == wheels
        for loaded,gap,shadow in guests[name]:
            assert loaded and shadow and -.06 < gap < -.01,(name,guests[name])
    assert not errors,errors
    for case in summary:
        assert case['samples'] > 0 and not case['missing'] and case['worst'] < .01 and case['deep'] > -.01,case
    browser.close()
    print('PASS')
