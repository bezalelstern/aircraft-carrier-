"""Web file for parked aircraft: medium, medium on the catapult and light, one paint set. python export_layout.py PARKED.blend CATAPULT.blend OUT.glb"""
import bpy,sys
from pathlib import Path
a,b,out=[str(Path(p).resolve()) for p in sys.argv[1:4]];bpy.ops.wm.open_mainfile(filepath=a,use_scripts=False);s=bpy.context.scene
for o in s.objects:o.name=o.data.name=o.name.split('.')[0].replace('F18F_','')
mat={o.name:o.data.materials[0] for o in s.objects}
if 'Tire' in bpy.data.materials:t=bpy.data.materials['Tire'].node_tree;[t.nodes.remove(n) for n in list(t.nodes) if n.type not in('BSDF_PRINCIPLED','OUTPUT_MATERIAL')]      # the page paints all tires with one set of images
with bpy.data.libraries.load(b) as(x,y):y.objects=[n for n in x.objects if n.startswith('F18F_Medium')]
for o in y.objects:
 s.collection.objects.link(o);n=o.name.split('_')[2].split('.')[0];o.name=o.data.name='Catapult_'+n;o.data.materials.clear();o.data.materials.append(mat['Medium_'+n])
s['license']='F/A-18F airframe by bohmerang, CC BY-NC-SA 4.0, non-commercial use only'
for o in s.objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out,export_format='GLB',use_selection=True,export_yup=True,export_animations=False,export_image_format='WEBP',export_image_quality=88,export_extras=True)
print('OBJECTS',{o.name:len(o.data.polygons) for o in s.objects})
