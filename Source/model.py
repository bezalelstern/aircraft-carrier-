import numpy as np,trimesh as t, csv,cairosvg
from shapely.geometry import Polygon
L=337.1088;W=78.0288
# visually sampled edge points from DVIDS 7694421
P=[(112,309),(124,307),(130,267),(184,267),(206,251),(380,251),(397,257),(568,257),(624,244),(690,244),(765,296),(824,301),(974,317),(978,380),(781,396),(725,438),(130,438),(127,399),(117,399)]
p=[((x-112)*L/866,(y-348)*W/194) for x,y in P]
with open('Ford/Data/Deck.csv','w') as f:
 w=csv.writer(f);w.writerow(['vertex','x_m_from_aft','y_m_starboard','source_approx_px_x','px_y'])
 for i,((x,y),(u,v)) in enumerate(zip(p,P)):w.writerow([i,round(x,2),round(y,2),u,v])
S=t.Scene()
def add(m,n,c='86949d'):
 m.visual.face_colors=list(bytes.fromhex(c))+[255]
 m.apply_transform(t.transformations.rotation_matrix(-np.pi/2,[1,0,0]))
 assert m.is_volume,n
 S.add_geometry(m,node_name=n,geom_name=n)
def box(n,x,y,z,a,b,h,c='909da5'):
 m=t.creation.box([a,b,h]);m.apply_translation([x,y,z+h/2]);add(m,n,c)
m=t.creation.extrude_polygon(Polygon(p),1.4,engine='earcut');m.apply_translation([0,0,18.6]);add(m,'Deck','414852')
stations=[(5,15,20),(32,19,25),(80,20.42,27),(180,20.42,28),(246,19,25),(282,13,20),(311,6,15),(330,0.4,12)]
v=[];f=[]
for i,(x,b,a) in enumerate(stations):
 for y,z in [(-b,0),(b,0),(a,18.6),(-a,18.6)]:v.append((x,y,z))
 if i:
  for k in range(4):
   r=4*i+k;s=4*i+(k+1)%4;f.extend([[r-4,s-4,s],[s,r,r-4]])
j=len(v)-4;f.extend([[0,2,1],[0,3,2],[j,j+1,j+2],[j,j+2,j+3]])
h=t.Trimesh(v,f);h.fix_normals();add(h,'Hull_above_water')
box('Island_base',73,25,20,18.288,9.144,21.9456)
for i,z in enumerate([30,34]):
 box('Bridge'+str(i),74,25,z,24,14,3.2);box('WindowBand'+str(i),74,25,z+1,24.15,14.15,1.5,'253543')
box('Mast',72,25,41.94,3,3,16);box('Platform',72,25,53,13,7,.65)
for i,(x,y) in enumerate([(20,-24),(125,27),(181,27)]):box('Lift_marker'+str(i),x,y,20,25.908,15.8496,.045,'606976')
S.export('Ford/Model/Ford.glb');print(t.load('Ford/Model/Ford.glb').bounds)
def pts(a):return ' '.join(f'{60+x*4:.2f},{290+y*4:.2f}' for x,y in a)
def rect(x,y,a,b,c):return f'<rect x="{60+x*4}" y="{290+y*4}" width="{4*a}" height="{4*b}" fill="{c}"/>'
for top in (True,False):
 name='Plan' if top else 'Starboard'
 s='<svg xmlns="http://www.w3.org/2000/svg" width="1480" height="560" font-family="Arial,sans-serif" font-size="18" fill="#17354a"><rect width="100%" height="100%" fill="#f4f8f9"/>'
 def label(x,y,u,size=18):return f'<text x="{x}" y="{y}" font-size="{size}">{u}</text>'
 s+=label(55,45,'CVN 78   /   '+name.upper()+'     •     APPROXIMATE VISUAL GUIDE     /     01.2026 SERIES'.replace('01.2026 SERIES','BOW RIGHT'),24)
 for x in range(0,325,25):
  s+=rect(x,-54,.18,100,'#bcd0d6')+label(49+x*4,496,str(x))
 s+=label(1365,496,'337.1 m')
 if top:
  s+=f'<polygon points="{pts(p)}" fill="#c9dee4" stroke="#17415d" stroke-width="3"/>'
  for x,y in [(20,-24),(125,27),(181,27)]:s+=rect(x-13,y-7.92,25.91,15.85,'#d28d37')
  s+=rect(64,20.43,18.29,9.14,'#15695d')+rect(0,0,L,.35,'#718691')
  s+='<path d="M75 342 L1040 202" stroke="#fff" stroke-width="6" stroke-dasharray="24 10"/>'
  s+=label(65,105,'PORT')+label(1230,453,'STARBOARD')+label(55,540,'DVIDS 7694421   /   25 m grid    •    amber = elevator zones    •    teal = island base    •    dashed = visual axis    •    deck width 78.03 m')
 else:
  a=[(5,20),(330,20),(337,1.4),(0,1.4)]
  s+=f'<polygon points="{pts(a)}" fill="#b2c9d0"/>'+rect(0,0,L,1.4,'#35495c')+rect(64,-21.95,18.29,21.95,'#15695d')+rect(70,-38,4,16.1,'#516775')+rect(65,-34,14,1,'#516775')
  for y in [-17,-13]:s+=rect(62,y,24,3,'#9bb6c0')+rect(62,y+.6,24,1.5,'#253543')
  for x in [125,181]:s+=rect(x-13,1.5,25.91,10,'#d28d37')
  s+=rect(0,20,L,.45,'#0086be')+label(66,401,'Assumed waterline   /   deck +20 m')+label(55,540,'25 m grid    •    simplified masses only    •    amber = elevator bays    •    mast, freeboard and openings are placeholders')
 s+='</svg>';path='Ford/Drawings/'+name;open(path+'.svg','w').write(s);cairosvg.svg2png(bytestring=s.encode(),write_to=path+'.png',scale=2)
