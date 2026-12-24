"""Static GLB exports of D08 with named parts. argv: full | web
full: every visible mesh. web: flush deck sheet, light tie-downs, otherwise the same geometry."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
import struct
from collections import defaultdict
mode=sys.argv[2];assert mode in('full','web') and sc['Pass']=='D08'
dst=(HERE/('../Models/Ford-D08-%s.glb'%mode)).resolve()
LIFT={'Lift_StarboardAft':(104,-28.5),'Lift_StarboardForward':(179.7,-28.5),'Lift_PortAft':(61,30.5)}
MAP={'01':'Hull','02':'Underwater','03':'FlightDeck','05':'Sponsons','06':'Transom','09':'DeckEdge','10':'FlightDeck','47':'FlightDeck','11':'Catapults','12':'BlastDeflectors','13':'ArrestingGear','42':'FlightDeck','15':'Walkways','16':'SafetyNets','17':'TieDowns','18':'DeckEdge','19':'DeckEdge','20':'DeckEdge','21':'DeckEdge','22':'DeckEdge','34':'BowAndSternFrames','41':'SternFittings','43':'SideOpenings','44':'BowFittings','46':'Mast','28':'Mast','31':'Mast','26':'Mast'}
_vis=visible
def visible():return _vis()+[o for o in sc.objects if o.get('stowed') and o.hide_render]   # stowed parts travel in the file with a tiny node scale
def part(o,w):
 if o.get('rig_id'):return o['rig_id']
 c=col(o).name[:2];n=col(o).name
 if c=='51':return 'Hull'
 if c=='55':return 'Hull'
 if c=='56':return 'WeaponMounts'
 if c=='53':return 'BlastDeflectors'
 if c=='54':return 'LandingAid' if o.name.startswith('Landing aid') else 'FlightDeck' if o.name.startswith(('Deck','Barricade')) else 'ArrestingGear'
 if c in('49','50'):
  b=o.name
  if b.startswith('Deck edge'):
   q=(w.min(0)+w.max(0))/2;k=min(LIFT,key=lambda k:math.dist(LIFT[k],q[:2]));return k if ' lift ' in b else 'FlightDeck'
  return 'Hull' if re.match(r'(Anchor|Hawse|Transom|Lift ledge|Gallery hull)',b) else 'StarboardQuarter' if 0 else 'Transom' if re.match(r'(Stern platform|Port quarter)',b) else 'DeckEdge' if b.startswith('Gallery') else 'Island'
 e=re.match(r'(Net|Rakers|Rim) • (Starboard aft|Starboard forward|Port aft)$',o.name)
 if e and sc['Pass']>'D14':return 'Lift_'+e[2].title().replace(' ','')   # nets ride with the platform
 if c in('04','14') or c in('17','47') and w[:,0].max()-w[:,0].min()<27:
  q=(w.min(0)+w.max(0))/2;k=min(LIFT,key=lambda k:math.dist(LIFT[k],q[:2]))
  if math.dist(LIFT[k],q[:2])<16:return k
 return MAP.get(c,'Island')
G=defaultdict(list)
def add(k,P,N,F,c):
 """corner positions, corner normals, triangle indices, linear RGB"""
 G[k].append((P.astype('f'),N.astype('f'),F,np.tile(np.array([*c[:3],1.]),(len(P),1))))
S=json.loads(bpy.data.objects['Web | deck sheet']['flattened']);sheet=bpy.data.objects['Web | deck sheet']
BASES=json.loads(sheet['bases']);cols=json.loads(sheet['colours']);basecol=[bpy.data.objects[n].color[:3] for n in BASES]
skipped=0;ties=[];studs=[];orig=0
for o in visible():
 if col(o).name[:2]=='52':continue          # deck equipment has its own web file, see export_equipment.py
 m=o.data;w=verts(o);c=col(o).name[:2];b=base(o);m.calc_loop_triangles();orig+=len(m.loop_triangles)
 if mode=='web':
  if c=='47' or o.name in S:continue
  if c=='17':
   if b.startswith('Rings'):
    n=20;q=w.reshape(-1,n,3);ties+=[(*u.mean(0)[:2],part(o,w)) for u in q]
   continue
  if 'outer studs' in o.name:
   if len(w)%16==0:studs+=[(*u.mean(0)[:2],np.ptp(u[:,0])/2) for u in w.reshape(-1,16,3)];continue
   print('stud layout',o.name,len(w))
 L=np.empty(len(m.loops),'i');m.loops.foreach_get('vertex_index',L);T=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('loops',T);T=T.reshape(-1,3)
 if mode=='web' and o.name in BASES:
  pi=np.empty(len(T),'i');m.loop_triangles.foreach_get('polygon_index',pi);top=np.array([p.normal.z>.99 and abs(w[p.vertices[0],2]-20)<.01 for p in m.polygons]);T=T[~top[pi]]
 nv=np.empty(len(L)*3,'f');m.corner_normals.foreach_get('vector',nv);R=np.array(o.matrix_world)[:3,:3];nv=nv.reshape(-1,3)@np.linalg.inv(R);l=np.linalg.norm(nv,axis=1);nv[l<1e-6]=(0,0,1);nv/=np.linalg.norm(nv,axis=1,keepdims=True)
 add(part(o,w),w[L],nv,T,o.color)
if mode=='web':
 v=verts(sheet);n=len(sheet.data.polygons);f=np.empty(n*3,'i');sheet.data.polygons.foreach_get('vertices',f);f=f.reshape(-1,3);bi=np.empty(n,'i');lb=np.empty(n,'i');sheet.data.attributes['base'].data.foreach_get('value',bi);sheet.data.attributes['label'].data.foreach_get('value',lb)
 KEY=['FlightDeck','Lift_StarboardAft','Lift_StarboardForward','Lift_PortAft']
 for i in range(4):
  for l in range(-1,len(cols)):
   q=f[(bi==i)&(lb==l)]
   if len(q):P=v[q.ravel()];add(KEY[i],P,np.tile([0,0,1.],(len(P),1)),np.arange(len(P)).reshape(-1,3),basecol[i] if l<0 else cols[l][1])
 def hexes(k,pts,z,c):
  a=np.arange(6)*math.pi/3;P=np.array([[(x+r*math.cos(t),y+r*math.sin(t),z) for t in a] for x,y,r in pts]).reshape(-1,3);F=np.array([[0,1,2],[0,2,3],[0,3,4],[0,4,5]]);F=(F[None]+6*np.arange(len(pts))[:,None,None]).reshape(-1,3);add(k,P,np.tile([0,0,1.],(len(P),1)),F,c)
 light=palette['A'];ro=next(o for o in visible() if base(o).startswith('Rings')).color[:3];so=next(o for o in visible() if base(o).startswith('Sockets')).color[:3];sp=next(o for o in visible() if base(o).startswith('Spiders')).color[:3]
 inner=tuple(.66*a+.34*b for a,b in zip(so,sp))   # bars cover about a third of the socket
 for k in set(t[2] for t in ties):
  p=[t for t in ties if t[2]==k];kk='TieDowns' if k=='TieDowns' else k
  hexes(kk,[(x,y,.122) for x,y,_ in p],20.010,ro);hexes(kk,[(x,y,.093) for x,y,_ in p],20.020,inner)
 so=next(o for o in visible() if 'outer studs' in o.name).color[:3]
 hexes('Catapults',[(x,y,r*1.05) for x,y,r in studs],20.012,so)
 print('tie-downs',len(ties),'studs',len(studs))
D=dict(asset=dict(version='2.0',generator='CVN 78 | D08 '+mode),scene=0,scenes=[dict(name='CVN-78',nodes=[0])],nodes=[dict(name='CVN78_Ford',children=[])],meshes=[],accessors=[],bufferViews=[],materials=[dict(name='Paint',pbrMetallicRoughness=dict(baseColorFactor=[1,1,1,1],metallicFactor=0,roughnessFactor=.75))])
B=bytearray();stat={}
def acc(a,idx=False,pos=False):
 t={'f':5126,'B':5121,'H':5123,'I':5125}[a.dtype.char];r=dict(bufferView=len(D['bufferViews']),count=len(a),componentType=t,type='SCALAR' if idx else 'VEC%d'%a.shape[1])
 if t==5121:r['normalized']=True
 if pos:r.update(min=a.min(0).tolist(),max=a.max(0).tolist())
 D['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=a.nbytes,target=34963 if idx else 34962));B.extend(a.tobytes());B.extend(b'\0'*(-len(B)%4));D['accessors'].append(r);return len(D['accessors'])-1
yup=lambda a:np.column_stack((a[:,0],a[:,2],-a[:,1])).astype('f')
for k in sorted(G):
 off=0;I=[]
 for p,n,f,c in G[k]:I.append(f+off);off+=len(p)
 p=yup(np.concatenate([g[0] for g in G[k]]));n=yup(np.concatenate([g[1] for g in G[k]]));c=np.rint(np.clip(np.concatenate([g[3] for g in G[k]]),0,1)*255).astype('B');f=np.concatenate(I)
 org=np.zeros(3,'f')
 if k.startswith('Lift_'):x,y=LIFT[k];org=np.array([x,20,-y],'f');p=p-org
 a=np.empty((len(p),7),'f');a[:,:3]=p;a[:,3:6]=np.round(n,4)+0.;a[:,6:]=c.view('f');_,ix,inv=np.unique(a.view('V28').ravel(),return_index=True,return_inverse=True)
 f=inv.ravel()[f];p=p[ix];n=n[ix];c=c[ix];q=p[f];f=f[np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)>1e-9]
 _,o1=np.unique(np.sort(f,axis=1),axis=0,return_index=True);f=f[np.sort(o1)]
 u,f=np.unique(f,return_inverse=True);f=f.reshape(-1,3);p,n,c=p[u],n[u],c[u]
 prim=dict(material=0,attributes=dict(POSITION=acc(p,pos=True),NORMAL=acc(n),COLOR_0=acc(c)),indices=acc(f.ravel().astype('H' if len(p)<65535 else 'I'),True))
 nd=dict(name=k,mesh=len(D['meshes']))
 if org.any():nd['translation']=org.tolist()
 D['nodes'][0]['children'].append(len(D['nodes']));D['nodes'].append(nd);D['meshes'].append(dict(name=k,primitives=[prim]));stat[k]=len(f)
D['buffers']=[dict(byteLength=len(B))];t=json.dumps(D,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
dst.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(t)+len(B))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(B),b'BIN\0')+B)
T=sum(stat.values());print(mode,'source tris',orig,'out',T,'MB',round(dst.stat().st_size/1e6,1),'parts',len(stat));print(stat)
if mode=='web':td=8*len(ties);print('tie-down share %.1f%%'%(100*td/T))
json.dump(dict(mode=mode,triangles=T,parts=stat,bytes=dst.stat().st_size,tie_downs=len(ties)),open('/tmp/exp_%s.json'%mode,'w'))
