from playwright.sync_api import sync_playwright
from pathlib import Path
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/tmp/ch',args=['--no-sandbox'])
 for ref in [True,False]:
  w=1840 if ref else 1960
  t=b.new_page(viewport={'width':w,'height':800})
  title='סיפון הטיסה במבט־על' if ref else 'סיפון הטיסה מקרוב'
  s=f"""<!doctype html><meta charset=utf-8><style>*{{box-sizing:border-box}}body{{margin:0;background:#102332;color:#f5f8fa;font: bold 26px Arial}}header,footer,figcaption{{display:flex;align-items:center;justify-content:space-between;padding:0 32px}}header{{height:102px;font-size:44px}}footer{{height:74px;color:#b6cbd5;font-weight:400;font-size:24px}}figure{{margin:0;position:relative;overflow:hidden;background:#2f4150}}img{{display:block;width:100%}}b{{color:#9ee6d2;font: bold 25px Arial;letter-spacing:2px}}figcaption{{height:61px;background:#183247}}main{{display:grid;grid-template-columns:{'100%' if ref else '1fr 1fr'};gap:9px}}i{{display:block;height:4px;background:#9ee6d2;width:70px;position:absolute;right:32px;top:90px}}</style>
  <header><b>CVN 78　 /　 FORD　　 B01</b><span dir=rtl>{title}</span></header><i></i><main>"""
  pics=[('topB.jpg','תצלום ייחוס של הצי האמריקאי','01  /  REFERENCE'),('proxy-plan.png','מודל בלנדר','02  /  MODEL')] if ref else [('deck-forward.png','מסילות החרטום וסימון 78','01  /  BOW'),('proxy-lift.png','מעלית אחורית בדופן ימין ורשת ביטחון','02  /  LIFT'),('deck-waist.png','מפגש המסילות עם מסלול הנחיתה','03  /  WAIST'),('deck-fittings.png','לוח הסטה מקופל ונקודות עיגון','04  /  DETAIL')]
  for src,label,idx in pics:
   s+=f'<figure><figcaption><b>{idx}</b><span dir=rtl>{label}</span></figcaption><img src="{src}"></figure>'
  s+='</main><footer><span>U.S. Navy  /  Jackson Adkins　 •　 DVIDS 7694421</span><span dir=rtl>החרטום מימין. זווית הצילום וקנה המידה מקורבים.</span></footer>' if ref else '</main><footer><span>BLENDER　 /　 SOLID VIEW</span><span dir=rtl>הצבעים להמחשה בתצוגה בלבד. מיקומי הפרטים הקטנים משוערים.</span></footer>'
  path=Path('/tmp/cardB.html');path.write_text(s)
  t.goto(path.as_uri());assert t.evaluate('Array.from(document.images).every(q=>q.naturalWidth>0)')
  t.screenshot(path='/mnt/data/Ford-B01-'+('Compare' if ref else 'Details')+'.jpg',full_page=True,quality=97)
  t.close()
