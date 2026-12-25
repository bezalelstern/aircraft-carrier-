"""F04. The hangar behind the three lift openings: open doors, deck, walls, overhead, lamps, one division door between two bays.
Runs on F03. The openings, the threshold and the height of the hangar deck are those of E01. Everything inside is plausible, not measured:
the free space in this hull is 27.5 m wide, the real hangar is wider. X forward, Y port, Z up."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
GRP='61   F04 | hangar';C='61';group(GRP);arch=hidden('95   F04 | replaced parts')
LIFTS=json.loads(next(p for p in (HERE_/'Motion.json',*(q/'Ford/Data/Motion.json' for q in HERE_.parents)) if p.exists()).read_text())['lifts']
HW,HD,HL,GG,BG='Hangar White','Hangar Deck','Hangar Light','Gear Gray','Bay Gray'
X0,X1,W=40.,222.,13.75          # ends and half width of the free space
F,T=9.475,17.42                 # deck, underside of the overhead
# the closed roller doors go
n=0
for o in visible():
 if re.match(r'(Recessed shutter|Shutter joint|Bay \d  \|  panel reveals)$',base(o)):retire(o,arch);n+=1
print('door parts retired',n)
# the hull is a solid with a pocket behind each lift: join the three pockets to one hollow around the hangar
h=bpy.data.objects['Hull • topsides and flared bow'];solo(h);before=len(h.data.polygons)
box_=bpy.data.objects.new('hollow',bpy.data.meshes.new('hollow'));sc.collection.objects.link(box_)
bm=bmesh.new();bmesh.ops.create_cube(bm,size=1);bmesh.ops.scale(bm,vec=(X1-X0+.9,2*W+.4,T-F+.55),verts=bm.verts);bmesh.ops.translate(bm,vec=((X0+X1)/2,0,(T+F)/2),verts=bm.verts);bm.to_mesh(box_.data);bm.free()
m=h.modifiers.new('Hangar','BOOLEAN');m.object=box_;m.operation='DIFFERENCE';m.solver='MANIFOLD';bpy.context.view_layer.update();dg=bpy.context.evaluated_depsgraph_get();dg.update()
me=bpy.data.meshes.new_from_object(h.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);h.modifiers.clear()
me.polygons.foreach_set('material_index',[0]*len(me.polygons))
while len(me.materials)>1:me.materials.pop(index=len(me.materials)-1)
me.name=h.data.name;h.data=me;bpy.data.objects.remove(box_,do_unlink=True)
bm=bmesh.new();bm.from_mesh(me);print('hull faces',before,len(bm.faces),'open edges',sum(not e.is_manifold for e in bm.edges),'materials',[x.name for x in me.materials]);bm.free()
class Part:
 def __init__(s,n):s.n=n;s.m={}
 def __call__(s,p,m):return s.m.setdefault((p,m),MB())
 def done(s):return [b.make('%s | %s'%(s.n,p),m) for (p,m),b in s.m.items()]
H=Part('Hangar')
def bx(p,m,x0,x1,y0,y1,z0,z1):H(p,m).box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0))
bays=[(L['centre'][0],1 if L['centre'][1]>0 else -1) for L in LIFTS]
bx('deck',HD,X0,X1,-W-.1,W+.1,F-.16,F)
bx('overhead',HW,X0,X1,-W-.1,W+.1,T,T+.14)
for x in(X0-.2,X1):bx('end walls',HW,x,x+.2,-W-.1,W+.1,F-.16,T+.1)
def spans(s,g=10.93):
 """the wall between the openings of one side"""
 a=X0;r=[]
 for c in sorted(c for c,q in bays if q==s):r.append((a,c-g));a=c+g
 return r+[(a,X1)]
STEP=2.4;frames=np.arange(X0+1.2,X1,STEP)
for s in(1,-1):
 for a,b in spans(s):
  bx('walls',HW,a,b,*sorted((s*W,s*(W+.12))),F-.05,T+.05)
  bx('wall base',GG,a+.02,b-.02,*sorted((s*(W-.03),s*W)),F-.02,F+.35)
  for x in frames:
   if a+.3<x<b-.3:
    bx('wall frames',HW,x-.05,x+.05,*sorted((s*(W-.24),s*W)),F-.02,T+.02);bx('wall frames',HW,x-.14,x+.14,*sorted((s*(W-.28),s*(W-.24))),F-.02,T+.02)
  for z in(12.1,14.7):bx('wall stringers',HW,a+.05,b-.05,*sorted((s*(W-.12),s*W)),z-.05,z+.05)
# overhead: beams across, girders along, and what hangs under them
for x in frames:
 bx('beams',HW,x-.03,x+.03,-W,W,T-.46,T+.02);bx('beams',HW,x-.16,x+.16,-W,W,T-.51,T-.46)
for y in(-9.1,0,9.1):bx('girders',HW,X0,X1,y-.04,y+.04,T-.68,T+.02);bx('girders',HW,X0,X1,y-.2,y+.2,T-.74,T-.68)
for y,r,m in((-12.3,.13,GG),(-11.8,.08,HW),(-5.2,.09,'Deflector Red'),(5.2,.09,'Deflector Red'),(11.7,.13,GG),(12.25,.08,HW),(2.3,.07,HW)):H('overhead pipes',m).tube((X0+.1,y,T-.66),(X1-.1,y,T-.66),r,8)
for y in(-7.3,7.3):bx('cable trays',GG,X0+.2,X1-.2,y-.28,y+.28,T-.62,T-.56)
rows=(-11.0,-3.7,3.7,11.0)
for i,x in enumerate(frames[:-1]):
 if i%2:continue
 for y in rows:bx('lamp housings',GG,x+STEP/2-.72,x+STEP/2+.72,y-.19,y+.19,T-.60,T-.47);bx('lamps',HL,x+STEP/2-.68,x+STEP/2+.68,y-.15,y+.15,T-.635,T-.60)
# the division door between the two bays stands open: a leaf at each side, a deep header, a sill
XD=142.
for s in(1,-1):
 bx('division door',BG,XD-.22,XD+.22,*sorted((s*(W-3.4),s*W)),F,T-.7)
 for y in np.arange(W-3.1,W,.62):bx('division door ribs',BG,XD-.34,XD+.34,*sorted((s*(y-.05),s*(y+.05))),F+.1,T-.75)
 bx('division door edge','Marking Yellow',XD-.26,XD+.26,*sorted((s*(W-3.52),s*(W-3.4))),F,T-.7)
bx('division header',HW,XD-.5,XD+.5,-W,W,T-.95,T-.02);bx('division sill',GG,XD-.3,XD+.3,-W,W,F-.02,F+.012)
# doors, lockers, hose reels and extinguishers along the walls, away from the openings
R=np.random.default_rng(78)
for s in(1,-1):
 for a,b in spans(s):
  x=a+2.6
  while x<b-2.4:
   if abs(x-XD)<2.2:x=XD+2.4;continue
   k=R.choice(['door','lockers','reel','station','box','none'],p=[.18,.24,.16,.12,.18,.12]);y=s*(W-.24)
   if k=='door':bx('doors',GG,x-.55,x+.55,*sorted((y,s*W)),F+.25,F+2.25);bx('door trim',BG,x-.63,x+.63,*sorted((s*(W-.2),s*W)),F+.17,F+2.33);bx('door handles','White Gear',x+.3,x+.4,*sorted((s*(W-.3),s*(W-.2))),F+1.1,F+1.35)
   elif k=='lockers':
    w=R.uniform(1.2,2.6);bx('lockers',str(R.choice([GG,'Haze Gray'])),x-w/2,x+w/2,*sorted((s*(W-.95),s*(W-.3))),F,F+R.uniform(1.,1.9));x+=w/2
   elif k=='reel':H('hose reels','Deflector Red').lathe((x,s*(W-.62),F+1.5),(x,s*(W-.3),F+1.5),[(0,.42),(.05,.42),(.051,.3),(.27,.3),(.271,.42),(.32,.42)],16);bx('hose reel stands',GG,x-.08,x+.08,*sorted((s*(W-.34),s*W)),F,F+1.5)
   elif k=='station':
    bx('fire stations','Deflector Red',x-.7,x+.7,*sorted((s*(W-.42),s*(W-.24))),F+.7,F+1.9)
    for u in(-.95,1.0):H('extinguishers','Deflector Red').lathe((x+u,s*(W-.4),F+.35),(x+u,s*(W-.4),F+1.2),[(0,.02),(.02,.1),(.6,.1),(.72,.04),(.85,.03)],10)
   elif k=='box':bx('switch boxes','White Gear',x-.35,x+.35,*sorted((s*(W-.42),s*(W-.24))),F+1.3,F+2.2);bx('conduits',GG,x-.04,x+.04,*sorted((s*(W-.32),s*(W-.24))),F+2.2,T-.5)
   x+=R.uniform(1.9,3.3)
# spare drop tanks in the overhead, over the free middle and at the ends
for x in(48.5,140.,149.8,205.):
 for y in(-1.45,1.45):
  H('spare tanks','Haze Gray').lathe((x-3.4,y,T-1.32),(x+3.4,y,T-1.32),[(0,.02),(.25,.13),(.9,.27),(1.9,.36),(4.6,.36),(5.9,.26),(6.55,.12),(6.8,.02)],16)
  for u in(-1.2,1.2):bx('tank racks',GG,x+u-.06,x+u+.06,y-.42,y+.42,T-.99,T-.9);bx('tank racks',GG,x+u-.04,x+u+.04,y-.04,y+.04,T-1.0,T-.6)
# safety lines, set back at the openings, and tie-down fittings
for s in(1,-1):
 for a,b in spans(s,9.4):bx('safety lines','Marking Yellow',a+.1,b-.1,*sorted((s*(W-1.42),s*(W-1.3))),F-.01,F+.004)
for x in np.arange(X0+2,X1-1,3.6):
 for y in np.arange(-10.8,10.9,3.6):H('tie-downs','Dark Interior').lathe((x,y,F-.01),(x,y,F+.003),[(0,.11),(.013,.11)],8,False)
# the frame of each opening on the inside
for c,s in bays:
 for e in(-1,1):bx('opening frames',BG,*sorted((c+e*9.62,c+e*9.86)),*sorted((s*12.22,s*12.31)),F+.02,16.9)
 bx('opening frames',GG,c-9.86,c+9.86,*sorted((s*12.16,s*12.31)),16.9,17.1)
# two slots beside the starboard frames, dark until now, would show the hangar wall
for x0,x1 in((116.2,117.5),(191.8,193.2)):bx('side plates','Haze Gray Hull',x0,x1,-20.37,-20.2,6.95,18.7)
made=H.done();print('hangar objects',len(made),'faces',sum(len(o.data.polygons) for o in made))
bad=health();print('open or inverted',len(bad),bad[:8]);save('F04','Hangar behind the open lift doors')
