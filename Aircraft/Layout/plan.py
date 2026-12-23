import json,math,numpy as np
from shapely.geometry import Polygon,LineString,Point
from shapely import affinity as A
O={k:Polygon(v).buffer(0) for k,v in json.load(open('outline.json')).items()};F={r['id']:(r['x'],r['y'],r['h']) for r in json.load(open('fit.json'))}
put=lambda t,k='folded':A.translate(A.rotate(O[k],t[2],origin=(0,0)),t[0],t[1])
c=math.radians(9.07);P=np.array([73.07,3.79]);d=np.array([math.cos(c),math.sin(c)]);LA=LineString([P-d*76,P+d*183]).buffer(16,cap_style=2)
CAT=LineString([(196,3.62),(334.5,7.24)]).buffer(6.53+3,cap_style=2)
LIFT={'starboard aft':Polygon([(91,-36.4),(117,-36.4),(114.7,-20.6),(93.3,-20.6)]),'starboard forward':Polygon([(166.7,-36.4),(192.7,-36.4),(190.4,-20.6),(169,-20.6)]),'port':Polygon([(48,38.5),(74,38.5),(71.7,22.6),(50.3,22.6)])}
A_={k:v for k,v in F.items()};B_={k:v for k,v in F.items() if k[0] in'BCDEH'}
def report(n,L):
 G={k:put(v) for k,v in L.items()};ks=list(G);pr=sorted((round(G[a].distance(G[b]),2),a,b) for i,a in enumerate(ks) for b in ks[:i]);print(n,len(L),'closest',pr[:7]);print(' in landing corridor',[(k,round(LA.intersection(g).area,2)) for k,g in G.items() if LA.intersects(g)]);print(' in catapult 2 corridor',[(k,round(CAT.intersection(g).area,1)) for k,g in G.items() if CAT.intersects(g)]);print(' on lifts',{q:[k for k,g in G.items() if g.intersection(p).area>5] for q,p in LIFT.items()});return G
report('A',A_);report('B raw',B_)
def dist(k,v):return min(round(put(v).distance(LA),2),99)
B2=dict(B_)
for k in B2:
 x,y,h=B2[k];s=0
 while put((x,y,h)).distance(LA)<.5 and s<6:   # move away from the landing line
  s+=.1;x+=.1*math.sin(c)*(1 if y<0 else -1);y-=.1*math.cos(c)*(1 if y<0 else -1)
 if s:print('  moved',k,round(s,1));B2[k]=(round(x,1),round(y,1),h)
report('B',B2);json.dump({'A':A_,'B':B2},open('layouts.json','w'))
