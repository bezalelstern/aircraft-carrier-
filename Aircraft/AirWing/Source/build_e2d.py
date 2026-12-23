"""Parked E-2D of VAW-124 from the Sketchfab model. usage: python build_e2d.py SOURCE.glb OUT.blend TEXTURE_DIR"""
import sys,os,json;from pathlib import Path;H=Path(__file__).resolve().parent;sys.path.insert(0,str(H))
from e2d_geo import *;from wing_marks import *;from tex_e2 import raster;from PIL import Image,ImageFilter;from scipy import ndimage as nd
src,out,tex=sys.argv[1:4];Path(tex).mkdir(parents=True,exist_ok=True);NUM=['600','601','602']
a,l,lo,hi,n=build(src,verbose=False)
cap_=(n==390)&(hi[:,2]>3.85);drop=np.isin(l,np.flatnonzero(cap_));print('dome cap removed',drop.sum())
# outer flaps moved aft, so that the red bay shows as in photo 7694418
fl=(n==138)&(abs((lo+hi)/2)[:,1]>4);i=np.unique(a.t[np.isin(l,np.flatnonzero(fl))]);a.v[i,0]-=.17;a.v[i,2]-=.02
a=a.take(~drop)
# ---- textures
S=4096;import struct
b=open(src,'rb').read();q=struct.unpack('<I',b[12:16])[0];J=json.loads(b[20:20+q]);B=b[20+q+8:]
def image(i):
 import io;v=J['bufferViews'][J['images'][i]['bufferView']];o=v.get('byteOffset',0);return Image.open(io.BytesIO(B[o:o+v['byteLength']])).convert('RGB')
def fill(c,m,sig):
 """replace masked texels with the colour of the paint around them"""
 k=8;w=(~m).astype('f4');s=lambda x:nd.zoom(nd.gaussian_filter(nd.zoom(x,1/k,order=1),sig/k),k,order=1);d=s(w)+1e-4
 r=np.random.default_rng(1).normal(0,1,m.shape).astype('f4');r=nd.gaussian_filter(r,2);r/=r.std()
 for z in range(3):c[...,z]=np.where(m,s(c[...,z]*w)/d+r*1.6,c[...,z])
IM={}
for mat,i in(('01___Default',0),('02___Default',3)):
 P,I,N=raster(a,mat,S);c=np.asarray(image(i)).astype('f4').copy();x,y,z=P[...,0],P[...,1],P[...,2];ay=abs(y);cov=(I>=0)&(abs(P).max(2)<30);lum=c.max(2);blue=(c[...,2]>c[...,0]+18)&(c[...,0]<85)
 if mat[1]=='1':
  m=cov&(lum<118)&((x>6.4)&(x<7.65)&(ay>.68)&(z>1.36)&(z<1.9)|(x>-6.75)&(x<-5.12)&(ay>.5)&(z>1.42)&(z<2.62)|(x>-.2)&(x<.72)&(y<-4.2)&(y>-7.35)&(z>3.15)&(N[...,2]>.5)&(lum>27));m=nd.binary_dilation(m,iterations=7)&cov;fill(c,m,40);print('old markings',m.sum());tip=a.v[a.v[:,0].argmax()];cr=cov&(x>tip[0]-.25)&(lum>60)&(ay<.19)&(abs(z-tip[2])<.19);c[nd.binary_dilation(cr,iterations=4)&cov]=(27,28,30);print('nose cross',tip.round(2),cr.sum());m3=cov&(lum<125)&(ay<.45)&(ay>.25)&(x>5.4)&(x<6.9)&(z>.4)&(z<.95);fill(c,nd.binary_dilation(m3,iterations=6)&cov,30);m2=cov&(lum<135)&(ay>.75)&(x>5.0)&(x<6.2)&(z>1.95)&(z<2.32)&(c.max(2)-c.min(2)<22);fill(c,nd.binary_dilation(m2,iterations=5)&cov,30)
 else:
  m=cov&blue&(z>5.2)&(ay<3.8)&(x>-5.5);m=nd.binary_dilation(m,iterations=9)&cov;SP=m;fill(c,m,260);print('old spiral',m.sum());m2=cov&(lum<120)&(ay<.42)&(ay>.25)&(x>5.4)&(x<6.9)&(z>.4)&(z<.95);fill(c,nd.binary_dilation(m2,iterations=5)&cov,30)
  fin=cov&(abs(N[...,1])>.7)&(x<-6.9)&((ay>3.28)|(ay>1.3)&(ay<1.9)&(z>3.45));boot=(lum<50)&~blue&(N[...,0]>.05)
  g=c.mean(2)/150;f=fin&~boot;navy=np.array([19,32,58.]);red=np.array([128,14,20.]);white=np.array([205,205,200.])
  up=z>5.03;dn=(z<1.99)&(ay>3.3);l1=(z>4.965)&~up|(z<2.05)&~dn&(ay>3.3);col=np.where(up[...,None]|dn[...,None],red,np.where(l1[...,None],white,navy));c=np.where(f[...,None],col*np.clip(.9+.1*nd.gaussian_filter(g,40),.9,1.05)[...,None],c);print('fins',f.sum())
 # light gull gray as in the 2023 photos. The dome is a little warmer and lighter
 gray=np.clip(1-abs(c-np.array([150,158,157.])).max(2)/45,0,1);gray=np.clip(gray*1.8,0,1);dome=cov&(z>4.9)&(abs(x+1.7)<3.8)&(ay<3.8) if mat[1]=='2' else np.zeros_like(cov);T_=np.where(dome[...,None],np.array([212,209,199.])/np.array([150,158,157.]),np.array([192,192,186.])/np.array([150,158,157.]));c=c*(1+(T_-1)*gray[...,None])
 if mat[1]=='2':
  FIN=f;DM=dome&(abs(N[...,2])>.02);rn=nd.gaussian_filter(np.random.default_rng(3).normal(0,1,cov.shape).astype('f4'),30);rn/=rn.std();c=np.where(DM[...,None],np.array([211,208,198.])+rn[...,None]*1.5,c)
 # flat swatches for lettering, in unused texture space
 IM[mat]=[c,I>=0]
free=~nd.binary_dilation(IM['02___Default'][1],iterations=8);BL=40;sw={}
L=np.argwhere(np.lib.stride_tricks.sliding_window_view(free[::8,::8],(6,6)).all((2,3)))*8;COL=dict(red=(98,20,30),white=(214,214,208),dark=(44,46,48),rib=(150,152,146));used=[]
for nme,c in COL.items():
 p=next(p for p in L if all(abs(p-q).max()>60 for q in used));used.append(p);y,x=p+4;IM['02___Default'][0][y:y+BL,x:x+BL]=c;sw[nme]=((x+BL/2)/S,1-(y+BL/2)/S);IM.setdefault('sw',[]).append((y,x))
print('swatches',sw);np.save(Path(out).resolve().parent/'e2d_dark.npy',sw['dark'])
def save(arr,f,s,q=93):Image.fromarray(np.clip(arr,0,255).astype('u1')).resize((s,s),Image.LANCZOS).save(Path(tex)/f,quality=q,subsampling=0)
MT={'01___Default':'E2D_Airframe','02___Default':'E2D_Dome_Tail_Gear','03___Default':'E2D_Cockpit','04___Default':'E2D_Glass'}
orm2=np.asarray(image(4)).astype('f4').copy();nr2=np.asarray(image(5)).astype('f4').copy()
orm2[DM]=(250,105,0);orm2[FIN]=(250,110,0);nr2[SP]=(128,128,255)
for y,x in IM['sw']:orm2[y-6:y+BL+6,x-6:x+BL+6]=(255,150,0);nr2[y-6:y+BL+6,x-6:x+BL+6]=(128,128,255)
for m,c,o,r,s in(('01___Default',IM['01___Default'][0],np.asarray(image(1)),np.asarray(image(2)),2048),('02___Default',IM['02___Default'][0],orm2,nr2,2048),('03___Default',np.asarray(image(6)),np.asarray(image(7)),np.asarray(image(8)),512)):
 save(c,MT[m]+'_BaseColor.jpg',4096 if s==2048 else 1024,90);save(o,MT[m]+'_ORM.jpg',s,88);save(r,MT[m]+'_Normal.jpg',s,90)
# ---- lettering
D='02___Default';bv=tree(a.take(a.m!='04___Default'));M={'':[],**{k:[] for k in NUM}}
def tx(s,c,r,u,h,col,key='',**q):M[key].append(text(s,c,r,u,h,bv,sw[col],D,**q))
Z=(0,0,1);X=(1,0,0)
for sd in(1,-1):
 r=(-sd,0,0);tx('NAVY',(-5.95,sd*.8,1.98),r,Z,.42,'dark');tx('VAW-124',(-5.95,sd*.75,1.64),r,Z,.14,'dark',cell=.1);tx('USS GERALD R. FORD',(-5.95,sd*.8,2.33),r,Z,.10,'dark',cell=.1)
 u=np.array((0,sd*-.14,1.));u/=np.linalg.norm(u);tx('AJ',(-8.18,sd*3.62,4.25),r,u,.44,'white',reach=.45);
 for k_ in NUM:tx(k_,(7.03,sd*.88,1.63),r,Z,.44,'red',key=k_)
for k_ in NUM:tx('AJ '+k_,(.12,-6.1,3.3),(0,-1,0),X,.62,'dark',key=k_)
# ---- fold, settle and write
def fold_all(m):
 b,p1,p2=cut_wing(m);return b,p1,p2
base=join([a]+M['']);b,p1,p2=cut_wing(base);P1,P2=PAR=(p1,p2)
FZ=dict(hx=-.45,hz=3.5,tilt=9.6)
def settle(m,k=[None]):
 """nose strut a little longer than the main ones: 1.6 degrees nose up"""
 R=rot((0,1,0),-1.6);return Mesh(m.v@R.T,m.t,m.uv,m.m)
def panel(p,sd):
 q=fold(p,sd,FZ['hx'],FZ['hz'],FZ['tilt'],FZ['toe'],0);return q
fitp=lambda toe:(FZ.update(toe=toe),panel(p1,1))[1]
def spread(toe):q=fitp(toe).v;r=q[q[:,0]>q[:,0].max()-1.2][:,1].max();t=q[q[:,0]<q[:,0].min()+1.2][:,1].max();return t-r
ts=np.linspace(-2,8,41);FZ['toe']=float(ts[np.argmin([abs(spread(t)) for t in ts])]);OUT=4.47-panel(p1,1).v[:,1].max();print('toe',FZ['toe'],'hinge y',OUT)
def fin_panel(p,sd):q=panel(p,sd);q.v[:,1]+=sd*OUT;return q
caps=[cap(p,sd,sw['rib'],D,-sd) for p,sd in((p1,1),(p2,-1))];stub=[cap(p,sd,sw['rib'],D,sd) for p,sd in((p1,1),(p2,-1))]
main=settle(join([b]+stub+[fin_panel(join([p,c]),sd) for p,c,sd in((p1,caps[0],1),(p2,caps[1],-1))]))
nums={}
for k_ in NUM:
 q=join(M[k_]);wing=(q.v[q.t][:,:,2].min(1)>3.0);nums[k_]=settle(join([q.take(~wing),fin_panel(q.take(wing),-1)]))
gz=min(main.v[(main.v[:,0]>5.5)&(main.v[:,0]<7.6)][:,2].min(),9);print('nose wheels at',gz.round(3),'folded width',np.ptp(main.v[:,1]).round(3),'length',np.ptp(main.v[:,0]).round(3),'height',main.v[:,2].max().round(3))
np.savez(Path(out).resolve().parent/'e2d_parts.npz',v=main.v,t=main.t,uv=main.uv,m=main.m,**{f'n{k_}_{f}':getattr(nums[k_],f) for k_ in NUM for f in 'v t uv m'.split()})
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;mats={}
for m,nme in MT.items():
 w=bpy.data.materials.new(nme);w.use_nodes=True;t=w.node_tree;p=t.nodes['Principled BSDF'];mats[m]=w
 def img(f,d):
  i=bpy.data.images.load(str((Path(tex)/f).resolve()));i.pack()
  if d:i.colorspace_settings.name='Non-Color'
  x=t.nodes.new('ShaderNodeTexImage');x.image=i;return x.outputs[0]
 if 'Glass' in nme:p.inputs['Base Color'].default_value=(.03,.04,.045,1);p.inputs['Roughness'].default_value=.06;p.inputs['Alpha'].default_value=.55;w.surface_render_method='BLENDED';continue
 t.links.new(img(nme+'_BaseColor.jpg',0),p.inputs['Base Color']);sp=t.nodes.new('ShaderNodeSeparateColor');t.links.new(img(nme+'_ORM.jpg',1),sp.inputs[0]);t.links.new(sp.outputs[1],p.inputs['Roughness']);t.links.new(sp.outputs[2],p.inputs['Metallic']);nm=t.nodes.new('ShaderNodeNormalMap');t.links.new(img(nme+'_Normal.jpg',1),nm.inputs['Color']);t.links.new(nm.outputs[0],p.inputs['Normal'])
root=bpy.data.collections.new('E-2D | full');s.collection.children.link(root)
o=bpy.data.objects.new('E-2D',to_blender(main,'E-2D full',mats));root.objects.link(o)
for k_,q in nums.items():w=bpy.data.objects.new('E-2D number '+k_,to_blender(q,'E-2D number '+k_,mats));root.objects.link(w);w.parent=o;w.hide_render=w.hide_viewport=k_!='600'
bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(out),compress=True);print('triangles',len(main.t),{k_:len(q.t) for k_,q in nums.items()})
