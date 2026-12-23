"""Round G05: VFA-213 markings on F18F-G04.blend. Run: python build.py OUT.blend [number]
Reads the original base color map from the blend, paints it with paint.py and packs the result back."""
import bpy,os,subprocess,sys,tempfile,numpy as np
H=os.path.dirname(os.path.abspath(__file__)); OUT=os.path.abspath(sys.argv[1]); NUM=sys.argv[2] if len(sys.argv)>2 else '202'
SRC=os.path.join(H,'../../Models/F18F-G04.blend'); T=tempfile.mkdtemp(); bpy.ops.wm.open_mainfile(filepath=SRC); O=bpy.data.objects; R,G=O['F18F'],O['F18_Gear']; act={r:r.animation_data.action for r in(R,G)}
for r in(R,G): r.animation_data.action=None
G['gear']=1.
for r in(R,G): r.update_tag()
bpy.context.view_layer.update(); P,U,OB,names=[],[],[],[]
for o in O:                                                 # painted triangles in the pose with doors closed and wings spread
    if o.type!='MESH' or 'airframe' not in [m.name for m in o.data.materials if m]: continue
    me=o.data; me.calc_loop_triangles(); uv=me.uv_layers.active.data; M=np.array(o.matrix_world); co=np.array([v.co for v in me.vertices])@M[:3,:3].T+M[:3,3]; ai=[m.name for m in me.materials].index('airframe'); k=len(names); names.append(o.name)
    for t in me.loop_triangles:
        if t.material_index==ai: P.append(co[list(t.vertices)]); U.append([uv[l].uv[:] for l in t.loops]); OB.append(k)
np.savez(T+'/tri.npz',P=np.array(P,'f8'),U=np.array(U,'f8'),OB=np.array(OB),names=np.array(names)); i=bpy.data.images['basecolor.png']; open(T+'/in.png','wb').write(i.packed_file.data)
subprocess.run([sys.executable,os.path.join(H,'paint.py'),T+'/tri.npz',T+'/in.png',T+'/basecolor.png',NUM],check=True)
G['gear']=0.; [setattr(r.animation_data,'action',a) for r,a in act.items()]; i.unpack(method='REMOVE'); i.filepath=T+'/basecolor.png'; i.source='FILE'; i.reload(); i.pack(); i.filepath='//basecolor.png'; R['modex']=NUM
t=bpy.data.texts['README']; s=t.as_string().replace('round G04: landing gear','round G05: VFA-213 markings, landing gear'); t.clear(); t.write(s+f'\nG05 markings: aircraft {NUM} of VFA-213, tail code AJ, placed from U.S. Navy photos DVIDS 7867056 and 7896206. The lion is an original drawing, not the squadron emblem. No shape changed.\n'); bpy.context.scene.frame_set(1); bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True)
