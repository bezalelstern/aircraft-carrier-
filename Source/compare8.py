from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/ch',args=['--no-sandbox'])
 t=b.new_page(viewport={'width':1440,'height':1000})
 for i,(name,desc,src,x,y,width) in enumerate([('Stern','ירכתיים  •  חלל מדורג ומפלסי ביניים','high7694418.jpg',577,815,1380),('Bays','דופן ימין  •  מגרעת המעלית וקורות תמיכה','1.jpg',925,856,1005),('Bow','חרטום  •  פתחים ומרפסות צד','1.jpg',3090,939,1690)],6):
  k=1440/width
  s=f"""<!doctype html><meta charset=utf-8><style>*{{box-sizing:border-box}}body{{margin:0;background:#112837;color:#fff;font: bold 27px Arial}}header,footer{{display:flex;align-items:center;justify-content:space-between;padding:0 35px}}header{{height:92px;font-size:38px}}footer{{height:70px;color:#b6cbd5;font-weight:400;font-size:23px}}section{{height:570px;overflow:hidden;position:relative}}img{{position:absolute;width:100%}}b{{color:#83e0cf;font: bold 26px Arial;letter-spacing:2px}}label{{position:absolute;top:0;left:0;padding:13px 26px;background:#112837ef;border-bottom-right-radius:12px}}section+section{{margin-top:8px}}</style>
  <header><b>CVN 78　 /　 A0{i}</b><span dir=rtl>{desc}</span></header><section><img src="{src}" style="width:auto;transform-origin:top left;transform:translate({-x*k}px,{-y*k}px) scale({k})"><label>תצלום ייחוס</label></section>"""
  for j in (5,8):
   s+=f'<section><img src="checks/c{j}-pass{i}.png"><label dir="rtl">{"לפני" if j==5 else "אחרי"}　•　A0{j}</label></section>'
  s+=f'<footer><span>{"US Navy / Jackson Adkins  •  DVIDS 7694418" if i==6 else "US Navy  •  Norfolk, 14 April 2017  /  Wikimedia Commons"}</span><span dir="rtl">זווית התצלום מקורבת. שני הרינדורים מאותה מצלמה.</span></footer>'
  page=Path('board.html').resolve();page.write_text(s)
  t.goto(page.as_uri());assert t.evaluate('Array.from(document.images).every(q=>q.naturalWidth>0)')
  t.screenshot(path='/mnt/data/Ford-A08-'+name+'.jpg',full_page=True,quality=95)
