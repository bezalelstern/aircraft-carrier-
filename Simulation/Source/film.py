"""Frames of the director camera from the offline page, 1280 x 720 at 24 fps, without a GPU. About one frame per second on two cores.
Run: python film.py launch 1 21 0 && python film.py landing 2.5 25 1000
Then: ffmpeg -framerate 24 -pattern_type glob -i 'fr/*.jpg' -c:v libx264 -crf 22 -pix_fmt yuv420p Ford-F18F-Simulation.mp4"""
import os,pathlib,sys
from playwright.sync_api import sync_playwright
mode,start,end,first=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]),int(sys.argv[4]); os.makedirs('fr',exist_ok=True)
page_file=pathlib.Path(__file__).resolve().parent.parent/'Ford-F18F-Simulation.html'
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport=dict(width=1280,height=720))
    g.goto(page_file.as_uri()+'#capture'); g.wait_for_function('self.sim&&document.getElementById("load")===null',timeout=300000)
    g.add_style_tag(content='#top,#bar2{display:none!important}#dock{max-width:620px;margin:0;left:24px;bottom:22px}'); g.evaluate(f'sim.setMode("{mode}")')
    for i in range(int((end-start)*24)): g.evaluate(f'()=>{{sim.t={start+i/24};sim.draw()}}'); g.screenshot(path=f'fr/{first+i:05d}.jpg',type='jpeg',quality=92)
