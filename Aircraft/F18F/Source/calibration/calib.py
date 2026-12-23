"""Scale, orient and re-origin the bohmerang F/A-18F. Run: python calib.py F-18.blend OUT.blend
F-18.blend is the original from the Sketchfab download."""
import bpy,sys,json
from mathutils import Matrix
S=18.31/182.86                       # source units to metres, from the published overall length
MAIN_X,GROUND_Z=0.353,-1.985         # parked main axle station and ground plane, measured in U.S. Navy photo 6574035
bpy.ops.wm.open_mainfile(filepath=sys.argv[1],use_scripts=False); sc=bpy.context.scene
for o in list(bpy.data.objects):
    if o.type!='MESH': bpy.data.objects.remove(o)
T=Matrix.Translation((-MAIN_X,0,-GROUND_Z))@Matrix.Scale(S,4)
names={'F18-airframe':'F18F_Airframe','F18-canopy':'F18F_Canopy','F18-cockpit':'F18F_Cockpit','F18-hud':'F18F_HUD','F18-rails':'F18F_Pylons','F18-landingOff':'F18F_DoorsClosed_Ref','F18-landingOn':'F18F_GearExtended_Ref','F18-landingOnLight':'F18F_GearLight_Ref'}
main=bpy.data.collections.new('F18F airframe'); ref=bpy.data.collections.new('F18F original gear (reference)'); sc.collection.children.link(main); sc.collection.children.link(ref)
root=bpy.data.objects.new('F18F',None); root.empty_display_size=1; main.objects.link(root); root['tl_id']='F18F'
for a,n in names.items():
    o=bpy.data.objects[a]; o.data.transform(T@o.matrix_world); o.parent=None; o.matrix_world=Matrix(); o.data.update()
    for c in list(o.users_collection): c.objects.unlink(o)
    (ref if n.endswith('_Ref') else main).objects.link(o); o.name=n; o.data.name=n; o.parent=root; o['tl_id']=n
ref.hide_render=True; ref.hide_viewport=True
for c in list(bpy.data.collections):
    if c not in (main,ref) and not c.all_objects: bpy.data.collections.remove(c)
sc.unit_settings.system='METRIC'; sc.unit_settings.scale_length=1; root['parked_wheelbase_m']=5.80; root['track_m']=3.21
t=bpy.data.texts.new('README'); t.write('''F/A-18F airframe, calibrated. Metres, +X forward, +Y port, +Z up.
Origin: parked ground plane, midway between the parked main axles.
Base model: "Boeing F/A-18F Super Hornet - Free" by bohmerang, CC BY-NC-SA 4.0, non-commercial use only.
https://sketchfab.com/3d-models/boeing-fa-18f-super-hornet-free-447caa975f534554a83f70f0877b73fb
Changes: scaled, re-origined, renamed. Any derivative must keep this credit and licence.
The original gear is fully extended and kept hidden as a reference.
''')
bpy.ops.outliner.orphans_purge(do_recursive=True)
import numpy as np
P=np.array([v.co for o in main.objects if o.type=='MESH' for v in o.data.vertices]); print('min',P.min(0).round(3),'max',P.max(0).round(3),'size',(P.max(0)-P.min(0)).round(3))
bpy.ops.wm.save_as_mainfile(filepath=sys.argv[2],compress=True)
