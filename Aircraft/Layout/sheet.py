import json,math,numpy as np
from PIL import Image,ImageDraw,ImageFont
from plan import LA,CAT,LIFT,put
f=lambda z,b=1:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans%s.ttf'%('-Bold' if b else ''),z)
L=json.load(open('layouts.json'));px=lambda g:[((x-168)*6+1050,285-y*6) for x,y in g.exterior.coords]
def pane(k,title,sub):
 im=Image.open(f'/tmp/v/top{k}.jpg').convert('RGB');o=Image.new('RGBA',im.size);d=ImageDraw.Draw(o)
 if k=='B':
  for g,c in((LA,(255,205,60)),(CAT,(90,220,255))):d.polygon(px(g),fill=(*c,46),outline=(*c,230),width=3)
  j=put((219,4.25,1.5),'spread');d.polygon(px(j),fill=(90,220,255,150),outline=(255,255,255,255),width=2);d.text((1330,226),'L1',fill='white',font=f(20),anchor='mm',stroke_width=2,stroke_fill='black')
  q=put((185,-.5,1.5));d.line(px(q),fill=(90,220,255,255),width=2);d.text((1152,288),'L2',fill='white',font=f(20),anchor='mm',stroke_width=2,stroke_fill='black')
  d.text((700,215),'Landing corridor',fill=(255,225,120),font=f(22),stroke_width=2,stroke_fill='black');d.text((1560,212),'Catapult 2 path',fill=(170,240,255),font=f(22),stroke_width=2,stroke_fill='black')
  d.text((1122,455),'Lift kept free',fill='white',font=f(17),anchor='mm',stroke_width=2,stroke_fill='black')
 else:
  for n,x,y,r in(('E-2D',43,-26.5,9),('E-2D',212,18.5,9),('E-2D',214.6,4.3,9),('H-60',46.4,29,7),('H-60',55.5,-23,7),('H-60',121.5,28.6,9),('H-60',180,28.3,9),('H-60',209.5,36.8,9)):
   X,Y=(x-168)*6+1050,285-y*6;d.ellipse((X-r*6,Y-r*6,X+r*6,Y+r*6),fill=(255,255,255,26),outline=(255,255,255,210),width=2);d.text((X,Y),n,fill='white',font=f(17),anchor='mm',stroke_width=2,stroke_fill='black')
 for i,(x,y,h) in L[k].items():d.text(((x-168)*6+1050,285-y*6),i,fill=(255,240,90),font=f(19),anchor='mm',stroke_width=2,stroke_fill='black')
 im=Image.alpha_composite(im.convert('RGBA'),o).convert('RGB');R=Image.new('RGB',(2100,570+58),(20,40,60));t=ImageDraw.Draw(R);t.text((16,14),title,fill='white',font=f(26));t.text((2084,18),sub,fill=(200,215,230),font=f(20,0),anchor='ra');R.paste(im,(0,58));return R
a=pane('A','Layout A: parked, as photographed in March 2023','34 F/A-18F. Circles: E-2D and H-60 in the photograph, no model yet');b=pane('B','Layout B: flight operations','22 parked + L1 launching, L2 waiting. Corridors include clearance')
S=Image.new('RGB',(2100,a.height*2+12),'white');S.paste(a,(0,0));S.paste(b,(0,a.height+12));S.save('/tmp/v/Deck-Layout-Plan.jpg',quality=92)
