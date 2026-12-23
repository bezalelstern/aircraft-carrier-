"""Parked MH-60R (HSM-70) or MH-60S (HSC-9). usage: build_h60.py R|S MH60R.glb UH60.glb TEXTURE_DIR OUT.blend  (textures of both files are read from their GLBs, decoded copies)"""
import sys,os;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path.insert(0,str(H))
from h60_geo import *;from wing_marks import *;from PIL import Image,ImageFilter
kd,srcR,srcS,tex,out=sys.argv[1:6];Path(tex).mkdir(parents=True,exist_ok=True);TD=Path(srcR).parent
im=lambda k,s:Image.open(TD/f'{k}_{s}.webp').convert('RGB');A='H60';GL='H60_Glass';S=2048;NAME={'R':'MH-60R','S':'MH-60S'}[kd]
NUM={'R':['701','704'],'S':['610','613']}[kd]
# ---- atlas: side 574 rows, top and bottom turned by 90 degrees 626 rows each, swatches in the last 222 rows
R0=dict(side=0,top=574,bottom=1200);SW=1826
def body(k):
 o={}
 for s in R0:
  c=im('mh60r',f'mh60r_{s}_col');w,h=c.size;base=c.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(5));u=im('uh60' if k=='S' else 'mh60r',('uh60' if k=='S' else 'mh60r')+f'_{s}_col');ub=np.asarray(u.filter(ImageFilter.MedianFilter(9)).filter(ImageFilter.GaussianBlur(5))).astype('f4')
  ratio=(np.asarray(u).astype('f4')+6)/(ub+6);r=np.asarray(base).astype('f4')*np.clip(ratio.mean(2,keepdims=True),.45,1.15);r*=np.array([.93,.955,.955])*(.93 if s=='top' else 1.02 if s=='bottom' else 1);o[s]=np.clip(r,0,255).astype('u1')
 return o
atl=np.full((S,S,3),120,'u1');nrm=np.zeros((S,S,3),'u1')+np.array([128,128,255],'u1');orm=np.zeros((S,S,3),'u1')+np.array([255,150,0],'u1');B=body(kd);pk='uh60' if kd=='S' else 'mh60r'
for s,y in R0.items():
 c=B[s];n=np.asarray(im(pk,f'{pk}_{s}_nrm').resize((c.shape[1],c.shape[0]))).copy()
 if s!='side':c=np.rot90(c);n=np.rot90(n).copy();x=n[...,0].copy();n[...,0]=255-n[...,1];n[...,1]=x   # image turned counter-clockwise: old +x is up, old +y is left
 atl[y:y+c.shape[0],:c.shape[1]]=c;nrm[y:y+n.shape[0],:n.shape[1]]=n
pal=np.asarray(im(pk,'PaletteBaseColor'))[2,2::4].copy();pm=np.asarray(im(pk,'PaletteMetallicRoughness'))[2,2::4].copy()
paint=(106,113,119)
if kd=='R':pal[0]=paint;pal[15]=(62,68,76);pal[3]=(150,157,162);pal[2]=(70,76,84);pal[22]=(118,124,132);pal[10]=(128,134,140);pal[17]=(112,112,108)
else:
 for i,c in{0:paint,3:(72,80,86),7:(39,46,48),10:(128,134,140),14:(93,95,96),16:(83,85,89),17:(118,124,132),27:(118,124,132),24:(60,64,54)}.items():pal[i]=c
X_=dict(mark=(44,49,54),pole=(38,39,41),strap=(150,28,30),lid=(86,92,94),st15=(62,68,76),st3=(150,157,162),st2=(70,76,84),flir=(98,104,110),lens=(18,22,30),navy=(27,42,80),gold=(196,140,44))
cell=lambda i:((i%16)*64,SW+8+(i//16)*56);ctr=lambda i:((cell(i)[0]+28)/S,1-(cell(i)[1]+24)/S);sw={}
for i,(c,r) in enumerate([*zip(pal,pm),*[(np.array(v),np.array([255,150,0])) for v in X_.values()]]):
 x,y=cell(i);atl[y-4:y+52,x-4 if x else 0:x+60]=c;orm[y-4:y+52,x-4 if x else 0:x+60]=(255,max(int(r[1]),45),int(r[2])*(int(r[2])>40)//2)
 if i>=len(pal):sw[list(X_)[i-len(pal)]]=ctr(i)
for n,a in(('BaseColor',atl),('Normal',nrm),('ORM',orm)):Image.fromarray(a).save(Path(tex)/f'MH60{kd}_{n}.jpg',quality=94,subsampling=0)
glass={'R':(8,23,24,25),'S':(6,19,20,21)}[kd]
def remap(a):
 c=colour(a);uv=a.uv.copy();m=np.full(len(a.t),A,dtype=object)
 for s,y in R0.items():
  q=np.array([z.endswith('paint_'+s) for z in a.m]);u=np.clip(uv[q],0.0005,.9995)
  if s=='side':uv[q]=np.stack([u[...,0],1-(y+(1-u[...,1])*574)/S],-1)
  else:uv[q]=np.stack([u[...,1]*0+(1-u[...,1]),1-(y+(1-u[...,0])*626)/S],-1)
 for i in range(len(pal)):q=c==i;uv[q]=ctr(i)
 m[np.isin(c,glass)]=GL
 for j,i in enumerate(glass):uv[c==i]=((j+.5)/4,.5)
 return Mesh(a.v,a.t,uv,m)
h=Helo(srcR if kd=='R' else srcS,kd);dx=OFF[kd]
keep=~(h.old|h.badge|h.rot);keep[h.blade]=False;keep[sum(h.cuff,[])]=False;body_=remap(h.ids(np.flatnonzero(keep)));hubp=remap(h.ids(np.flatnonzero(h.rot)));blades=[remap(h.ids([i]+c)) for i,c in zip(h.blade,h.cuff)]
if kd=='S':   # low contrast star and the infrared turret come from the MH-60R file, same fuselage
 q=Helo(srcR,'R');s=q.ids(np.flatnonzero(q.star));c=colour(s);uv=np.zeros_like(s.uv)
 for i in(15,3,2):uv[c==i]=sw[f'st{i}']
 L=[Mesh(s.v+[.74,0,0],s.t,uv,np.full(len(s.t),A,dtype=object))]
 g=(q.lo[:,0]>5.95)&(q.ce[:,1]>.15)&(q.ce[:,2]>.72)&(q.ce[:,2]<1.2)&(q.hi[:,0]<6.8)&(q.sz.max(1)<.75)&(q.hi[:,2]<1.25);s=q.ids(np.flatnonzero(g));c=colour(s);uv=np.zeros_like(s.uv)+np.array(sw['flir']);uv[c==11]=sw['lens'];uv[c==9]=sw['pole'];print('turret parts',g.sum(),s.v.min(0).round(2),s.v.max(0).round(2));L.append(Mesh(s.v+[.80,-.435,-.16],s.t,uv,np.full(len(s.t),A,dtype=object)));L.append(tube((6.75,0,.80),(7.25,0,.80),.13,sw['flir'],A,16));body_=join([body_]+L)
bv=tree(h.ids(np.flatnonzero(np.isin(h.n,(67652,3780,21600)))));M={'':[],**{k:[] for k in NUM}}
def tx(s,x,z,hh,key='',y=1.,up=(0,0,1),cell=.1):
 for sd in(1,-1):M[key].append(text(s,(x+dx,sd*y,z),(-sd,0,0),up,hh,bv,sw['mark'],A,cell=cell,off=.006,reach=.8))
sq={'R':'HSM-70','S':'HSC-9'}[kd]
tx('NAVY',-4.33,1.17,.34);tx(sq,-2.55,1.02,.20);tx('AJ',-7.72,2.74,.27,y=.5);tx('NAVY',-6.05,1.10,.055,y=.6,cell=.05)
for k_ in NUM:tx(k_,4.86,.80,.27,key=k_,cell=.03)
if kd=='S':tx('RESCUE',3.9,1.92,.09,cell=.05) if 0 else None
def rotor(mode,az=0):
 hub,ax=h.hub,h.axis;base=np.array(h.az);t0=(45-base[0])%90 if mode=='fold' else (az-base[0])%90;Rt=rot(tuple(ax),t0);L=[turn(hubp,hub,Rt)];P=[]
 for b,a0,r0 in zip(blades,base,h.root):
  m=turn(b,hub,Rt);p=(r0-hub)@Rt.T+hub;a=(a0+t0+180)%360-180
  if mode=='fold':
   sd=1 if a>0 else -1;front=abs(a)<90;tgt=sd*(180-(2.7 if front else -1.6));m=turn(m,p,rot(tuple(ax),tgt-a));m=turn(m,p,rot((0,1,0),-((-1.0 if front else 2.6)+(2.2 if sd<0 else 0))))
   q=m.v[abs(m.v[:,0]-(-3.35+dx))<.35];c=q.mean(0);P.append((sd,front,c,q[:,2].min()))
  L.append(m)
 return L,P
def paint_tail(m):
 """the MH-60 at the bow of catapult 2 has a dark blue tail with yellow tips in the overhead photo 7694421"""
 if kd!='S':return m
 l,lo,hi,n=islands(m,3e-4);g=n[l]==2392;q=m.take(g);W=[m.take(~g)];sw_=np.array([[0,1,0],[1,0,0],[0,0,1.]]);q.v=q.v@sw_
 b1,b2,_=cut(q,1.86);b2,b3,_=cut(b2,-1.86);W2=[Mesh(p.v@sw_,p.t,p.uv,p.m) for p in(b1,b2,b3)];k0=len(W[0].t);st=np.r_[np.zeros(k0,bool),np.ones(sum(len(p.t) for p in W2),bool)];nn=np.r_[n[l][~g],np.full(st.sum(),2392)];m=join(W+W2);c=m.v[m.t].mean(1);x=c[:,0]-dx;fin=np.isin(nn,(3780,3920,2392));mk=(x<-7.2)&(nn<1500)&(abs(m.uv-np.array(sw['mark'])).max((1,2))<1e-6)
 uv=m.uv.copy();uv[fin]=sw['navy'];uv[st&(abs(c[:,1])>1.86)]=sw['gold'];uv[mk]=sw['gold'];return Mesh(m.v,m.t,uv,m.m)
X0=-5.97 if kd=='R' else -5.40
def assemble(mode,az=0,nums=True):
 L,P=rotor(mode,az)
 if mode!='fold':return paint_tail(join([body_]+M['']+L))
 f,b,E=cut(join([body_]+M['']),X0);f=join([f,lid(E,sw['lid'],A,1)]);b=join([b,lid(E,sw['lid'],A,-1)])
 l,lo,hi,n=islands(b,3e-4);st=[np.isin(l,np.flatnonzero((n==2392)&(((lo+hi)/2)[:,1]*sd>0))) for sd in(1,-1)];W=[b.take(~(st[0]|st[1]))]
 for q,sd,ang in zip(st,(1,-1),(78,78)):W.append(turn(b.take(q),np.array([0,sd*.21,1.54]),rot((1,0,0),sd*ang)))
 hy=E[:,1].max()+.03;b=turn(join(W),np.array([X0,hy,0]),rot((0,0,1),-FOLD));G=[]
 for sd,front,c,zz in P:
  foot=(-3.35+dx+(.25 if front else -.2),sd*.36,1.62);top=(c[0],c[1],zz-.01);G+=[tube(foot,top,.022,sw['pole'],A),tube((c[0],c[1]-.31,zz-.012),(c[0],c[1]+.31,zz-.012),.03,sw['pole'],A),tube((c[0],c[1]-.30,zz-.03),(c[0]+.02,c[1]-.30,zz+.17),.014,sw['strap'],A),tube((c[0],c[1]+.30,zz-.03),(c[0]+.02,c[1]+.30,zz+.17),.014,sw['strap'],A)]
 G+=[tube((X0+.15,hy-.10,1.35),(X0+.15,hy-.02,2.0),.035,sw['pole'],A)]
 return join([f,b]+L+G)
FOLD=138
V={'spread':assemble('spread',dict(R=38,S=43)[kd]),'folded':assemble('fold')}
for k_,m in V.items():print(NAME,k_,len(m.t),'size',np.ptp(m.v,axis=0).round(2),'low',m.v[:,2].min().round(3))
# origin on the deck midway between the main wheels
l,lo,hi,n=islands(h.a,3e-4);w=(n==2240)&(abs((lo+hi)/2)[:,1]>1);org=np.array([((lo+hi)/2)[w][:,0].mean(),0,0]);print('main wheels at',org.round(3))
sv={}
for k_,m in V.items():m.v=m.v-org;sv.update({f'{k_}_{f}':getattr(m,f) for f in 'v t uv m'.split()})
Nm={}
for k_ in NUM:q=join(M[k_]);q.v=q.v-org;Nm[k_]=q;sv.update({f'n{k_}_{f}':getattr(q,f) for f in 'v t uv m'.split()})
np.save(Path(out).resolve().parent/f'mh60{kd.lower()}_dark.npy',sw['lens']);np.savez(Path(out).resolve().parent/f'mh60{kd.lower()}_parts.npz',**{k:(v.astype(str) if v.dtype==object else v) for k,v in sv.items()})
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;w=bpy.data.materials.new(NAME+' paint and parts');w.use_nodes=True;t=w.node_tree;p=t.nodes['Principled BSDF'];mats={A:w}
def img(f,d):
 i=bpy.data.images.load(str((Path(tex)/f).resolve()));i.pack()
 if d:i.colorspace_settings.name='Non-Color'
 x=t.nodes.new('ShaderNodeTexImage');x.image=i;return x.outputs[0]
t.links.new(img(f'MH60{kd}_BaseColor.jpg',0),p.inputs['Base Color']);sp=t.nodes.new('ShaderNodeSeparateColor');t.links.new(img(f'MH60{kd}_ORM.jpg',1),sp.inputs[0]);t.links.new(sp.outputs[1],p.inputs['Roughness']);t.links.new(sp.outputs[2],p.inputs['Metallic']);nm=t.nodes.new('ShaderNodeNormalMap');nm.inputs[0].default_value=.6;t.links.new(img(f'MH60{kd}_Normal.jpg',1),nm.inputs['Color']);t.links.new(nm.outputs[0],p.inputs['Normal'])
g=bpy.data.materials.new('H60 glass');g.use_nodes=True;q=g.node_tree.nodes['Principled BSDF'];q.inputs['Base Color'].default_value=(.10,.13,.14,1);q.inputs['Roughness'].default_value=.05;q.inputs['Alpha'].default_value=.38;g.surface_render_method='BLENDED';mats[GL]=g
root=bpy.data.collections.new(NAME+' | full');s.collection.children.link(root)
for i,(k_,m) in enumerate(V.items()):
 o=bpy.data.objects.new(f'{NAME} {k_}',to_blender(m,f'{NAME} {k_}',mats));o.location.y=i*20;root.objects.link(o)
 for j,(n_,q) in enumerate(Nm.items()):
  if j==i:x=bpy.data.objects.new(f'{NAME} number {n_}',to_blender(q,f'{NAME} number {n_}',mats));root.objects.link(x);x.parent=o
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out),compress=True)
