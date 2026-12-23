"""D15. Local corrections from the independent photo review: R-02, R-04, R-13, R-15."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read())
from collections import Counter
import random
C='49';group('49   D15 | review corrections');arch=hidden('95   D15 | replaced parts');cnt=Counter()
# R-02: the wall is island paint, only the array panels are lighter
paint(bpy.data.objects['Forward | lower radar face'],'Haze Gray Island')
# R-04: port balconies stop at the port edge of the forward radar wall (y -24.03)
for o in visible():
 if col(o).name[:2] not in('25','27','30','31','35') or not re.match(r'(Wing|Lower watch|Watch|Gallery|Port)',o.name):continue
 w=verts(o);a,b=w.min(0),w.max(0)
 if b[2]>32.9 or a[2]<27.3 or b[1]>-18 or b[0]>88.1 or a[1]>-24.03:continue
 if b[1]<-23.95:r='retired';retire(o,arch)
 elif b[0]>84.95:r=cut(o,(0,-24.03,0),(0,1,0),arch)
 else:continue
 cnt[r]+=1
print('R-04',dict(cnt))
# R-13: deflector hinges sit in the deck, painted
for o in visible():
 if re.match(r'JBD 0\d  \|  hinges',o.name):solo(o);w=verts(o);w[:,2]-=.075;setverts(o,w);paint(o,'Gear Gray')
# R-15: unlit lamp glass, individual aim and spacing
random.seed(78);feet=[o for o in visible() if o.name.startswith(('Crown front | lamp foot','Flight control front | lamp foot','Crown flood | lamp foot','Yard | lamp foot'))]
lamps=[o for o in visible() if re.match(r'(Crown front|Flight control front|Crown flood|Yard) \| (lamp body|lamp glass|lamp(\.\d+)?$)',o.name)];n=0
F=np.array([verts(o).mean(0) for o in feet]);own={}
for o in lamps:
 c=verts(o).mean(0);own.setdefault(int(np.linalg.norm((F-c)*[1,1,.4],axis=1).argmin()),[]).append(o)
for i,f in enumerate(feet):
 g=own.get(i,[]);w=verts(f);row=np.array([0,1,0.]);d=row*random.uniform(-.1,.1);solo(f);setverts(f,w+d)
 if not g:continue
 body=min(g,key=lambda o:'glass' in o.name);p=verts(body).mean(0);R=np.array((Matrix.Rotation(math.radians(random.uniform(-28,28)),3,'Z')@Matrix.Rotation(math.radians(random.uniform(4,30)),3,'Y')))
 for o in g:solo(o);setverts(o,(verts(o)-p)@R.T+p+d);n+=1
g_=bpy.data.materials['Lamp Glass'];b_=next(n for n in g_.node_tree.nodes if n.type=='BSDF_PRINCIPLED');b_.inputs['Base Color'].default_value=(*ML.M['Lamp Glass'][1],1);b_.inputs['Roughness'].default_value=ML.M['Lamp Glass'][2];g_.diffuse_color=(*ML.M['Lamp Glass'][1],1);g_['Source']=ML.M['Lamp Glass'][4]
for o in visible():
 if mat(o)=='Lamp Glass':o.color=(*ML.M['Lamp Glass'][1],1)
print('R-15 lamps',n,'feet',len(feet))
bad=health();print('open or inverted',len(bad),bad[:8])
save('D15','Radar wall paint, balcony ends, deflector hinges, lamp aim')
