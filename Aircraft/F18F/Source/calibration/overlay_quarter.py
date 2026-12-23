import bpy,sys,numpy as np
from mathutils import Matrix
from scipy.spatial.transform import Rotation as Ro
bpy.ops.wm.open_mainfile(filepath='../../Models/F18F-G02.blend'); sc=bpy.context.scene
off=np.array([-.353,0,1.985])
for n in('quarter',):
    x=np.load(n+'.npy'); R=Ro.from_rotvec(x[:3]).as_matrix(); C=-R.T@x[3:6]+off; f=np.exp(x[6]); W,H=1386,866
    c=bpy.data.cameras.new(n); o=bpy.data.objects.new(n,c); sc.collection.objects.link(o); M=np.eye(4); M[:3,:3]=(np.diag([1,-1,-1])@R).T; M[:3,3]=C; o.matrix_world=Matrix(M.tolist())
    c.sensor_width=36; c.lens=f/W*36; c.clip_end=1000; sc.camera=o; sc.render.resolution_x,sc.render.resolution_y=W,H; sc.render.resolution_percentage=100
    sc.render.engine='CYCLES'; sc.cycles.samples=16; sc.cycles.use_denoising=True; sc.render.film_transparent=True; sc.view_settings.view_transform='Standard'
    if 1:
        w=bpy.data.worlds.new('w'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[1].default_value=1.
    sc.render.image_settings.file_format='PNG'; sc.render.image_settings.color_mode='RGBA'; sc.render.filepath=f'{__import__('os').getcwd()}/r_{n}.png'; bpy.ops.render.render(write_still=True)
import cv2
p=cv2.imread('photos/quarter_1277458.jpg'); r=cv2.imread('r_quarter.png',-1); a=(r[:,:,3]>90).astype(np.uint8); cs,_=cv2.findContours(a,cv2.RETR_LIST,cv2.CHAIN_APPROX_NONE); cv2.drawContours(p,[k for k in cs if len(k)>25],-1,(40,40,255),2,cv2.LINE_AA)
pr=lambda X:(lambda Y:(int(693+f*Y[0]/Y[2]),int(433+f*Y[1]/Y[2])))(R@(np.array(X)-off)+x[3:6])
for cx,cy,cz,rad in((0,-1.75,.36,.40),(5.80,-.30,.255,.28)): cv2.polylines(p,[np.array([pr((cx+rad*np.cos(t),cy,cz+rad*np.sin(t))) for t in np.linspace(0,2*np.pi,60)])],True,(60,220,60),2,cv2.LINE_AA)
cv2.imwrite('quarter_check.jpg',p)
