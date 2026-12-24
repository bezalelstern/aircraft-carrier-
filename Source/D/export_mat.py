"""GLB export with named parts and shared PBR materials. argv: round full|web. Geometry follows export_d08.py."""
from pathlib import Path
H=Path(__file__).resolve().parent;src=(H/'export_d08.py').read_text()
import sys;rnd,mode=sys.argv[2:4];sys.argv[2]=mode;sys.path.insert(0,str(H))
a=src.index('def add(k,P,N,F,c)');b=src.index('S=json.loads');c0=src.index('skipped=0');c1=src.index('D=dict(asset');c2=src.index('yup=');
head=src[:a].replace("and sc['Pass']=='D08'","and sc['Pass']==%r"%rnd).replace("'../Models/Ford-D08-%s.glb'%mode","'../Models/Ford-%s-%%s.glb'%%mode"%rnd)
exec(head);import matlib as ML
import io
from PIL import Image as PI
def add(k,P,N,F,m,U=None,U2=None):
 """corner positions, normals, triangles, material name, tile UVs, wear UVs"""
 if m in ML.WEAR and U2 is None:U2=ML.wear_uv(ML.WEAR[m][5:-4],P.astype(float),N)
 if U2 is None:U2=np.zeros((len(P),2))
 if U is None:U=P[:,:2]/ML.TILE.get(ML.M[m][0],4.)
 G[(k,m)].append((P.astype('f'),N.astype('f'),F,U.astype('f'),U2.astype('f')))
exec(src[b:c0])
body=src[c0:c1]
def uvof(o,n='UVMap'):
 if n not in o.data.uv_layers:return None
 u=np.empty(len(o.data.loops)*2,'f');o.data.uv_layers[n].data.foreach_get('uv',u);return u.reshape(-1,2)
def new(old,newt):
 global body
 assert old in body,old;body=body.replace(old,newt)
new("add(part(o,w),w[L],nv,T,o.color)","add(part(o,w),w[L],nv,T,m.materials[0].name,uvof(o),uvof(o,'Wear'))")
new("basecol[i] if l<0 else cols[l][1]","'Non-Skid' if l<0 else LAB[l]")
new("20.010,ro)","20.010,'Bare Steel')");new("20.020,inner)","20.020,'Dark Interior')")
new("hexes('Catapults',[(x,y,r*1.05) for x,y,r in studs],20.012,so)","hexes('Catapults',[(x,y,r*1.05) for x,y,r in studs],20.012,'Haze Gray')")
# material per sheet label, taken from the round's rules
def lab(kind,c):
 n={'paint':'Deck paint | x'}.get(kind);t=tuple(round(x,2) for x in c)
 if kind=='paint':return {(.91,.90,.83):'Marking White',(.58,.65,.69):'Marking Gray',(.98,.52,.05):'Marking Yellow',(.61,.08,.03):'Marking Red'}.get(t,'Dark Interior')
 return {(.10,.13,.16):'Non-Skid',(.91,.90,.83):'Marking White',(.58,.65,.69):'Bare Steel',(.36,.42,.47):'Bare Steel',(.98,.52,.05):'Marking Yellow',(.49,.38,.23):'Blast Deflector'}.get(t,'Dark Interior')
LAB=[lab(k,c) for k,c in cols]
if sc['Pass']!='D13':
 lift={'Marking White':'Marking White Worn','Marking Gray':'Marking Gray Worn','Marking Yellow':'Marking Yellow Worn','Marking Red':'Marking Red Worn','Non-Skid':'Non-Skid Worn','Blast Deflector':'Blast Deflector Worn'}
 LAB=['Catapult Track Worn' if k=='relief' and c[2]>.7 else 'Deck Gray Worn' if k=='paint' and max(c)<.1 else lift.get(q,q) for q,(k,c) in zip(LAB,cols)];body=body.replace("'Non-Skid' if l<0","'Non-Skid Worn' if l<0")
exec(body)
used=[n for n in ML.M if any(k[1]==n for k in G)];TX=['Paint_BaseColor','Paint_Normal','Paint_ORM','NonSkid_BaseColor','NonSkid_Normal','NonSkid_ORM']
if any(ML.M[n][0]=='H' for n in used):TX+=['HullPlate_Normal','HullPlate_ORM']
if any(ML.M[n][0]=='W' for n in used):TX+=['Weapon_BaseColor','Weapon_ORM']
D=dict(asset=dict(version='2.0',generator='CVN 78 | %s %s'%(rnd,mode)),scene=0,scenes=[dict(name='CVN-78',nodes=[0])],nodes=[dict(name='CVN78_Ford',children=[])],meshes=[],accessors=[],bufferViews=[],materials=[],images=[],textures=[],samplers=[dict(magFilter=9729,minFilter=9987,wrapS=10497,wrapT=10497)])
B=bytearray();stat={}
exec(src[src.index('def acc('):c2]);yup=lambda a:np.column_stack((a[:,0],a[:,2],-a[:,1])).astype('f')
TX+=[w[:-4] for w in ('Wear_Deck.jpg','Wear_Hull.jpg','Wear_Island.jpg') if w in {ML.WEAR.get(n) for n in used}];webp=mode=='web' and sc['Pass']!='D13'
if webp:D['extensionsUsed']=D['extensionsRequired']=['EXT_texture_webp']
def pic(t):
 d=(ML.TEX/(t+'.jpg')).read_bytes()
 if webp:
  b=io.BytesIO();q=PI.open(io.BytesIO(d));q=q.resize((4096,q.height),PI.LANCZOS) if q.width>4096 else q.resize((3072,3072),PI.LANCZOS) if t=='Wear_Island' and q.width==4096 else q;q.save(b,'WEBP',quality=88 if 'Normal' in t else 84,method=6);d=b.getvalue()
 return d
for t in TX:
 d=pic(t);D['images'].append(dict(name=t,mimeType='image/webp' if webp else 'image/jpeg',bufferView=len(D['bufferViews'])));D['textures'].append(dict(sampler=0,name=t,**(dict(extensions=dict(EXT_texture_webp=dict(source=len(D['images'])-1))) if webp else dict(source=len(D['images'])-1))));D['bufferViews'].append(dict(buffer=0,byteOffset=len(B),byteLength=len(d)));B.extend(d);B.extend(b'\0'*(-len(B)%4))
for n in used:
 st,c,r,me,_=ML.M[n];pb=dict(baseColorFactor=[round(x,5) for x in c]+[1],roughnessFactor=r,metallicFactor=me);m=dict(name=n.replace(' ','_'),pbrMetallicRoughness=pb)
 if st:
  i=0 if st=='P' else 3;j=TX.index('HullPlate_Normal') if st=='H' else i+1;pb.update(baseColorFactor=[round(min(1,x/ML.MEAN),5) for x in c]+[1],roughnessFactor=round(min(1,r/ML.RMEAN),4),baseColorTexture=dict(index=TX.index(ML.WEAR[n][:-4]),texCoord=1) if n in ML.WEAR else dict(index=i),metallicRoughnessTexture=dict(index=j+1));m.update(normalTexture=dict(index=j),occlusionTexture=dict(index=j+1))
 if st=='W':pb.update(baseColorTexture=dict(index=TX.index('Weapon_BaseColor')),metallicRoughnessTexture=dict(index=TX.index('Weapon_ORM')));m.pop('normalTexture');m.pop('occlusionTexture')
 D['materials'].append(m)
RP={e['rig_id']:e for e in bpy.data.objects if e.name.startswith('RIG | ') and e.get('pivot')};NI={}
def gl(v):return np.array([v[0],v[2],-v[1]],'f')
EMPTY={k for k,e in RP.items() if any(c.get('rig_id') in RP for c in e.children)}   # pivots that only carry other pivots
def depth(k):
 e=RP.get(k);n=0
 while e and e.parent:e=e.parent;n+=1
 return n
for k in sorted({q[0] for q in G}|EMPTY,key=lambda k:(depth(k),k)):   # parents first
 org=np.zeros(3,'f');pr=[];tn=0
 if k in RP:org=gl(RP[k].matrix_world.translation)
 if k.startswith('Lift_'):x,y=LIFT[k];org=np.array([x,20,-y],'f')
 for n in used:
  g=G.get((k,n))
  if not g:continue
  off=0;I=[]
  for q in g:I.append(q[2]+off);off+=len(q[0])
  p=yup(np.concatenate([q[0] for q in g]))-org;nn=yup(np.concatenate([q[1] for q in g]));uv=np.concatenate([q[3] for q in g])*[1,-1];u2=np.concatenate([q[4] for q in g])*[1,-1]+[0,1];wr=n in ML.WEAR;f=np.concatenate(I);tex=bool(ML.M[n][0])
  a=np.empty((len(p),10),'f');a[:,:3]=p;a[:,3:6]=np.round(nn,4)+0.;a[:,6:8]=uv if tex else 0;a[:,8:]=u2 if wr else 0;_,ix,inv=np.unique(a.view('V40').ravel(),return_index=True,return_inverse=True)
  f=inv.ravel()[f];p=p[ix];nn=nn[ix];uv=uv[ix].astype('f');u2=u2[ix].astype('f');q=p[f];f=f[np.linalg.norm(np.cross(q[:,1]-q[:,0],q[:,2]-q[:,0]),axis=1)>1e-9]
  _,o1=np.unique(np.sort(f,axis=1),axis=0,return_index=True);f=f[np.sort(o1)];u,f=np.unique(f,return_inverse=True);f=f.reshape(-1,3);p,nn,uv,u2=p[u],nn[u],uv[u],u2[u]
  at=dict(POSITION=acc(p,pos=True),NORMAL=acc(nn))
  if tex:at['TEXCOORD_0']=acc(uv)
  if wr:at['TEXCOORD_1']=acc(u2)
  pr.append(dict(material=used.index(n),attributes=at,indices=acc(f.ravel().astype('H' if len(p)<65535 else 'I'),True)));tn+=len(f)
 if not pr:   # pivot without a mesh of its own
  pa=RP[k].parent;NI[k]=len(D['nodes']);o0=gl(pa.matrix_world.translation) if pa else 0;D['nodes'].append(dict(name=k,translation=(org-o0).tolist(),children=[]));(D['nodes'][NI[pa['rig_id']]] if pa else D['nodes'][0])['children'].append(NI[k]);continue
 nd=dict(name=k,mesh=len(D['meshes']))
 if k in RP:   # a clean pivot node above the mesh, because compression rewrites the transform of mesh nodes
  pa=RP[k].parent;NI[k]=len(D['nodes'])+1;D['nodes'].append(dict(name=k+'_Mesh',mesh=len(D['meshes'])))
  o0=gl(pa.matrix_world.translation) if pa else 0;nd=dict(name=k,translation=(org-o0).tolist(),children=[NI[k]-1]);(D['nodes'][NI[pa['rig_id']]] if pa else D['nodes'][0])['children'].append(NI[k])
  if any(o.get('stowed') for o in RP[k].children):nd.update(scale=[.001]*3,extras=dict(stowed=True))   # hidden until the page or the engine sets the scale to 1
 else:
  if org.any():nd['translation']=org.tolist()
  D['nodes'][0]['children'].append(len(D['nodes']))
 D['nodes'].append(nd);D['meshes'].append(dict(name=k,primitives=pr));stat[k]=[tn,len(pr)]
mo=next((q for q in (H/'Motion.json',*(q/'Ford/Data/Motion.json' for q in H.parents)) if q.exists()),None)
if mo and any(o.get('rig_id','').startswith('Lift_') for o in sc.objects):D['nodes'][0]['extras']=dict(motions=json.loads(mo.read_text())['motions'])   # the viewer reads the limits from the GLB
D['buffers']=[dict(byteLength=len(B))];t=json.dumps(D,separators=(',',':')).encode();t+=b' '*(-len(t)%4)
dst.write_bytes(struct.pack('<4sII',b'glTF',2,28+len(t)+len(B))+struct.pack('<I4s',len(t),b'JSON')+t+struct.pack('<I4s',len(B),b'BIN\0')+B)
print(rnd,mode,'tris',sum(v[0] for v in stat.values()),'draw calls',sum(v[1] for v in stat.values()),'materials',len(used),'MB',round(dst.stat().st_size/1e6,1));json.dump(stat,open('/tmp/exp_%s_%s.json'%(rnd,mode),'w'))
