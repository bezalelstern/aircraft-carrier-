
import bpy,sys,numpy as np
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); R=bpy.data.objects['F18F']; R.animation_data.action=None; G=bpy.data.objects['F18_Gear']; O=bpy.data.objects
def T(o):
    dg=bpy.context.evaluated_depsgraph_get(); e=o.evaluated_get(dg); m=e.to_mesh(); m.calc_loop_triangles(); M=np.array(o.evaluated_get(dg).matrix_world)
    v=np.array([x.co for x in m.vertices])@M[:3,:3].T+M[:3,3]; return BVHTree.FromPolygons(v.tolist(),[t.vertices for t in m.loop_triangles]),v
def st(**k):
    for a in('wing_fold','flaps','pitch','roll','rudder','canopy','hook'): R[a]=float(k.get(a,0))
    R.update_tag(); bpy.context.scene.frame_set(1); bpy.context.view_layer.update()
mv=[o for o in O if o.type=='MESH' and any(k in o.name for k in('WingOuter','Aileron','Slat','Flap','Tailplane','Rudder','Hook','Canopy'))]
al=[o for o in O if o.type=='MESH' and not o.hide_render and (o.name.startswith('F18'))]
base=None
for nm,k in [('neutral',{}),('fold.25',dict(wing_fold=.25)),('fold.5',dict(wing_fold=.5)),('fold1',dict(wing_fold=1)),('flaps.5',dict(flaps=.5)),('flaps1',dict(flaps=1)),('pitch+',dict(pitch=1)),('pitch-',dict(pitch=-1)),('roll',dict(roll=1)),('flaps+roll',dict(flaps=1,roll=1)),('rud+',dict(rudder=1)),('rud-',dict(rudder=-1)),('pitch-rud',dict(pitch=1,roll=1,rudder=1)),('can.2',dict(canopy=.2)),('can1',dict(canopy=1)),('hook.5',dict(hook=.5)),('hook1',dict(hook=1))]:
    st(**k); t={o.name:T(o) for o in al}; r={}
    for a in mv:
        for b in al:
            if a.name==b.name or (b in mv and b.name<a.name): continue
            n=len(t[a.name][0].overlap(t[b.name][0]))
            if n: r[a.name[5:]+'|'+b.name[5:]]=n
    if base is None: base=r; print('neutral',r); print('span',max(v[:,1].max() for _,v in t.values())*2)
    else: print(nm,{q:n for q,n in r.items() if n>base.get(q,0)+3})
    if nm in('fold1','can1','hook1'): print('   span %.2f top %.2f low %.2f'%(max(v[:,1].max() for _,v in t.values())-min(v[:,1].min() for _,v in t.values()),max(v[:,2].max() for _,v in t.values()),min(v[:,2].min() for n_,(_,v) in t.items() if 'Hook' in n_)))
