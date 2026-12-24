"""One painted material for landing gear, intake and exhaust: a small palette image.
Each column is a material. The row is wear: 1 clean, 0 dirty. The wear of a point follows how much sky it sees, plus soft noise."""
import bpy,math,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
N=32;H=64
# name: clean colour (linear), metallic, roughness, dirty colour as a share of the clean one
DIRT=np.array([.115,.098,.078])
PAL={'F18_White':((.50,.505,.49),0,.45,1),'F18_Rim':((.42,.425,.42),.05,.45,1),'F18_Chrome':((.62,.63,.65),.9,.16,.4),'F18_Steel':((.33,.335,.35),.8,.38,.6),'F18_Dark':((.05,.052,.056),.4,.5,.5),
 'F18_Rubber':((.030,.030,.031),0,.86,.35),'F18_Hose':((.026,.026,.028),0,.55,.5),'F18_Brass':((.52,.38,.15),.85,.35,.5),'F18_Brake':((.12,.115,.11),.6,.6,.6),'F18_Red':((.45,.02,.015),0,.45,.7),
 'F18_Green':((.02,.30,.08),0,.25,.2),'F18_Amber':((.75,.28,.02),0,.25,.2),'F18_Lens':((.62,.68,.74),.5,.12,.2),'F18_Placard':((.52,.43,.06),0,.5,.7),
 'F18_Bay':((.50,.51,.49),0,.5,1),'F18_BayDark':((.09,.09,.09),0,.6,.6),'F18_Seal':((.035,.036,.038),0,.7,.4),'Canopy':((.012,.016,.018),0,.12,.2),'Seat':((.03,.032,.03),0,.8,.3),'Lights':((.5,.5,.5),0,.3,.5),
 'Petal':((.175,.160,.150),.75,.40,.7),'PetalIn':((.105,.098,.092),.5,.5,.6),'PetalSeal':((.30,.285,.27),.6,.42,.7),
 'Duct':((.68,.69,.68),0,.45,.9),'Fan':((.36,.37,.39),.65,.36,.8),'FanDark':((.055,.058,.062),.4,.5,.8),'Spinner':((.07,.072,.076),.2,.35,.4),
 'F18_Liner':((.50,.455,.38),.1,.75,.75),'F18_Flameholder':((.60,.56,.48),0,.8,.6),'F18_Turbine':((.24,.21,.175),.6,.5,.7)}
NAMES=list(PAL)
def image():
    """base colour (sRGB) and occlusion-roughness-metal, both H x N*8 x 3 uint8, first row is the clean end"""
    b=np.zeros((H,N*8,3));o=np.zeros((H,N*8,3));v=np.linspace(1,0,H)[:,None]
    for i,n in enumerate(NAMES):
        c,m,r,d=PAL[n];c=np.array(c);w=np.clip(1-v,0,1)**1.35*d;q=c*(1-w)+np.minimum(c,DIRT)*w;b[:,i*8:i*8+8]=q[:,None];o[:,i*8:i*8+8,0]=1;o[:,i*8:i*8+8,1]=np.clip(r+(.92-r)*w,0,1);o[:,i*8:i*8+8,2]=m*(1-w*.85)
    s=np.where(b<=.0031308,b*12.92,1.055*np.maximum(b,1e-9)**(1/2.4)-.055);return (np.clip(s,0,1)*255+.5).astype('u1'),(o*255+.5).astype('u1')
def blender_image(name,a,linear):
    h,w=a.shape[:2];i=bpy.data.images.new(name,w,h,alpha=False,is_data=linear);p=np.ones((h,w,4),'f');p[...,:3]=a[::-1]/255.;i.pixels.foreach_set(p.ravel());i.file_format='PNG';i.pack();return i
def material(name='F18_GearPaint',glow=0.):
    if name in bpy.data.materials:return bpy.data.materials[name]
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;p=t.nodes['Principled BSDF'];b,o=image()
    x=t.nodes.new('ShaderNodeTexImage');x.image=blender_image('gear_base',b,False);t.links.new(x.outputs[0],p.inputs['Base Color'])
    y=t.nodes.new('ShaderNodeTexImage');y.image=blender_image('gear_orm',o,True);s=t.nodes.new('ShaderNodeSeparateColor');t.links.new(y.outputs[0],s.inputs[0]);t.links.new(s.outputs[1],p.inputs['Roughness']);t.links.new(s.outputs[2],p.inputs['Metallic'])
    if glow:t.links.new(x.outputs[0],p.inputs['Emission Color']);p.inputs['Emission Strength'].default_value=glow      # stands in for light bounced down the duct
    return m
def tree(parts):
    V,F=[],[];k=0
    for v,f in parts:V+=v.tolist();F+=[[i+k for i in q] for q in f];k+=len(v)
    return BVHTree.FromPolygons(V,F)
g=np.arange(40)+.5;_p=np.arccos(1-2*g/40);_t=math.pi*(1+5**.5)*g;DIRS=np.column_stack((np.cos(_t)*np.sin(_p),np.sin(_t)*np.sin(_p),np.cos(_p)))
def noise(p):
    q=p*np.array([7.,9.,5.]);return .5+.25*(np.sin(q[:,0]+2*np.sin(q[:,2]*.9))+np.sin(q[:,1]*1.3+q[:,2]*1.7+1.3*np.sin(q[:,0]*.7)))
def wear(p,n,T,reach=.7):
    """share of open directions around each point with normal n"""
    r=np.zeros(len(p))
    for i in range(len(p)):
        c=DIRS@n[i];k=np.flatnonzero(c>.15);o=Vector(p[i]+n[i]*.004);s=w=0.
        for j in k:
            d=DIRS[j];h=T.ray_cast(o,Vector(d),reach)[3];a=1. if h is None else (h/reach)*.6
            if d[2]<-.3 and h is None:a=.55
            s+=a*c[j];w+=c[j]
        r[i]=s/max(w,1e-6)
    return r
def paint(ob,names,T,mw,extra=None,mat=None):
    """replace the materials of an object by the palette. names: material name of every slot"""
    me=ob.data;v=np.array([q.co[:] for q in me.vertices]);n=np.array([q.vector[:] for q in me.vertex_normals]);M=np.array(mw);P=v@M[:3,:3].T+M[:3,3];Nn=n@np.linalg.inv(M[:3,:3])
    a=wear(P,Nn,T) if extra is None else extra(P);w=np.clip(np.clip((a-.10)/.62,0,1)**1.15*(1-.42*noise(P)*(P[:,2]<1.9)),.02,.985)
    for l in list(me.uv_layers):me.uv_layers.remove(l)
    u=me.uv_layers.new(name='UVMap');col=np.array([(NAMES.index(x)+.5)/N for x in names]);mi=np.empty(len(me.polygons),'i');me.polygons.foreach_get('material_index',mi);tot=np.empty(len(me.polygons),'i');me.polygons.foreach_get('loop_total',tot);vi=np.empty(len(me.loops),'i');me.loops.foreach_get('vertex_index',vi)
    u.data.foreach_set('uv',np.column_stack([np.repeat(col[mi],tot),w[vi]]).astype('f').ravel());me.materials.clear();me.materials.append(mat or material());me.polygons.foreach_set('material_index',np.zeros(len(mi),'i'));me.update()
