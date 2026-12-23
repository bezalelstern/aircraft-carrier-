"""Catapult and wire lines, shuttle position and deck edges on ship model D18. Run: python measure_ship.py"""
import bpy,os,numpy as np,math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../Models/Ford-D18.blend'),use_scripts=False)
sc=bpy.context.scene; dg=bpy.context.evaluated_depsgraph_get(); O=bpy.data.objects
def z(x,y): h=sc.ray_cast(dg,Vector((x,y,24)),Vector((0,0,-1)),distance=60); return round(h[1].z,2) if h[0] else None, h[4].name[:28] if h[0] else ''
def pts(n): o=O[n]; return np.array([o.matrix_world@v.co for v in o.data.vertices])
W=[pts(f'Wire {i}  |  pendant.001') for i in(1,2,3)]
for w in W: a=w[w[:,1]<w[:,1].min()+.6].mean(0); b=w[w[:,1]>w[:,1].max()-.6].mean(0); print('wire ends',a.round(2),b.round(2),'mid',((a+b)/2).round(2),'ang',math.degrees(math.atan2(-(b-a)[0],(b-a)[1])), len(w))
for i in(1,2,3,4):
    p=pts(f'CAT 0{i}  |  slot lip.001'); c=p[:,:2].mean(0); u,s,v=np.linalg.svd(p[:,:2]-c,full_matrices=False); d=v[0]*np.sign(v[0][0]); t=(p[:,:2]-c)@d; sh=pts(f'CAT 0{i}  |  shuttle.001'); print('cat',i,'ang',round(math.degrees(math.atan2(d[1],d[0])),3),'aft',(c+d*t.min()).round(2),'fwd',(c+d*t.max()).round(2),'shuttle',sh.mean(0).round(2),sh.min(0).round(2),sh.max(0).round(2))
    if i==2:
        for x in np.arange(326,340,1.): y=(c+d*((x-c[0])/d[0]))[1]; print(x,round(y,2),z(x,y))
a=math.radians(9.07); P=np.array([73.07,3.79])
for s in np.arange(140,180,2.): q=P+s*np.array([math.cos(a),math.sin(a)]); print('land',s,q.round(1),z(*q),z(q[0]-1.6*math.sin(a),q[1]+1.6),z(q[0]+1.6*math.sin(a),q[1]-1.6))
for n in [o.name for o in O if o.type=='MESH' and o.visible_get() and ('entre' in o.name or 'Deck paint' in o.name)][:20]: p=pts(n); print(n,p.min(0).round(1),p.max(0).round(1))
print('stern',[ (x,z(x,3)[0]) for x in (-2,-1,0,1,2,4)])
