import bpy,sys
from mathutils.bvhtree import BVHTree
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); r=bpy.data.objects['F18_Gear']; O=bpy.data.objects
if r.animation_data: r.animation_data.action=None
def setp(**k):
    for a,v in k.items(): r[a]=float(v)
    r.update_tag(); bpy.context.view_layer.update()
def tr(o): return BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[p.vertices for p in o.data.polygons])
env=[o for o in O if o.type=='MESH' and (o.name.startswith('F18F_Bay') or o.name=='F18F_Airframe')]; et={o.name:tr(o) for o in env}
gear=[o for o in O if o.type=='MESH' and o.name.startswith('F18_') and 'MLG_R' not in o.name]; doors=[o for o in O if o.name.startswith('F18F_Door_') and not o.name.endswith('_R') or o.name in('F18F_Door_NoseFwd_R','F18F_Door_NoseAft_R')]
step=[float(x) for x in sys.argv[2].split(',')]
for g in step:
    c=0 if g>0 else .8
    setp(gear=g,main_compress=c,nose_compress=c); gt={o.name:tr(o) for o in gear}; dt={o.name:tr(o) for o in doors}; out={}
    for n,t in gt.items():
        for d,u in list(dt.items())+list(et.items()):
            h=t.overlap(u)
            if h: out[(n[4:],d[5:])]=len(h)
    for d,u in dt.items():
        for e,v in dt.items():
            if d<e and u.overlap(v): out[(d[5:],e[5:])]=len(u.overlap(v))
    print(g,out)
