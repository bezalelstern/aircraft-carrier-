import cairosvg,fitz,math,html
from bidi.algorithm import get_display
from pathlib import Path
ink='#112f46';grey='#658093';lite='#b1c7cf';blue='#127287';rust='#bc5426';pale='#e1edf0';white='#ffffff';dark='#355469'
out=fitz.open()
def emit(u):s.append(u)
def start(i,name):
 global s,num
 num=i;s=['<svg xmlns="http://www.w3.org/2000/svg" width="841mm" height="594mm" viewBox="0 0 841 594" font-family="DejaVu Sans" stroke-linejoin="round">']
 box(0,0,841,594,white,white);box(10,10,821,574,'none',ink,.6)
 txt(25,32,'CVN  78    /    USS GERALD R. FORD',10,ink,'start',1);txt(815,32,name,10,ink,'end',1)
 line(10,43,831,43,ink,.55);line(10,533,831,533,ink,.65)
 for x in [140,360,655]:line(x,533,x,584)
 txt(24,560,'A–0'+str(i),17,ink,'start',1);txt(25,575,'A1    /    REV  01    /    2026',4,grey,'start')
 txt(345,548,'מידות במטרים   •   הדפסה בגודל מלא',5,ink,'end',1)
 txt(345,560,'מידה שפורסמה במקור חיצוני',4.6,blue,'end');txt(345,573,'≈  אומדן חזותי או הנחת מידול',4.6,rust,'end')
 txt(640,548,'שרטוטי עזר למידול חיצוני  •  אינם תכניות ייצור',5,ink,'end',1)
 txt(640,561,'תצלומי צי ארה״ב מ־19 במרץ 2023   /   DVIDS 7694421',4.5,grey,'end')
 txt(640,573,'נתוני הצי והמספנה   •   הגבהים מעל קו המים משוערים',4.5,grey,'end')
 txt(815,548,'בקרת הדפסה  •  אורך הקו 100 מ״מ',4.6,ink,'end')
 line(690,565,790,565,ink,.75)
 for x in [690,790]:line(x,562,x,568)
def save():
 emit('</svg>');svg=''.join(s);Path(f'sheets/A-0{num}.svg').write_text(svg)
 pdf=fitz.open(stream=cairosvg.svg2pdf(bytestring=svg.encode()),filetype='pdf');out.insert_pdf(pdf)
 pdf[0].get_pixmap(matrix=fitz.Matrix(.42,.42)).save(f'/tmp/a{num}.png')
def g(x,y,k=1,l=None):emit(f'<g transform="translate({x} {y}) scale({k} {k if l is None else l})">')
def end():emit('</g>')
def line(x,y,a,b,c=grey,w=.25,d=''):
 emit(f'<path d="M{x} {y} L{a} {b}" stroke="{c}" stroke-width="{w}" stroke-dasharray="{d or "none"}"/>')
def box(x,y,a,b,f='none',c=ink,w=.25):emit(f'<rect x="{x}" y="{y}" width="{a}" height="{b}" fill="{f}" stroke="{c}" stroke-width="{w}"/>')
def poly(p,f=pale,c=ink,w=.3):emit('<polygon points="'+' '.join(f'{a},{b}' for a,b in p)+f'" fill="{f}" stroke="{c}" stroke-width="{w}"/>')
def circ(x,y,r,f=white,c=ink,w=.2):emit(f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" stroke="{c}" stroke-width="{w}"/>')
def txt(x,y,t,h=5,c=ink,a='middle',b=0):emit(f'<text x="{x}" y="{y}" font-size="{h}" font-weight="{700 if b else 400}" text-anchor="{a}" fill="{c}">{html.escape(get_display(t))}</text>')
def dim(x,a,y,t,est=False):
 c=rust if est else blue;line(x-3,y,a+3,y,c,.32)
 for u in [x,a]:line(u,y-4,u,y+4,c);line(u-1.7,y+1.7,u+1.7,y-1.7,c,.6)
 txt((x+a)/2,y-2.6,t,5,c,'middle',1)
def vd(x,y,b,t,est=False):
 emit(f'<g transform="translate({x} {b}) rotate(-90)">');dim(0,b-y,0,t,est);end()
def title(y,t,scale,x=811):
 txt(x,y,t,6,ink,'end',1);txt(x,y+8,scale,4.1,blue,'end')
def bar(x,y,m,k):
 for i in range(4):box(x+i*m*k,y,m*k,2.8,ink if i%2==0 else white)
 for i in [0,2,4]:txt(x+i*m*k,y+9,str(m*i),4)
 txt(x+4*m*k+12,y+9,'m',4)
def grid(y,h):
 for j in range(0,326,25):
  x=83+j*2;line(x,y,x,y+h,lite,.19,'3 2');txt(x,y+h+6,str(j),3.7,grey)
def island(front=False,detail=False,mirror=False):
 w=4.572 if front else 9.144
 box(-w,-21.946,2*w,21.946,'#f2f6f7',ink,.16)
 for j in range(1,9):line(-w,-2.44*j,w,-2.44*j,grey,.055)
 for a in [-w+.4,w-1.1]:box(a,-11,.55,11,pale,grey,.06)
 for j in range(4):
  a=-w+1.6+j*(2*w-3.2)/4
  box(a,-2.05,.9,2,white,ink,.07);circ(a+.45,-1.45,.15,pale,ink,.04)
 for y,b in [(-8,1.4),(-12,2.7),(-15.45,2.3),(-19,1.1)]:
  r=w+b
  poly([(-r,y),(-r+.65,y+2.4),(r-.65,y+2.4),(r,y)],pale,ink,.12)
  box(-r-.28,y+2.4,2*r+.56,.25,grey,ink,.07)
  if y<-9:
   N=12 if front else 18
   for i in range(N):
    a=-r+.23+i*(2*r-.46)/N;box(a,y+.24,(2*r-.46)/N-.12,1.07,dark,ink,.055)
  for sign in (-1,1):
   x=sign*r;line(x,y+1.45,x,y+2.4,ink,.08)
 for sign in [-1,1]:
  u=sign*(w-1.25);box(u-1.4,-22.4,2.8,.5,grey,ink,.07);circ(u,-23.42,1.02,white,ink,.12)
 poly([(-2,-21.95),(-1.15,-30),(.94,-30),(2,-21.95)],pale,ink,.15)
 for j,r in enumerate([4.1,3.1,5.9,2.45]):
  y=-24.5-j*2.8;box(-r,y,r*2,.32,grey,ink,.09)
  for sign in [-1,1]:
   line(sign*r,y,0,y+2,ink,.085);line(sign*(r-.22),y,sign*(r-.22),y-1.45,ink,.09)
 box(-.35,-36,.7,6,pale,ink,.1);circ(0,-32,1.5,white,ink,.12);line(0,-36,0,-38,ink,.13)
 if not front:
  g(0,0,-1 if mirror else 1,1);txt(0,-2.95,'78',2.95,dark,'middle',1);end()
 if detail:
  for a in [-w+1.1,w-1.7]:
   for j in range(20):line(a,-3-j*.22,a+.45,-3-j*.22,grey,.045)
  for x in [-3,3]:box(x-.5,-7,1,.7,pale,grey,.06)
def profile(port=False):
 g(73,-20);island(mirror=port);end()
 poly([(4,-19),(336,-19),(332,-14),(326,-10),(321,-5),(320,0),(23,0),(14,-3),(10,-9),(5,-12)],'#edf3f5',ink,.4)
 poly([(4,-19),(336,-19),(324,-14),(302,-10),(265,-9),(218,-10),(100,-10),(53,-11),(21,-9),(4,-14)],'#c8dbe1',grey,.18)
 poly([(13,-5),(318,-5),(322,-6),(320,0),(23,0)],'#dae6eb',grey,.16)
 for x in range(26,317,9):line(x,-9,x,-1,lite,.12)
 for x in range(36,296,17):box(x,-7.4,2.4,.84,dark,ink,.1)
 for x,b in ([(44,36),(97,51),(172,57),(248,38)] if port else [(4,28),(39,46),(144,17),(205,35),(256,36)]):
  poly([(x,-18.7),(x+b,-18.7),(x+b-4,-13),(x+b-9,-11.4),(x+6,-11.4),(x,-14)],pale,ink,.26)
  box(x,-16,b,1,white,ink,.17)
  for j in range(2,b-2,3):line(x+j,-14.9,x+j+1.6,-12.8,grey,.14)
 for x in ([20] if port else [125,181]):
  box(x-13,-18.8,26,10.2,dark,ink,.3);box(x-12,-18.5,24,8.6,grey,ink,.2)
  for j in range(1,9):line(x-12,-18.6+j,x+12,-18.6+j,lite,.12)
  box(x-14,-9.6,28,1.3,white,ink,.22)
 box(0,-20,337.11,1.4,pale,ink,.36)
 for j in range(2,335,2):line(j,-20,j,-18.6,grey,.13)
 for a,b in [(2,32),(39,66),(201,253),(273,310)]:
  line(a,-21,b,-21,ink,.15)
  for j in range(a,b,2):line(j,-21,j,-20,ink,.13)
 for x in [10,55,230,277]:
  box(x,-23,4,3,white,ink,.2);circ(x+2,-23,1.5,white,ink,.22)
 if not port:txt(298,-10.8,'78',4.8,dark,'middle',1)
 line(-7,0,345,0,blue,.5)
def plan():
 P=[(112,309),(124,307),(130,267),(184,267),(206,251),(380,251),(397,257),(568,257),(624,244),(690,244),(765,296),(824,301),(974,317),(978,380),(781,396),(725,438),(130,438),(127,399),(117,399)]
 p=[((x-112)*337.1088/866,(y-348)*78.0288/194) for x,y in P]
 poly(p,'#f0f5f6',ink,.5)
 for (x,y),(a,b) in zip(p,p[1:]+p[:1]):
  z=math.atan2(b-y,a-x);l=math.hypot(a-x,b-y)
  emit(f'<g transform="translate({x} {y}) rotate({math.degrees(z)})">');line(0,1.3,l,1.3,grey,.18)
  for j in range(1,int(l),3):line(j,0,j,1.3,grey,.15)
  end()
 for x in range(20,305,8):
  for y in range(-24,25,6):
   if x<244 or abs(y)<13:circ(x,y,.16,grey,grey,.04)
 line(-4,0,341,0,blue,.16,'7 1 1 1')
 for y in [-6,6]:
  line(205,y,328,y,grey,.5);line(199,y+2,321,y+2,grey,.2,'3 2')
 emit('<g transform="translate(5 6) rotate(-8.4)">')
 for y in [-10,10]:
  line(0,y,225 if y<0 else 241,y,ink,.65)
  for j in range(4,224,22):line(j,y-1,j,y+1,ink,.44)
 line(0,0,241,0,rust,.7,'12 4')
 for j in [31,36,41]:line(j,-12,j,12,grey,.23)
 for j in [104,147]:box(j,-10,3,10,'none',grey,.25)
 end()
 for j in [0,1]:line(70+30*j,-17-8*j,213+10*j,-34-2*j,grey,.42)
 for x,y in [(20,-24),(125,27),(181,27)]:
  box(x-12.95,y-7.925,25.9,15.85,'#f8e8dd',rust,.36)
  box(x-12.4,y-7.4,24.8,14.8,'none',rust,.15)
  for a in [-1,1]:line(x+a*10,y-7,x+a*10,y+7,rust,.13)
  txt(x,y+1.3,'LIFT',3.4,rust)
 box(63.856,20.428,18.288,9.144,pale,blue,.45)
 box(61,19,24,12,'none',blue,.18);circ(73,25,2.3,white,blue,.25)
 for a in [55,89,206,214]:circ(a,25,2,pale,ink,.28)
 emit('<g transform="translate(329 0) rotate(-90)">');txt(0,0,'78',10,grey);end()
def face(bow):
 g(25,-20);island(True);end()
 if bow:
  poly([(-41.83,-20),(36.2,-20),(36.2,-18),(26,-16),(18,-12),(7,-7),(1,0),(-1,0),(-7,-7),(-22,-13),(-38,-16)],pale,ink,.22)
  poly([(-13,-19),(13,-19),(10,-15),(3,-7),(0,0),(-3,-7),(-10,-15)],'#c6d9e0',ink,.23)
  for d in [-1,1]:
   for j in [4,8,11]:line(d*j,-18.6,0,-1,grey,.1)
   circ(d*9,-16,1,dark,ink,.1)
  line(0,-18,0,0,ink,.31)
 else:
  poly([(-41.83,-20),(36.2,-20),(36.2,-16),(24,-12),(17,-10),(13,0),(-13,0),(-17,-10),(-32,-13),(-41.83,-17)],pale,ink,.22)
  box(-16,-18,32,12,white,ink,.18);box(-10,-15,20,7,dark,ink,.12)
  for j in [-8,-3,3,8]:box(j,-15,.7,7,pale,ink,.08)
  for j in [-7,-4,-1]:box(-14,j,28,.46,grey,ink,.1)
  for j in [-15,12]:box(j,-13,3,5,pale,ink,.15)
 for a,b in [(-40,-17),(17,35)]:
  for j in range(a,b,2):line(j,-18.6,j+2,-16,grey,.13)
 box(-41.83,-20,78.03,1.4,pale,ink,.21)
 for j in range(-41,36):line(j,-20,j,-18.6,grey,.085)
 box(-13 if bow else -16,-20,26 if bow else 32,1.5,white,ink,.2)
 line(-45,0,45,0,blue,.25);line(0,-26,0,2,blue,.12,'1 .5')
start(1,'תוכנית סיפון ומבט דופן ימין')
title(59,'01    תוכנית סיפון','1 : 500    /    PLAN');dim(83,757.22,67,'337.11 m')
grid(76,183);g(83,166,2);plan();end();vd(60,82.34,238.4,'78.03 m')
txt(420,91,'שמאל הספינה',4.5,grey);txt(790,168,'חרטום',5);txt(420,252,'ימין הספינה',4.5,grey)
line(10,280,831,280,lite,.4);title(300,'02    ימין הספינה','1 : 500    /    STARBOARD')
grid(320,151);g(83,463,2);profile();end()
vd(70,423,463,'≈ 20 m',True);txt(785,465,'קו מים',4.4,blue)
dim(83,229,329,'≈ 73 m',True);line(229,330,229,347,rust,.23,'2 1')
txt(405,361,'מרכז בסיס האי מהירכתיים',5,rust,'end')
bar(83,505,10,2)
txt(812,507,'הסימון הכתום בתוכנית מציין שלוש מעליות מטוסים. המיקומים והסימונים על הסיפון משוערים.',5,ink,'end')
txt(812,519,'קו המתאר הותאם לתצלום עילי. המעטפת כוללת את מלוא האורך והרוחב שפורסמו.',4.6,grey,'end')
save()
start(2,'דופן שמאל, חרטום וירכתיים')
title(60,'03    שמאל הספינה','1 : 500    /    PORT');dim(83,757.22,69,'337.11 m')
g(757.22,208,-2,2);profile(True);end()
txt(52,169,'חרטום',5);txt(787,210,'קו מים',4.5,blue);bar(83,222,10,2)
txt(810,231,'מבט מהים אל דופן שמאל. החרטום פונה שמאלה והאי נמצא בצד הרחוק.',4.8,grey,'end')
line(10,241,831,241,lite,.4);line(420,241,420,533,lite,.4)
for x,bow in [(215,True),(625,False)]:
 title(258,'04    חרטום' if bow else '05    ירכתיים','1 : 250    /    BOW' if bow else '1 : 250    /    STERN',x+176)
 g(x,511,-4 if bow else 4,4);face(bow);end()
 a=x-(36.2 if bow else 41.83)*4;dim(a,a+312.12,269,'78.03 m')
 for z in [a,a+312.12]:line(z,273,z,429,lite,.18,'2 2')
 bar(x-159,518,5,4);txt(x+175,525,'היטל משוער מעל קו המים',4.3,grey,'end')
save()
start(3,'מגדל הפיקוד  /  האי')
title(63,'07    חזית האי','1 : 100    /    FORWARD');title(63,'06    דופן ימין של האי','1 : 100    /    STARBOARD',407)
for x,front in [(211,False),(617,True)]:
 w=45.72 if front else 91.44
 for j in range(10):line(x-148,461-24.384*j,x+148,461-24.384*j,lite,.2,'3 2')
 g(x,461,-10 if front else 10,10);island(front,True);end()
 line(x-155,461,x+155,461,ink,.65);dim(x-w,x+w,482,'9.14 m' if front else '18.29 m')
 for a in [x-w,x+w]:line(a,462,a,482,blue,.26)
 vd(x-147,241.54,461,'21.95 m')
line(420,43,420,533,lite,.4);bar(44,506,2,10)
txt(811,506,'מידות הבסיס וגובה יחידת האי מבוססים על נתוני ההתקנה. התורן מוצג בנפרד מעל היחידה.',5,ink,'end')
txt(811,520,'חלוקת המפלסים, החלונות, הגלריות והאנטנות היא הצעה חזותית למידול.',4.6,grey,'end')
save()
out.save('/mnt/data/Ford-A1.pdf',deflate=True,garbage=4)
d=Path('sheets/Planes');d.mkdir(exist_ok=True)
for n,a,b,x,y,func in [('Top',350,100,6,53,plan),('Right',350,100,6,80,profile),('Left',350,100,344,80,lambda:profile(True)),('Bow',100,100,50,80,lambda:face(True)),('Stern',100,100,50,80,lambda:face(False))]:
 s=[f'<svg xmlns="http://www.w3.org/2000/svg" width="{a*12}" height="{b*12}" viewBox="0 0 {a} {b}" font-family="DejaVu Sans">'];g(x,y,-1 if n in ['Bow','Left'] else 1,1);func();end();emit('</svg>')
 svg=''.join(s);(d/(n+'.svg')).write_text(svg);cairosvg.svg2png(bytestring=svg.encode(),write_to=str(d/(n+'.png')))
(d/'README.txt').write_text('''CVN 78 | Reference planes, 12 px per metre. Exterior approximations only.
Top, Right, Left = 350 x 100 m. Bow and Stern = 100 x 100 m.
Side elevations and end views have waterline 20 m above canvas bottom.
Top view centreline 53 m below canvas top. End views centred at 50 m.
Stern origin 6 m from left on Right and Top, 6 m from right on Left.
The canvas includes padding. Do not scale the entire canvas to ship length.
The approximate flight deck is 20 m above waterline. Details are illustrative.
''')
