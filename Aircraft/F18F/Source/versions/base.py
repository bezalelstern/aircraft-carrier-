"""Shared start for the three aircraft versions: loads the current aircraft, corrects the folded width and prepares one palette material for all plain parts."""
import bpy,os,math,json,numpy as np
from mathutils import Vector,Quaternion
HERE=os.path.dirname(os.path.abspath(__file__)) if '__file__' in globals() else '.'
S=.136;YF,ZF,ANG=4.622,2.236,math.radians(100)      # hinge offset that gives the published 9.32 m folded width
def load(src):
 bpy.ops.wm.open_mainfile(filepath=src,use_scripts=False);O=bpy.data.objects
 for n in('F18F','F18_Gear'):
  if O[n].animation_data:O[n].animation_data.action=None
 for s,sg in(('L',1),('R',-1)):
  W=O['F18F_WingOuter_'+s]
  for i,ex in((1,f'{sg}*({YF}-{S}+{S}*cos(f*{ANG:.6f}))'),(2,f'{ZF}+{S}*sin(f*{ANG:.6f})')):
   d=W.driver_add('location',i).driver;d.type='SCRIPTED';v=d.variables.new();v.name='f';v.targets[0].id=O['F18F'];v.targets[0].data_path='["wing_fold"]';d.expression=ex
 return O
def state(O,**k):
 for n in('F18F','F18_Gear'):
  r=O[n]
  for q in list(r.keys()):
   if isinstance(r[q],float) and q not in('parked_wheelbase_m','track_m'):r[q]=float(k.get(q,0))
  r.update_tag()
 bpy.context.view_layer.update()
PARKED=dict(wing_fold=1,main_compress=.8,nose_compress=.8)
CATAPULT=dict(wing_fold=0,flaps=.5,main_compress=.8,nose_compress=.8,launch_bar=1)
