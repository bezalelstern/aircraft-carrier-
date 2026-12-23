"""Round G04: control surfaces, wing fold, canopy and arresting hook for the F/A-18F. python g4.py IN.blend OUT.blend"""
import bpy,bmesh,sys,math,json
import numpy as np
from mathutils import Vector,Matrix
import os; IN,OUT=(os.path.abspath(p) for p in sys.argv[1:3]); os.chdir(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0,os.path.abspath('../gear'))
bpy.ops.wm.open_mainfile(filepath=IN); sc=bpy.context.scene
AF=bpy.data.objects['F18F_Airframe']; ROOT=bpy.data.objects['F18F']; R=math.radians
import lib; from lib import Part,mat,MATS,V,unit,norm
for m in bpy.data.materials:
    if m.name.startswith('F18_'): MATS[m.name[4:]]=m
coll=bpy.data.collections.new('F18F moving surfaces'); sc.collection.children.link(coll)
def islands(bm):
    bm.verts.ensure_lookup_table(); seen=set(); L=[]
    for v in bm.verts:
        if v in seen: continue
        st=[v]; seen.add(v); c=[]
        while st:
            a=st.pop(); c.append(a)
            for e in a.link_edges:
                w=e.other_vert(a)
                if w not in seen: seen.add(w); st.append(w)
        co=np.array([x.co for x in c]); L.append((c,co.min(0),co.max(0)))
    return L
def smooth_mods(o):
    for m in AF.modifiers:
        n=o.modifiers.new(m.name,m.type)
        if m.type=='NODES':
            n.node_group=m.node_group
            for k in m.keys():
                try: n[k]=m[k]
                except Exception: pass
def split(src,bm,verts,name,pivot,parent=None):
    """move whole islands out of bm into a new object with its origin at pivot"""
    S=set(verts); dl=bm.verts.layers.int['t']
    for v in bm.verts: v[dl]=1 if v in S else 0
    cp=bm.copy(); l=cp.verts.layers.int['t']; bmesh.ops.delete(cp,geom=[v for v in cp.verts if not v[l]],context='VERTS'); bmesh.ops.delete(bm,geom=[v for v in bm.verts if v[dl]],context='VERTS')
    return mk(src,cp,name,pivot,parent)
def mk(src,cp,name,pivot,parent=None):
    l=cp.verts.layers.int.get('t'); 
    if l: cp.verts.layers.int.remove(l)
    bmesh.ops.translate(cp,verts=cp.verts,vec=-Vector(pivot)); me=bpy.data.meshes.new(name); cp.to_mesh(me); cp.free()
    for m in src.data.materials: me.materials.append(m)
    o=bpy.data.objects.new(name,me); coll.objects.link(o); o['tl_id']=name; o['pv']=[float(x) for x in pivot]; par=parent or ROOT; o.parent=par; o.location=Vector(pivot)-Vector(par['pv'] if 'pv' in par else (0,0,0)); smooth_mods(o); return o
PROPS=dict(wing_fold=(0,0,1,'0 spread, 1 folded'),flaps=(0,0,1,'0 up, 1 full: leading edge, trailing edge and aileron droop'),pitch=(0,-1,1,'tailplanes, 1 nose up'),roll=(0,-1,1,'ailerons and differential tail, 1 right wing down'),
  rudder=(0,-1,1,'1 nose right'),canopy=(0,0,1,'0 closed, 1 open'),hook=(0,0,1,'0 up, 1 down'))
for k,(v,a,b_,d) in PROPS.items(): ROOT[k]=float(v); ROOT.id_properties_ui(k).update(min=a,max=b_,description=d)
MOTION=[]
def hinge(o,axis,expr,use,note=''):
    ax=Vector(axis).normalized(); o.rotation_mode='AXIS_ANGLE'; o.rotation_axis_angle=(0,*ax); d=o.driver_add('rotation_axis_angle',0).driver; d.type='SCRIPTED'
    for n,p in use.items(): v=d.variables.new(); v.name=n; v.type='SINGLE_PROP'; v.targets[0].id=ROOT; v.targets[0].data_path=f'["{p}"]'
    d.expression=expr; MOTION.append(dict(part=o.name,parent=o.parent.name,pivot=[round(float(x),4) for x in o['pv']],axis=[round(x,5) for x in ax],angle_rad=expr,inputs=use,note=note))
bm=bmesh.new(); bm.from_mesh(AF.data); bm.verts.layers.int.new('t'); I=islands(bm)
def find(sg,x0,x1,y0,y1,z0,z1,tol=.03):
    """island whose bounding box matches the port-side box, mirrored for starboard"""
    if sg<0: y0,y1=-y1,-y0
    t=np.array([x0,y0,z0,x1,y1,z1]); r=[]
    for i,(c,a,b_) in enumerate(I):
        if np.abs(np.r_[a,b_]-t).max()<tol: r.append(i)
    if not r: print('MISSING',sg,x0,y0,z0)
    return [v for i in r for v in I[i][0]]
def ends(vs,lead,frac):
    """hinge points near the root and tip: lead=+1 uses the front edge, -1 the rear edge"""
    co=np.array([v.co for v in vs]); y=np.abs(co[:,1]); out=[]
    for q in(y.min(),y.max()):
        s=co[np.abs(y-q)<.06]; k=s[(s[:,0]*lead).argmax()]; near=s[np.abs(s[:,0]-k[0])<.12]; ch=np.ptp(s[:,0]); out.append(np.array([k[0]-lead*frac*ch,k[1],near[:,2].mean()]))
    a,b_=out; ax=b_-a; ax=ax if ax[1]>0 else -ax; return (a+b_)/2,ax
YF,ZF=4.622,2.236                                   # wing fold hinge
report={}
for sg in(1,-1):
    s='L' if sg>0 else 'R'; F=lambda *b_: find(sg,*b_)
    # ---- outer wing panel: cut the shell at the fold
    shell=max(I,key=lambda q:len(q[0]))[0]
    geom=[f for f in bm.faces if f.verts[0] in set(shell)] if sg>0 else None
    near=[f for f in bm.faces if f.calc_center_median().y*sg>4.0 and len(f.verts[0].link_faces)>0]
    main=set(id(v) for v in shell) ; near=[f for f in near if all(id(v) in main for v in f.verts)]
    g=list({e for f in near for e in f.edges})+near+list({v for f in near for v in f.verts}); r=bmesh.ops.bisect_plane(bm,geom=g,plane_co=(0,YF*sg,0),plane_no=(0,sg,0),dist=1e-5)
    cutv={v for v in r['geom_cut'] if isinstance(v,bmesh.types.BMVert)}; cute=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)]
    bmesh.ops.split_edges(bm,edges=cute); I=islands(bm)
    outer=[]; 
    for c,a,b_ in I:
        lo,hi=(a[1],b_[1]) if sg>0 else (-b_[1],-a[1])
        if lo>4.36 and a[0]>-2.2 and b_[0]<1.3: outer+=[v for v in c]
    ail=F(-2.05,-1.21,4.37,6.38,2.08,2.25); le=F(-.45,.88,4.64,6.29,2.03,2.21); fa=F(-1.62,-1.31,4.98,5.19,1.99,2.15)+F(-1.6,-1.34,5.91,5.94,1.95,2.11)
    pa,axa=ends(ail,1,.10); pl,axl=ends(le,-1,.10); skip=set(ail)|set(le)|set(fa)
    W=split(AF,bm,[v for v in outer if v not in skip],f'F18F_WingOuter_{s}',(0,YF*sg,ZF)); hinge(W,(sg,0,0),'f*%.5f'%R(100),dict(f='wing_fold'),'fold')
    o=split(AF,bm,ail+fa,f'F18F_Aileron_{s}',pa,W); hinge(o,axa,'-f*%.4f%+.4f*r'%(R(42),-R(25)*sg),dict(f='flaps',r='roll'),'droops with the flaps')
    o=split(AF,bm,le,f'F18F_SlatOuter_{s}',pl,W); hinge(o,axl,'f*%.4f'%R(34),dict(f='flaps')); I=islands(bm)
    # ---- inboard surfaces
    q=F(-2.2,-.79,1.26,4.34,2.15,2.45); p,ax=ends(q,1,.10); br=F(-1.29,-1.03,3.55,3.59,2.03,2.19)+F(-1.02,-.76,1.56,1.59,2.09,2.25); o=split(AF,bm,q+br,f'F18F_Flap_{s}',p); hinge(o,ax,'-f*%.4f'%R(40),dict(f='flaps')); I=islands(bm)
    q=F(.21,2.19,1.86,4.62,2.08,2.39); p,ax=ends(q,-1,.10); o=split(AF,bm,q,f'F18F_SlatInner_{s}',p); hinge(o,ax,'f*%.4f'%R(34),dict(f='flaps')); I=islands(bm)
    q=F(-6.94,-3.08,1.0,3.58,1.98,2.19); co=np.array([v.co for v in q]); rt=co[np.abs(np.abs(co[:,1])-1.0)<.05]; piv=np.array([-4.86,1.0*sg,rt[:,2].mean()]); o=split(AF,bm,q,f'F18F_Tailplane_{s}',piv)
    tip=co[np.abs(co[:,1])>3.5]; dz=(tip[:,2].mean()-rt[:,2].mean())/2.58; hinge(o,(0,1,dz*sg),'p*%.4f%+.4f*r'%(R(20),-R(6)*sg),dict(p='pitch',r='roll')); I=islands(bm)
    q=F(-4.57,-3.5,.93,1.64,2.55,4.36); co=np.array([v.co for v in q]); lo=co[co[:,2]<co[:,2].min()+.12]; hi=co[co[:,2]>co[:,2].max()-.12]; a=lo[lo[:,0].argmax()].copy(); b_=hi[hi[:,0].argmax()].copy(); a[1]=lo[:,1].mean() if 0 else a[1]; ax=b_-a; a[0]-=.03; o=split(AF,bm,q,f'F18F_Rudder_{s}',(a+b_)/2-np.array([.0,0,0])); hinge(o,ax,'y*%.4f'%R(30),dict(y='rudder')); I=islands(bm)
    report[s]=dict(outer=len(outer))
# ---- arresting hook
hk=[v for c,a,b_ in I if b_[0]<-4.2 and a[0]>-6.2 and abs(a[1])<.14 and abs(b_[1])<.14 and a[2]>1.28 and b_[2]<1.95 and len(c) in(128,20,209,56,24) and a[0]<-4.2 and not(len(c)==24 and a[0]>-4.4) for v in c]
print('hook verts',len(hk)); o=split(AF,bm,hk,'F18F_Hook',(-4.24,0,1.365)); hinge(o,(0,-1,0),'h*%.4f'%R(68),dict(h='hook')); I=islands(bm)
# ---- canopy: rails, bows and glass
XC=[3.60,3.88,4.07,4.27,4.47,4.69,4.91,5.13,5.36,5.59,5.72,5.87,6.02,6.17,6.32,6.48,6.61,6.82,6.95]; ZC=[2.985,2.978,2.962,2.942,2.922,2.908,2.884,2.856,2.828,2.800,2.780,2.757,2.734,2.712,2.692,2.690,2.680,2.690,2.690]
YC=[.40,.402,.418,.428,.434,.440,.443,.443,.440,.434,.430,.422,.418,.412,.408,.405,.402,.398,.398]
def on_canopy(f):
    c=f.calc_center_median(); x=c.x; y=abs(c.y)
    if not(3.655<x<6.95) or y>.47 or c.z<np.interp(x,XC,ZC)-.001: return False
    if x>6.75: return max(v.co.x for v in f.verts)<np.interp(c.z,[2.70,2.77,2.85,2.89,2.94,2.99,3.05,3.10,3.13],[6.866,6.874,6.892,6.900,6.914,6.928,6.940,6.948,6.955])+.006
    if 5.47<x<5.66: return y<np.interp(x,XC,YC)+(.03 if c.z>2.845 else .004)
    if x<3.76 and c.z>3.0: return True
    return y<np.interp(x,XC,YC)+.001 and not(.42<f.normal.z<.93 and c.z<np.interp(x,XC,ZC)+.02)
PC=(3.64,0.,3.0); fr=[f for f in bm.faces if on_canopy(f)]; print('canopy frame faces',len(fr)); cut=[e for f in fr for e in f.edges if any(h not in set() and h not in FS for h in e.link_faces)] if (FS:=set(fr)) else []
bmesh.ops.split_edges(bm,edges=list(set(cut))); fr=[f for f in bm.faces if on_canopy(f)]; CAN=split(AF,bm,list({v for f in fr for v in f.verts}),'F18F_CanopyFrame',PC); I=islands(bm)
def part_of(src,test,name,parent):
    b2=bmesh.new(); b2.from_mesh(src.data); b2.verts.layers.int.new('t'); vs=[v for c,a,b_ in islands(b2) if test(len(c),a,b_) for v in c]; o=split(src,b2,vs,name,PC,parent); b2.verts.layers.int.remove(b2.verts.layers.int['t']); b2.to_mesh(src.data); b2.free(); o['pv']=list(PC); o.location=(0,0,0); return o
g_=part_of(bpy.data.objects['F18F_Canopy'],lambda n,a,b_: b_[0]<6.915,'F18F_CanopyGlass',CAN); bpy.data.objects['F18F_Canopy'].name='F18F_Windshield'
part_of(bpy.data.objects['F18F_Cockpit'],lambda n,a,b_: a[0]>6.84 and b_[0]<6.96 and a[2]>2.93,'F18F_CanopyMirrors',CAN)
hinge(CAN,(0,-1,0),'c*%.4f'%R(48),dict(c='canopy'),'also rises 0.07 m')
d=CAN.driver_add('location',2).driver; d.type='SCRIPTED'; v=d.variables.new(); v.name='c'; v.type='SINGLE_PROP'; v.targets[0].id=ROOT; v.targets[0].data_path='["canopy"]'; d.expression='3.0+0.07*c'
bm.verts.layers.int.remove(bm.verts.layers.int['t'])
bm.to_mesh(AF.data); bm.free(); print(report); exec(open('g4b.py').read())
