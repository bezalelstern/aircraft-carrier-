"""F05. The hangar of F04 looks like the photos in Docs/Hangar-References.md: cream stiffened walls with signs, cable runs and stored goods,
a white overhead with close beams and lamps that follow them, racks of drop tanks in the corners, a dark deck with broken lines and crosses.
Runs on F04. Openings, deck height, overhead height, width, ends and lamp places stay. Where a thing stands is an estimate. X forward, Y port, Z up."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
GRP='62   F05 | hangar';C='62';group(GRP)
LIFTS=json.loads(next(p for p in (HERE_/'Motion.json',*(q/'Ford/Data/Motion.json' for q in HERE_.parents)) if p.exists()).read_text())['lifts']
HW,HD,HL,GG,BG,CR='Hangar White','Hangar Deck','Hangar Light','Gear Gray','Bay Gray','Hangar Cream'
X0,X1,W=40.,222.,13.75;F,T=9.475,17.42
# everything inside is made again. The plates beside the frames stay
n=0
for o in visible():
 if o.name.startswith('Hangar | ') and 'side plates' not in o.name:bpy.data.objects.remove(o,do_unlink=True);n+=1
print('replaced',n)
for m in(HW,HD):
 if m in bpy.data.materials and not bpy.data.materials[m].get('F05'):bpy.data.materials.remove(bpy.data.materials[m])
class Part:
 def __init__(s,n):s.n=n;s.m={}
 def __call__(s,p,m):return s.m.setdefault((p,m),MB())
 def done(s):return [b.make('%s | %s'%(s.n,p),m) for (p,m),b in s.m.items()]
H=Part('Hangar')
def bx(p,m,x0,x1,y0,y1,z0,z1):H(p,m).box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0))
bays=[(L['centre'][0],1 if L['centre'][1]>0 else -1) for L in LIFTS]
bx('deck',HD,X0,X1,-W-.1,W+.1,F-.16,F)
bx('overhead',HW,X0,X1,-W-.1,W+.1,T,T+.14)
for x in(X0-.2,X1):bx('end walls',CR,x,x+.2,-W-.1,W+.1,F-.16,T+.1)
def spans(s,g=10.93):
 """the wall between the openings of one side"""
 a=X0;r=[]
 for c in sorted(c for c,q in bays if q==s):r.append((a,c-g));a=c+g
 return r+[(a,X1)]
side=lambda s,a,b:sorted((s*(W-a),s*(W-b)))   # a band at a wall, metres from it
R=np.random.default_rng(78);XD=142.
# walls: close vertical stiffeners, a frame every 2.4 m, a gray base
for s in(1,-1):
 for a,b in spans(s):
  bx('walls',CR,a,b,*side(s,0,-.12),F-.05,T+.05);bx('wall base',GG,a+.02,b-.02,*side(s,.03,0),F-.02,F+.28)
  for x in np.arange(X0+.6,X1,.6):
   if a+.2<x<b-.2:
    k=round((x-X0-1.2)/.6)%4==0
    if k:bx('wall frames',CR,x-.05,x+.05,*side(s,.24,0),F-.02,T+.02);bx('wall frames',CR,x-.13,x+.13,*side(s,.28,.24),F-.02,T+.02)
    else:bx('wall ribs',CR,x-.02,x+.02,*side(s,.11,0),F+.1,T+.02)
  bx('wall stringers',CR,a+.05,b-.05,*side(s,.14,0),14.2,14.28)
  # runs of cable and thin pipe
  for z,r,d,m in((15.75,.035,.33,GG),(15.86,.035,.33,GG),(15.97,.028,.33,BG),(13.3,.05,.34,CR),(12.62,.03,.32,CR),(12.5,.03,.32,GG)):H('wall runs',m).tube((a+.1,s*(W-d),z),(b-.1,s*(W-d),z),r,6)
# overhead: a flat beam every 1.2 m across the hangar, a deep frame every 9.6 m, two girders along
for x in np.arange(X0+.6,X1,1.2):bx('beams',HW,x-.02,x+.02,-W,W,T-.3,T+.02);bx('beams',HW,x-.11,x+.11,-W,W,T-.335,T-.3)
for x in np.arange(X0+4.2,X1,9.6):bx('frames',HW,x-.04,x+.04,-W,W,T-.72,T+.02);bx('frames',HW,x-.2,x+.2,-W,W,T-.78,T-.72)
for y in(-7.3,7.3):bx('girders',HW,X0,X1,y-.03,y+.03,T-.6,T+.02);bx('girders',HW,X0,X1,y-.15,y+.15,T-.65,T-.6)
for y,r,m in((-12.6,.07,HW),(-12.35,.04,GG),(-9.1,.045,HW),(-5.6,.03,GG),(-1.9,.04,HW),(1.5,.03,GG),(1.75,.03,GG),(5.7,.05,HW),(9.3,.03,GG),(12.2,.05,HW),(12.55,.08,HW)):H('overhead pipes',m).tube((X0+.1,y,T-.42),(X1-.1,y,T-.42),r,6)
# long lamps between the beams and in line with them, at the places the viewer lights from
for i in range(37):
 x=42.4+4.8*i
 for y in(-11.,-3.67,3.67,11.):bx('lamp housings',GG,x-.17,x+.17,y-.72,y+.72,T-.5,T-.37);bx('lamps',HL,x-.13,x+.13,y-.68,y+.68,T-.535,T-.5)
# the division door between the two bays stands open
for s in(1,-1):
 bx('division door',BG,XD-.22,XD+.22,*sorted((s*(W-3.4),s*W)),F,T-.7)
 for y in np.arange(W-3.1,W,.62):bx('division door ribs',BG,XD-.34,XD+.34,*sorted((s*(y-.05),s*(y+.05))),F+.1,T-.75)
 bx('division door edge','Marking Yellow',XD-.26,XD+.26,*sorted((s*(W-3.52),s*(W-3.4))),F,T-.7)
bx('division header',HW,XD-.5,XD+.5,-W,W,T-.95,T-.02);bx('division sill',GG,XD-.3,XD+.3,-W,W,F-.02,F+.012)
# drop tanks: racks of nine in the corner between wall and overhead
for s,x in((1,96.),(1,164.),(1,205.),(-1,60.),(-1,128.),(-1,208.)):
 for i in range(3):
  for j in range(3):
   y,z=s*(W-.95-.84*i),T-1.3-.82*j
   H('spare tanks','Haze Gray').lathe((x-2.9,y,z),(x+2.9,y,z),[(0,.02),(.2,.13),(.8,.26),(1.6,.345),(4.,.345),(5.1,.24),(5.6,.11),(5.8,.02)],12)
 for u in(-1.25,1.05):
  for i in range(4):bx('tank racks',HW,x+u-.04,x+u+.04,*side(s,.55+.84*i-.035,.55+.84*i+.035),T-3.36,T-.3)
  for j in range(3):bx('tank racks',HW,x+u-.05,x+u+.05,*side(s,.5,3.12),T-1.72-.82*j,T-1.655-.82*j)
# on and along the walls. Low things only, no deeper than 0.95 m: wings and tractors pass there
def sign(x,s,z,w,h):
 bx('signs','Sign Green',x-w/2,x+w/2,*side(s,.33,.29),z,z+h)
 for i in range(2):bx('sign text','Marking White',x-w*(.4-.07*i),x+w*(.4-.1*i),*side(s,.338,.32),z+h*(.58-.36*i),z+h*(.78-.36*i))
def crate(x,s,w,h,m,z=F):
 y=side(s,.93,.3);bx('crates',m,x-w/2,x+w/2,*y,z+.12,z+h)
 for u in(-w/2+.06,w/2-.06):bx('crates',m,x+u-.05,x+u+.05,*side(s,.95,.28),z,z+h+.02)
for s in(1,-1):
 for a,b in spans(s):
  x=a+1.9
  while x<b-1.6:
   if abs(x-XD)<2.4:x=XD+2.6;continue
   k=R.choice(['door','crates','shelf','stand','reel','station','box','lockers','free'],p=[.09,.24,.13,.13,.09,.07,.11,.06,.08]);y=s*(W-.24);n=1.
   if k=='door':bx('doors',GG,x-.45,x+.45,*side(s,.26,0),F+.25,F+2.15);bx('door trim',CR,x-.56,x+.56,*side(s,.2,0),F+.14,F+2.26);bx('door handles','White Gear',x+.25,x+.34,*side(s,.32,.26),F+1.1,F+1.35);sign(x,s,F+2.45,.8,.3);n=.7
   elif k=='crates':
    n=0
    for _ in range(int(R.integers(1,4))):
     w=R.uniform(.8,1.5);h=R.uniform(.6,1.15);m=str(R.choice(['Crate Brown','Crate Brown','Gear Gray','White Gear']));crate(x+n+w/2-.6,s,w,h,m)
     if R.random()<.35:crate(x+n+w/2-.6,s,w*.85,R.uniform(.4,.7),str(R.choice(['Crate Brown','Marking Yellow','Haze Gray'])),F+h+.02)
     n+=w+.12
    n-=.6
   elif k=='shelf':
    for u in(-1.,0,1.):
     for d in(.36,.9):bx('shelves','Haze Gray',x+u-.03,x+u+.03,*side(s,d+.03,d-.03),F,F+1.95)
    for j in range(4):
     z=F+.15+.55*j;bx('shelves','Haze Gray',x-1.03,x+1.03,*side(s,.93,.33),z,z+.04)
     if j<3:
      for u in np.arange(-.75,.8,.5):
       if R.random()<.8:bx('goods',str(R.choice(['Crate Brown','White Gear','Gear Gray','Marking Yellow'])),x+u-R.uniform(.12,.22),x+u+R.uniform(.12,.22),*side(s,.85,.42),z+.03,z+R.uniform(.2,.44))
   elif k=='stand':   # a maintenance stand on wheels
    m='Marking Yellow';bx('stands',m,x-.75,x+.75,*side(s,.93,.33),F+1.0,F+1.06);bx('stands',m,x-.75,x+.75,*side(s,.93,.33),F+.22,F+.3)
    for u in(-.7,.7):
     for d in(.36,.9):bx('stands',m,x+u-.03,x+u+.03,*side(s,d+.03,d-.03),F+.2,F+1.9);H('stand wheels','Dark Interior').lathe((x+u,s*(W-d)-.04,F+.11),(x+u,s*(W-d)+.04,F+.11),[(0,.11),(.08,.11)],10)
    for z in(1.45,1.87):bx('stands',m,x-.72,x+.72,*side(s,.93,.87),F+z,F+z+.05)
   elif k=='reel':H('hose reels','Deflector Red').lathe((x,s*(W-.62),F+1.5),(x,s*(W-.3),F+1.5),[(0,.4),(.05,.4),(.051,.28),(.27,.28),(.271,.4),(.32,.4)],16);bx('hose reel stands',GG,x-.08,x+.08,*side(s,.34,0),F,F+1.5);n=.6
   elif k=='station':
    bx('fire stations','Deflector Red',x-.45,x+.45,*side(s,.42,.24),F+.8,F+1.7);n=.8
    H('extinguishers','Deflector Red').lathe((x+.7,s*(W-.4),F+.35),(x+.7,s*(W-.4),F+1.2),[(0,.02),(.02,.1),(.6,.1),(.72,.04),(.85,.03)],10)
   elif k=='box':
    for u in(-.4,.05,.45):
     h=R.uniform(.3,.8);bx('switch boxes',CR if u else GG,x+u-.17,x+u+.17,*side(s,.42,.24),F+1.2,F+1.2+h);H('conduits',GG).tube((x+u,s*(W-.33),F+1.2+h-.05),(x+u,s*(W-.33),15.8),.022,6)
    n=.8
   else:
    w=R.uniform(.9,1.8) if k=='lockers' else 0;n=max(w/2,.5)
    if w:bx('lockers','Haze Gray',x-w/2,x+w/2,*side(s,.8,.3),F,F+1.75)
   x+=n+R.uniform(.8,1.7)
  # higher up: signs, round red signs, ventilation outlets, yellow brackets
  for x in np.arange(a+3.1,b-2,4.8):
   sign(x+R.uniform(-.5,.5),s,F+R.uniform(3.0,3.5),R.uniform(.7,1.4),R.uniform(.28,.45))
   if R.random()<.5:u=x+1.7;H('round signs','Marking Red').lathe((u,s*(W-.29),F+3.2),(u,s*(W-.33),F+3.2),[(0,.24),(.04,.24)],20)
   if R.random()<.45:u=x+2.4;bx('brackets','Marking Yellow',u-.03,u+.03,*side(s,.6,.24),F+4.3,F+4.36);bx('brackets','Marking Yellow',u-.03,u+.03,*side(s,.6,.54),F+4.3,F+4.75);bx('brackets','Marking Yellow',u-.03,u+.03,*side(s,.3,.24),F+3.9,F+4.75)
  for x in np.arange(a+7.,b-3,14.4):bx('ventilation',CR,x-.55,x+.55,*side(s,1.0,.1),15.95,T-.36);bx('ventilation grilles',GG,x-.42,x+.42,*side(s,1.03,.98),16.1,T-.5)
# broken lines: white along the walls, white and red across each opening
def dashes(m,a,b,s,d,w=.11,l=.75,g=.75):
 for x in np.arange(a,b-l*.6,l+g):bx('deck lines',m,x,min(x+l,b),*side(s,d+w,d),F-.01,F+.004)
for s in(1,-1):
 for a,b in spans(s,9.4):dashes('Marking White',a+.3,b-.3,s,1.4)
for c,s in bays:
 dashes('Marking White',c-9.3,c+9.3,s,1.4);dashes('Marking Red',c-9.3,c+9.3,s,3.2)
# tie-down fittings: a dark cup with a steel cross
for x in np.arange(X0+2,X1-1,3.):
 for y in np.arange(-10.5,10.6,3.):
  H('tie-downs','Dark Interior').lathe((x,y,F-.01),(x,y,F+.003),[(0,.13),(.013,.13)],10,False)
  bx('tie-down crosses','Bare Steel',x-.12,x+.12,y-.018,y+.018,F-.01,F+.007);bx('tie-down crosses','Bare Steel',x-.018,x+.018,y-.12,y+.12,F-.01,F+.0075)
# the frame of each opening on the inside
for c,s in bays:
 for e in(-1,1):bx('opening frames',BG,*sorted((c+e*9.62,c+e*9.86)),*sorted((s*12.22,s*12.31)),F+.02,16.9)
 bx('opening frames',GG,c-9.86,c+9.86,*sorted((s*12.16,s*12.31)),16.9,17.1)
made=H.done();print('hangar objects',len(made),'faces',sum(len(o.data.polygons) for o in made))
for m in(HW,HD):bpy.data.materials[m]['F05']=1
bad=health();print('open or inverted',len(bad),bad[:8]);save('F05','Hangar after the reference photos')
