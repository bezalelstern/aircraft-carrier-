"""Measure loaded tire clearance on the actual rig, including missed catches,
and the spray of a wet deck."""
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
    assert not errors,errors
    for case in summary:
        assert case['samples'] > 0 and not case['missing'] and case['worst'] < .01 and case['deep'] > -.01,case
    browser.close()
    print('PASS')
