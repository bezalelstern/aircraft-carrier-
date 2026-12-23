import bpy,sys,os,random,math
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from kin import *
bpy.ops.wm.open_mainfile(filepath=sys.argv[1]); r=bpy.data.objects['F18_Gear']; O=bpy.data.objects
if r.animation_data: r.animation_data.action=None
def setp(**k):
    for a,v in k.items(): r[a]=float(v)
    r.update_tag(); bpy.context.view_layer.update()
BASE=dict(gear=0,main_compress=STATIC,nose_compress=STATIC,launch_bar=0,steer=0,wheel_roll=0)
if r.animation_data: r.animation_data.action=None
setp(**BASE); ref={o.name:o.matrix_world.copy() for o in O}
# rest pose equals authored pose

z=np.load('plan.npz'); P,Q=z['P'],z['Q']; z=np.load('brace.npz'); B,W=z['B'],z['W']
def world(n,p): return O[n].matrix_world@(ref[n].inverted()@Vector(p))
mx={}
def chk(k,a,b): mx[k]=max(mx.get(k,0),(a-b).length*1000)
WB=ref['F18_NLG_Mount'].translation.x
nl=lambda x,y,z:Vector((WB+x,y,z))
random.seed(1)
for i in range(150):
    c=dict(gear=random.random(),main_compress=random.random(),nose_compress=random.random(),launch_bar=random.random(),steer=random.uniform(-1,1)); setp(**c)
    for s,m in(('L',1),('R',-1)):
        n=lambda x:f'F18_MLG_{s}_{x}'; v=lambda p:Vector((p[0],p[1]*m,p[2]))
        E=ref[n('BraceLower')].translation
        chk('brace elbow',world(n('BraceUpper'),E),world(n('BraceLower'),E)); chk('brace to leg',world(n('BraceLower'),v(W)),world(n('Trunnion'),v(W)))
        chk('planing link to barrel',world(n('PlaningLink'),v(Q)),world(n('Barrel'),v(Q)))
        a=world(n('ShockCylinder'),v(S1)); d=(world(n('ShockCylinder'),v(S2))-a).normalized(); q=O[n('ShockPiston')].matrix_world.translation; chk('shock axis',a+d*(q-a).length,q)
        a2=world(n('ShockPiston'),v(S1)); chk('shock rod axis',(a2-q).normalized(),-d)
    n='F18_NLG_'; DU,DL=nl(4.55,0,1.425),nl(5.675,0,.80); a=O[n+'DragCylinder'].matrix_world.translation; q=O[n+'DragRod'].matrix_world.translation
    chk('drag brace axis',(world(n+'DragCylinder',DL)-a).normalized(),(q-a).normalized()); chk('drag rod axis',(world(n+'DragRod',DU)-q).normalized(),(a-q).normalized()); chk('drag brace to strut',q,world(n+'Strut',DL))
    TU,TL=nl(5.76,0,.555),nl(5.773,0,.325); D=(TL-TU).length; e=(TL-TU)/D; aft=Vector((-1,0,0)); aft=(aft-e*e.dot(aft)).normalized(); E0=TU+e*D/2+aft*math.sqrt(.275**2-D*D/4)
    chk('torque link elbow',world(n+'TorqueUpper',E0),world(n+'TorqueLower',E0))
print({k:round(v,3) for k,v in mx.items()},'mm (axis items x1000)')
def bvhs(): return {o.name:BVHTree.FromPolygons([o.matrix_world@v.co for v in o.data.vertices],[p.vertices for p in o.data.polygons]) for o in O if o.type=='MESH' and o.name.startswith('F18_') and 'MLG_R' not in o.name}
def hits():
    b=bvhs(); k=sorted(b); return {(a,c):len(b[a].overlap(b[c])) for i,a in enumerate(k) for c in k[i+1:] if a[:7]==c[:7] and b[a].overlap(b[c])}
setp(**BASE); h0=hits(); print('touching at rest:',{(a[4:],c[4:]):n for (a,c),n in h0.items()})
def test(l,**k):
    setp(**{**BASE,**k}); h=hits(); new={(a[4:],c[4:]):n for (a,c),n in h.items() if (a,c) not in h0}; print(l,k,new)
for g in(.08,.16,.24,.32,.4,.48,.56,.64,.72,.78): test('air',gear=g,main_compress=0,nose_compress=0)
test('ext',main_compress=0,nose_compress=0); test('bottomed',main_compress=1,nose_compress=1); test('bar',launch_bar=1); test('bar',launch_bar=1,nose_compress=.95)
for s in(-1,-.5,.5,1): test('steer',steer=s)
setp(**{**BASE,'gear':1,'main_compress':0,'nose_compress':0})
for k in('MLG_L','NLG'):
    P_=np.array([o.matrix_world@v.co for o in O if o.type=='MESH' and o.name.startswith('F18_') and k in o.name for v in o.data.vertices]); print('stowed',k,P_.min(0).round(2),P_.max(0).round(2))
