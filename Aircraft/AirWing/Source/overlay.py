import bpy,json,sys,numpy as np;from mathutils import Matrix,Vector;from PIL import Image
from pathlib import Path;RP=str(Path(__file__).resolve().parents[3])+'/';C=json.load(open(RP+'Source/D/cameras.json'));S=json.load(open(sys.argv[1]))
MOD={'E2':('E2D.blend','E-2D'),'H1':('MH60S.blend','MH-60S folded'),'H2':('MH60R.blend','MH-60R spread'),'H3':('MH60R.blend','MH-60R spread'),'H4':('MH60S.blend','MH-60S spread')}
bpy.ops.wm.read_factory_settings(use_empty=True);s=bpy.context.scene;me={}
for f,n in set(MOD.values()):
 with bpy.data.libraries.load(f) as (a,b):b.objects=[n]
 me[n]=b.objects[0].data
for k,(x,y,h) in S.items():
 o=bpy.data.objects.new(k,me[MOD[k[:2]][1]]);o.location=(x,y,20);o.rotation_euler=(0,0,np.radians(h));s.collection.objects.link(o)
g=bpy.data.meshes.new('g');g.from_pydata([(-10,-60,20),(340,-60,20),(340,60,20),(-10,60,20)],[],[(0,1,2,3)]);s.collection.objects.link(bpy.data.objects.new('g',g));m=bpy.data.materials.new('d');m.use_nodes=True;m.node_tree.nodes['Principled BSDF'].inputs[0].default_value=(.08,.08,.085,1);g.materials.append(m)
w=bpy.data.worlds.new('w');s.world=w;w.use_nodes=True;w.node_tree.nodes['Background'].inputs[0].default_value=(.4,.5,.7,1);w.node_tree.nodes['Background'].inputs[1].default_value=.6
l=bpy.data.lights.new('s','SUN');l.energy=3.5;l.angle=.01;lo=bpy.data.objects.new('s',l);d=Vector((8.5,-1.5,-11.5));lo.rotation_euler=d.to_track_quat('-Z','Y').to_euler();s.collection.objects.link(lo)
s.render.engine='CYCLES';s.cycles.samples=10;s.cycles.max_bounces=2;s.view_settings.view_transform='Standard';s.render.image_settings.file_format='JPEG'
def shot(key,photo,cx,cy,hw,hh,W):
 c=C[key];R=np.array(c['R']);k=bpy.data.cameras.new('c');o=bpy.data.objects.new('c',k);s.collection.objects.link(o);s.camera=o;k.sensor_fit='HORIZONTAL';k.sensor_width=36;k.lens=c['f']/(2*hw)*36;k.shift_x=(cx-c['w']/2)/(2*hw);k.shift_y=-(cy-c['h']/2)/(2*hw);k.clip_end=5000
 M=Matrix(np.c_[R[0],-R[1],-R[2]].tolist()).to_4x4();M.translation=Vector(c['C']);o.matrix_world=M;s.render.resolution_x=W;s.render.resolution_y=int(W*hh/hw);s.render.filepath='/tmp/ovl.jpg';bpy.ops.render.render(write_still=True)
 p=Image.open(photo).convert('RGB').crop((cx-hw,cy-hh,cx+hw,cy+hh)).resize((W,int(W*hh/hw)),Image.LANCZOS);r=Image.open('/tmp/ovl.jpg').convert('RGB');q=Image.new('RGB',(W*2,p.height));q.paste(p,(0,0));q.paste(r,(W,0));return q
def pr(k,P):c=C[k];q=(np.array(P,float)-c['C'])@np.array(c['R']).T;return int(c['w']/2+c['f']*q[0]/q[2]),int(c['h']/2+c['f']*q[1]/q[2])
D=RP+'References/high7694421.jpg';I=[]
for a in [z for z in S if z!='E2-C']:u,v=pr('H_deck',(*S[a][:2],22));I.append(shot('H_deck',D,u,v,56,50,480))
u,v=pr('I_18',(58,-22,22));I2=shot('I_18',RP+'References/high7694418.jpg',u,v,110,75,960)
o=Image.new('RGB',(1920,I[0].height*3+I2.height))
for i,q in enumerate(I):o.paste(q,(i%2*960,i//2*q.height))
o.paste(I2,(0,I[0].height*3));o.save(sys.argv[2],quality=90)
