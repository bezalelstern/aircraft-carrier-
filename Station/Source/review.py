"""Pictures of the station with the real crew model in the seat. usage: blender-python review.py STATION.blend OUT_DIR [names]
Cycles on the processor. Needs NumPy, SciPy and Pillow for the crew mesh."""
import bpy,sys,math,os,numpy as np
from pathlib import Path
from mathutils import Vector,Matrix
HERE=Path(__file__).resolve().parent;sys.path.insert(0,str(HERE.parents[1]/'Crew/Source'))
import opening_preview as crew
BLEND,OUT,*NAMES=sys.argv[1:];OUT=Path(OUT);OUT.mkdir(parents=True,exist_ok=True);bpy.ops.wm.open_mainfile(filepath=BLEND);sc=bpy.context.scene;D=bpy.data.objects
FLOOR,OP=D['Operator'].location.z,D['Operator'].location.x
def operator(t=.3):
 """the clip sitConsole at second t as a mesh in the seat"""
 d,p,_=crew.Library().pose('sitConsole',t);tex=bpy.data.images.new('jersey',1024,1024);px=np.ones((1024,1024,4),np.float32);px[...,:3]=crew.paint('yellow')[::-1]/255;tex.pixels.foreach_set(px.ravel());tex.pack();objs=[]
 for k,(v,n,f,c)in enumerate(crew.person(d,p)):
  me=bpy.data.meshes.new(f'person{k}');me.from_pydata([(a[2]+OP,a[0],a[1]+FLOOR)for a in v.tolist()],[],f.tolist());o=bpy.data.objects.new(me.name,me);sc.collection.objects.link(o);me.shade_smooth();m=bpy.data.materials.new(me.name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Roughness'].default_value=.85;me.materials.append(m);objs.append(o)
  if isinstance(c,str):
   uv=me.uv_layers.new(name='uv');li=np.empty(len(me.loops),int);me.loops.foreach_get('vertex_index',li);q=crew.MESH.uv[li].copy();q[:,1]=1-q[:,1];uv.data.foreach_set('uv',q.ravel());i=m.node_tree.nodes.new('ShaderNodeTexImage');i.image=tex;m.node_tree.links.new(i.outputs[0],b.inputs['Base Color'])
  else:b.inputs['Base Color'].default_value=(*c,1)
 return objs
def deck():
 """the flight deck with the opening of the station"""
 import bmesh
 g=bmesh.new();h=[D['Hole'].matrix_world@v.co for v in D['Hole'].data.vertices];E=[];R=90
 for L in(h,[Vector((R*x,R*y,0))for x,y in((-1,-1),(1,-1),(1,1),(-1,1))]):v=[g.verts.new(p)for p in L];E+=[g.edges.new((v[i],v[(i+1)%len(v)]))for i in range(len(v))]
 bmesh.ops.triangle_fill(g,use_beauty=True,edges=E);me=bpy.data.meshes.new('Deck');g.to_mesh(me);o=bpy.data.objects.new('Deck',me);sc.collection.objects.link(o)
 m=bpy.data.materials.new('Deck');m.use_nodes=True;t=m.node_tree;b=t.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(.085,.088,.092,1);b.inputs['Roughness'].default_value=.75
 n=t.nodes.new('ShaderNodeTexNoise');n.inputs['Scale'].default_value=140;c=t.nodes.new('ShaderNodeTexCoord');t.links.new(c.outputs['Object'],n.inputs['Vector']);u=t.nodes.new('ShaderNodeBump');u.inputs['Strength'].default_value=.5;u.inputs['Distance'].default_value=.004;t.links.new(n.outputs[0],u.inputs['Height']);t.links.new(u.outputs[0],b.inputs['Normal']);me.materials.append(m);return o
def light(elev,az,strength,color,sky,soft=.01):
 """sun from a height and a heading (0 = from ahead, 90 = from port) and a plain sky with a bright horizon"""
 s=bpy.data.lights.new('Sun','SUN');s.energy=strength;s.color=color;s.angle=soft;o=bpy.data.objects.new('Sun',s);sc.collection.objects.link(o);e,a=math.radians(elev),math.radians(az);o.rotation_euler=Vector((math.cos(e)*math.cos(a),math.cos(e)*math.sin(a),math.sin(e))).to_track_quat('Z','Y').to_euler()
 w=bpy.data.worlds.new('Sky');sc.world=w;w.use_nodes=True;t=w.node_tree;bg=t.nodes['Background'];c=t.nodes.new('ShaderNodeTexCoord');x=t.nodes.new('ShaderNodeSeparateXYZ');r=t.nodes.new('ShaderNodeValToRGB');t.links.new(c.outputs['Generated'],x.inputs[0]);t.links.new(x.outputs[2],r.inputs[0]);t.links.new(r.outputs[0],bg.inputs[0]);bg.inputs[1].default_value=sky
 r.color_ramp.elements[0].color=(.95,.72,.48,1);r.color_ramp.elements[1].color=(.16,.26,.42,1);r.color_ramp.elements[1].position=.45
def camera(at,look,lens,focus=None,stop=8):
 c=bpy.data.cameras.new('View');c.lens=lens;c.sensor_width=36;c.clip_start=.01;o=bpy.data.objects.new('View',c);sc.collection.objects.link(o);o.location=at;o.rotation_euler=look if not isinstance(look,Vector)else(look-Vector(at)).to_track_quat('-Z','Y').to_euler();sc.camera=o
 if focus:c.dof.use_dof=True;c.dof.focus_distance=focus;c.dof.aperture_fstop=stop
 return o
def render(name,size,samples=96,exposure=0):
 sc.render.engine='CYCLES';sc.cycles.device='CPU';sc.cycles.samples=round(samples*min(1,Q*Q*1.2)*float(os.environ.get('QUALITY','1')));sc.cycles.use_denoising=True;sc.cycles.transparent_max_bounces=16;sc.render.resolution_x,sc.render.resolution_y=size;sc.view_settings.view_transform='AgX';sc.view_settings.exposure=exposure;sc.render.image_settings.file_format='PNG';sc.render.filepath=str(OUT/name);bpy.ops.render.render(write_still=True)
Q=float(os.environ.get('SCALE','1'));FILM=(round(1920*Q),round(804*Q))
def outside():
 m=D['Camera_Outside'];light(14,62,5,(1,.80,.58),1.0);camera(m.location,m.rotation_euler,m['lens_mm'],(m.location-Vector((-.75,-.85,.25))).length,5.6);render('outside.png',FILM,128,.6)
def inside():
 m=D['Camera_Inside'];light(16,60,4,(1,.82,.62),.9);camera(m.location,m.rotation_euler,m['lens_mm']);render('inside.png',FILM,192,1.1)
def seat():
 """from the side with the near wall, shelf and glass cut away"""
 light(40,120,2,(1,.95,.9),1.2);c=camera(Vector((.0,-7,-.2)),Vector((.0,0,-.22)),85);c.data.clip_start=6.45;a=bpy.data.lights.new('Fill','AREA');a.energy=260;a.size=2.5;o=bpy.data.objects.new('Fill',a);sc.collection.objects.link(o);o.location=(0,-3.2,.1);o.rotation_euler=Vector((0,-1,0)).to_track_quat('Z','Y').to_euler();D['Station_Hatch'].hide_render=True;render('seat.png',(1600,1000),96,.6)
def photo():
 """from the place of the photo DVIDS 6456887 (USS Gerald R. Ford, 12 December 2020), solved from 21 points"""
 yaw,pitch,roll,f=.6411,.0382,-.0025,math.exp(6.4827);d=Vector((math.cos(yaw)*math.cos(pitch),math.sin(yaw)*math.cos(pitch),math.sin(pitch)));light(38,-75,4,(1,.96,.9),1.0);c=camera((-3.0484,-3.405,.8298),(0,0,0),f/20);c.rotation_euler=(d.to_track_quat('-Z','Y').to_matrix()@Matrix.Rotation(-roll,3,'Z')).to_euler();render('photo.png',(1440,960),96,.3)
def above():light(35,70,3.5,(1,.9,.78),.8);camera(Vector((-3.9,-3.4,3.1)),Vector((0,0,.15)),50);render('above.png',(1600,1000),96)
def black():
 """a black shape against a bright sky"""
 for n in('Station_Shell','Station_Hatch','Station_Room','Station_Console'):
  for m in D[n].data.materials:m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(0,0,0,1);m.node_tree.nodes['Principled BSDF'].inputs['Specular IOR Level'].default_value=0
 light(4,0,0,(1,1,1),2);m=D['Camera_Outside'];camera(m.location,m.rotation_euler,m['lens_mm']);render('black.png',FILM,48)
if __name__=='__main__':
 D['Hole'].hide_render=True
 if 'Station_Light'in D:D['Station_Light'].hide_render=True
 operator();deck()
 for n in NAMES or['outside','inside']:globals()[n]()
