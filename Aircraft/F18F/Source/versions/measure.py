"""Triangle counts and shape error of reduced aircraft versions, in the parked pose. Run: python measure.py"""
import bpy,bmesh,os,numpy as np
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../Models/F18F-G04.blend'),use_scripts=False)
O=bpy.data.objects; R=O['F18F']; G=O['F18_Gear']
for r in(R,G):
    if r.animation_data: r.animation_data.action=None
def low(n):
    o=O[n]; return np.array([o.matrix_world@v.co for v in o.data.vertices])
g=low('F18F_GearExtended_Ref'); print('orig gear bounds',g.min(0).round(3),g.max(0).round(3)); 
nose=g[g[:,0]>4.5]; main=g[g[:,0]<2]; print('orig low nose/main',nose[:,2].min().round(3),main[:,2].min().round(3)); w=main[(main[:,2]<main[:,2].min()+.03)&(main[:,1]>0)]; print('main contact',w.mean(0).round(2)); w=nose[nose[:,2]<nose[:,2].min()+.03]; print('nose contact',w.mean(0).round(2))
R['wing_fold']=1.; G['main_compress']=.8; G['nose_compress']=.8
for r in(R,G): r.update_tag()
bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get()
def grab(pred):
    V,F,M=[],[],[]; k=0
    for o in O:
        if o.type!='MESH' or o.name.endswith('_Ref') or not pred(o.name): continue
        e=o.evaluated_get(dg); m=e.to_mesh(); m.calc_loop_triangles(); mw=np.array(e.matrix_world)
        v=np.array([x.co for x in m.vertices])@mw[:3,:3].T+mw[:3,3]; V.append(v); F+=[[i+k for i in t.vertices] for t in m.loop_triangles]; k+=len(v)
    return np.concatenate(V),F
inside=('Cockpit','Bay','HUD','CanopySeal','CanopyMirrors','CanopyActuator','CanopyRod','FoldHinge')
sets={'airframe outside':lambda n:n.startswith('F18F') and not any(k in n for k in inside),'inside parts':lambda n:n.startswith('F18F') and any(k in n for k in inside),'new gear':lambda n:n.startswith('F18_')}
S={k:grab(f) for k,f in sets.items()}
for k,(v,f) in S.items(): print(k,'tris',len(f),v.min(0).round(2),v.max(0).round(2))
def dec(v,f,target):
    me=bpy.data.meshes.new('d'); me.from_pydata(v.tolist(),[],f); b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts[:],dist=.0015); b.to_mesh(me); b.free()
    o=bpy.data.objects.new('d',me); bpy.context.scene.collection.objects.link(o); m=o.modifiers.new('d','DECIMATE'); m.ratio=min(1,target/len(f)); m.use_collapse_triangulate=True; d=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(d).to_mesh(); vv=[x.co.copy() for x in e.vertices]; ff=[tuple(p.vertices) for p in e.polygons]; t=BVHTree.FromPolygons(vv,ff); bpy.data.objects.remove(o); return t,len(ff)
rng=np.random.default_rng(1)
def err(v,f,t):
    F=np.array(f); a=v[F]; A=np.linalg.norm(np.cross(a[:,1]-a[:,0],a[:,2]-a[:,0]),axis=1); i=rng.choice(len(F),6000,p=A/A.sum()); r=rng.random((6000,2)); r[r.sum(1)>1]=1-r[r.sum(1)>1]; p=a[i,0]+(a[i,1]-a[i,0])*r[:,:1]+(a[i,2]-a[i,0])*r[:,1:]
    d=np.array([t.find_nearest(q)[3] for q in p])*100; return 'mean %.1f p95 %.1f p99 %.1f max %.1f cm'%(d.mean(),np.percentile(d,95),np.percentile(d,99),d.max())
for nm,targets in(('airframe outside',(12000,6000,4000,2500)),('new gear',(24000,12000,5000,2000,800))):
    for t in targets: tr,n=dec(*S[nm],t); print(nm,'->',n,err(*S[nm],tr))
