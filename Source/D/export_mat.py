"""GLB export with named parts and shared PBR materials. argv: round full|web. Geometry follows export_d08.py."""
from pathlib import Path
H=Path(__file__).resolve().parent;src=(H/'export_d08.py').read_text()
import sys;rnd,mode=sys.argv[2:4];sys.argv[2]=mode;sys.path.insert(0,str(H))
a=src.index('def add(k,P,N,F,c)');b=src.index('S=json.loads');c0=src.index('skipped=0');c1=src.index('D=dict(asset');c2=src.index('yup=');
head=src[:a].replace("and sc['Pass']=='D08'","and sc['Pass']==%r"%rnd).replace("'../Models/Ford-D08-%s.glb'%mode","'../Models/Ford-%s-%%s.glb'%%mode"%rnd)
exec(head);import matlib as ML
def add(k,P,N,F,m,U=None):
 """corner positions, normals, triangles, material name, UVs"""
 if U is None:U=P[:,:2]/ML.TILE.get(ML.M[m][0],4.)
 G[(k,m)].append((P.astype('f'),N.astype('f'),F,U.astype('f')))
exec(src[b:c0])
body=src[c0:c1]
def uvof(o):
 u=np.empty(len(o.data.loops)*2,'f');o.data.uv_layers[0].data.foreach_get('uv',u);return u.reshape(-1,2)
def new(old,newt):
 global body
 assert old in body,old;body=body.replace(old,newt)
new("add(part(o,w),w[L],nv,T,o.color)","add(part(o,w),w[L],nv,T,m.materials[0].name,uvof(o))")
new("basecol[i] if l<0 else cols[l][1]","'Non-Skid' if l<0 else LAB[l]")
new("20.010,ro)","20.010,'Bare Steel')");new("20.020,inner)","20.020,'Dark Interior')")
new("hexes('Catapults',[(x,y,r*1.05) for x,y,r in studs],20.012,so)","hexes('Catapults',[(x,y,r*1.05) for x,y,r in studs],20.012,'Haze Gray')")
# material per sheet label, taken from the round's rules
def lab(kind,c):
 n={'paint':'Deck paint | x'}.get(kind);t=tuple(round(x,2) for x in c)
 if kind=='paint':return {(.91,.90,.83):'Marking White',(.58,.65,.69):'Marking Gray',(.98,.52,.05):'Marking Yellow',(.61,.08,.03):'Marking Red'}.get(t,'Dark Interior')
 return {(.10,.13,.16):'Non-Skid',(.91,.90,.83):'Marking White',(.58,.65,.69):'Bare Steel',(.36,.42,.47):'Bare Steel',(.98,.52,.05):'Marking Yellow',(.49,.38,.23):'Blast Deflector'}.get(t,'Dark Interior')
LAB=[lab(k,c) for k,c in cols]
exec(body)
used=[n for n in ML.M if any(k[1]==n for k in G)];TX=['Paint_BaseColor','Paint_Normal','Paint_ORM','NonSkid_BaseColor','NonSkid_Normal','NonSkid_ORM']
D=dict(asset=dict(version='2.0',generator='CVN 78 | %s %s'%(rnd,mode)),scene=0,scenes=[dict(name='CVN-78',nodes=[0])],nodes=[dict(name='CVN78_Ford',children=[])],meshes=[],accessors=[],bufferViews=[],materials=[],images=[],textures=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)])
B=bytearray();stat={}
exec(src[src.index('def acc('):c2]);yup=lambda a:np.column_stack((a[:,0],a[:,2],-a[:,1])).astype('f')
for t in TX:
 d=(ML.TEX/(t+'.jpg')).read_bytes();D['images'].append(dict(name=t,mimeType='image/jpeg',bufferView=len(D['bufferViews'])));D['textures'].append(dict(source=len(D['images'])-1,sampler=0,name=t));D['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=len(d)));B.extend(d);B.extend(b'\0'*(-len(B)%4))
for n in used:
 st,c,r,me,_=ML.M[n];pb=dict(baseColorFactor=[round(x,5) for x in c]+[1],roughnessFactor=r,metallicFactor=me);m=dict(name=n.replace(' ','_'),pbrMetallicRoughness=pb)
 if st:i=0 if st=='P' else 3;pb.update(baseColorFactor=[round(min(1,x/ML.MEAN),5) for x in c]+[1],roughnessFactor=round(min(1,r/ML.RMEAN),4),baseColorTexture=dict(index=i),metallicRoughnessTexture=dict(index=i+2));m.update(normalTexture=dict(index=i+1),occlusionTexture=dict(index=i+2))
 D['materials'].append(m)
for k in sorted({q[0] for q in G}):
 org=np.zeros(3,'f');pr=[];tn=0
 if k.startswith('Lift_'):x,y=LIFT[k];org=np.array([x,20,-y],'f')
 for n in used:
  g=G.get((k,n))
  if not g:continue
  off=0;I=[]
  for q in g:I.append(q[2]+off);off+=len(q[0])
  p=yup(np.concatenate([q[0] for q in g]))-org;nn=yup(np.concatenate([q[1] for q in g]));uv=np.concatenate([q[3] for q in g])*[1,-1];f=np.concatenate(I);tex=bool(ML.M[n][0])
  a=np.empty((len(p),8),'f');a[:,:3]=p;a[:,3:6]=np.round(nn,4)+0.;a[:,6:]=uv if tex else 0;_,ix,inv=np.unique(a.view('V32').ravel(),return_index=True,return_inverse=True)
  f=inv.ravel()[f];p=p[ix];nn=nn[ix];uv=uv[ix].astype('f');q=p[f];f=f[np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)>1e-9]
  _,o1=np.unique(np.sort(f,axis=1),axis=0,return_index=True);f=f[np.sort(o1)];u,f=np.unique(f,return_inverse=True);f=f.reshape(-1,3);p,nn,uv=p[u],nn[u],uv[u]
  at=dict(POSITION=acc(p,pos=True),NORMAL=acc(nn))
  if tex:at['TEXCOORD_0']=acc(uv)
  pr.append(dict(material=used.index(n),attributes=at,indices=acc(f.ravel().astype('H' if len(p)<65535 else 'I'),True)));tn+=len(f)
 nd=dict(name=k,mesh=len(D['meshes']))
 if org.any():nd['translation']=org.tolist()
 D['nodes'][0]['children'].append(len(D['nodes']));D['nodes'].append(nd);D['meshes'].append(dict(name=k,primitives=pr));stat[k]=[tn,len(pr)]
D['buffers']=[dict(byteLength=len(B))];t=json.dumps(D,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
dst.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(t)+len(B))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(B),b'BIN\0')+B)
print(rnd,mode,'tris',sum(v[0] for v in stat.values()),'draw calls',sum(v[1] for v in stat.values()),'materials',len(used),'MB',round(dst.stat().st_size/1e6,1));json.dump(stat,open('/tmp/exp_%s_%s.json'%(rnd,mode),'w'))
