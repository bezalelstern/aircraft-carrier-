"""Render the full aircraft beside the built versions. python check.py G06.blend VERSIONS.blend OUT.jpg [catapult]"""
import sys,os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'base.py')).read())
import cv2
src,ver,out=[os.path.abspath(p) for p in sys.argv[1:4]];cat=sys.argv[-1]=='catapult';O=load(src);state(O,**(CATAPULT if cat else PARKED))
full=[o for o in O if o.type=='MESH' and not o.name.endswith('_Ref') and not o.name.startswith(('F18F_Light_','F18F_Plume_'))]
for o in O:o.hide_render=o not in full
with bpy.data.libraries.load(ver) as(a,b):b.objects=[n for n in a.objects if n.startswith(('F18F_Medium','F18F_Light'))]
new=[o for o in b.objects if o];s=bpy.context.scene
for o in new:s.collection.objects.link(o)
groups=[('Full',full),('Medium',[o for o in new if 'Medium' in o.name]),('Light',[o for o in new if 'Light' in o.name])]
groups=[g for g in groups if g[1]]
s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.use_denoising=True;s.cycles.max_bounces=3;s.view_settings.view_transform='Standard'
w=bpy.data.worlds.new('w');w.use_nodes=True;s.world=w;w.node_tree.nodes['Background'].inputs[0].default_value=(.55,.66,.8,1)
l=bpy.data.lights.new('sun','SUN');l.energy=3.5;u=bpy.data.objects.new('sun',l);s.collection.objects.link(u);u.rotation_euler=(-Vector((.4,-.6,.8))).to_track_quat('-Z','Y').to_euler()
m=bpy.data.meshes.new('deck');m.from_pydata([(-40,-40,0),(40,-40,0),(40,40,0),(-40,40,0)],[],[(0,1,2,3)]);q=bpy.data.objects.new('deck',m);s.collection.objects.link(q);t=bpy.data.materials.new('deck');t.use_nodes=True;t.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.16,.17,.18,1);m.materials.append(t)
d=bpy.data.cameras.new('c');c=bpy.data.objects.new('c',d);s.collection.objects.link(c);s.camera=c;s.render.resolution_x,s.render.resolution_y,s.render.resolution_percentage=900,520,100
views=[((17,-15,5.5),(1.5,0,1.9),42),((-15,-13,7),(0,0,2.2),42),((9.5,-6.5,1.3),(3.,0,1.1),45)]
if cat:views=[((21,-17,7),(1.5,0,1.6),40),((-16,-15,7),(0,0,2),36),views[2]]
rows=[]
for f,a,lens in views:
 c.location=f;c.rotation_euler=(Vector(a)-Vector(f)).to_track_quat('-Z','Y').to_euler();d.lens=lens;row=[]
 for n,g in groups:
  for o in full+new:o.hide_render=o not in g
  s.render.image_settings.file_format='JPEG';s.render.filepath='/tmp/chk.jpg';bpy.ops.render.render(write_still=True);i=cv2.imread('/tmp/chk.jpg');cv2.putText(i,n,(18,42),0,1.1,(255,255,255),3,cv2.LINE_AA);row.append(i)
 rows.append(np.hstack(row))
cv2.imwrite(out,np.vstack(rows),[1,88])
