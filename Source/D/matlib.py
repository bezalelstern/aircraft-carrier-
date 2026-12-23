"""Material library for CVN-78. Colors are linear RGB. Set P = painted steel (4 m tile), N = rolled non-skid (2 m tile).
chip: FED-STD-595 value. worn: chip adjusted to the tone measured in the project photographs. est: estimate."""
import bpy,re,math,numpy as np
from pathlib import Path
TEX=Path(__file__).resolve().parent/'../Textures';TILE=dict(P=4.,N=2.);MEAN=.8;RMEAN=.75
def hx(h):
 c=np.array([int(h[i:i+2],16) for i in(0,2,4)])/255;return tuple(float(x) for x in np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4))
def mul(c,k):return tuple(x*k for x in c)
# name: (set, linear color, roughness, metallic, source)
M={
'Haze Gray':('P',hx('848A8C'),.48,0,'chip 26270, hull and island paint'),
'Gear Gray':('P',hx('5C6165'),.6,0,'est, equipment darker than the hull paint'),
'Non-Skid':('N',(.130,.136,.143),.92,0,'worn 36076: 1.6 times lighter and less blue, from the photo tone'),
'Deck Gray':('N',(.102,.107,.113),.9,0,'worn 36076, galleries and walkways'),
'Blast Deflector':('N',(.112,.092,.088),.8,0,'photo 7694421, 0.73 of the deck tone'),
'Marking White':('N',(.60,.595,.575),.85,0,'worn 37875'),
'Marking Gray':('N',(.36,.365,.365),.88,0,'est, faded white lines'),
'Marking Yellow':('N',mul(hx('F2A900'),.8),.85,0,'worn 33538'),
'Marking Red':('N',mul(hx('9A2A33'),.95),.85,0,'worn 31136'),
'Bottom Red':('P',(.185,.040,.034),.7,0,'est, antifouling red'),
'Boot-Top Black':('P',(.020,.020,.021),.55,0,'est, 27040 family'),
'Bare Steel':('P',(.42,.41,.40),.5,1,'est, worn steel'),
'Radome Gray':('P',(.335,.355,.365),.36,0,'photos 7694413 and 17: domes, radar faces and rafts, lighter than the island paint'),
'White Gear':('P',(.62,.63,.62),.4,0,'est, sheave covers, whips and signs'),
'Buff Deck':('N',(.186,.163,.138),.88,0,'photo 7694418: port quarter deck, tone relative to the flight deck'),
'Glass':(None,(.012,.018,.022),.06,0,'est, dark interior behind glass'),
'Lamp Glass':(None,(.75,.78,.80),.12,0,'est'),
'Rubber':(None,(.018,.018,.018),.85,0,'est, fenders and nets'),
'Dark Interior':(None,(.014,.016,.018),.9,0,'est, recesses'),
}
L=lambda c:c[0]*.2126+c[1]*.7152+c[2]*.0722
def pick(c,n,z,col):
 """c: collection number, n: object name, col: D08 viewport color -> material name"""
 k=tuple(round(x,2) for x in col[:3]);l=L(col);low=n.lower()
 if c=='17':return 'Dark Interior' if n.startswith('Sockets') else 'Bare Steel'
 if n.startswith('Hull • red'):return 'Bottom Red'
 if n in('Hull • keel and bulb','Hull • boot-top upper'):return 'Boot-Top Black'
 if 'fender' in low or c=='16' and not re.match(r'(Rim|Rail)',n):return 'Rubber'
 if 'six plates' in n:return 'Blast Deflector'
 if c=='13' and 'pendant' in n:return 'Bare Steel'
 if k in((.03,.07,.10),(.05,.08,.11)):return 'Glass'
 if k==(.8,.84,.86) and re.search('lens|glass',low):return 'Lamp Glass'
 if k in((.98,.52,.05),(.84,.50,.13)):return 'Marking Yellow'
 if k in((.61,.08,.03),(.56,.12,.06),(.60,.09,.05)):return 'Marking Red'
 if k==(.91,.90,.83):return 'Marking White'
 if n.startswith('Deck paint | grey'):return 'Marking Gray'
 if n.startswith('Deck paint | black'):return 'Dark Interior'
 if 'relief' in n and l>.5:return 'Marking White'
 if re.search(r'deck return|quarter gallery',low):return 'Buff Deck'
 if re.search(r'\bdome\b|radome|yard sphere|raft.*(shells|caps)|radar face',low) and l>.4 and not re.search('mount|bracket|ring|base|foot|platform|rail|neck|knee|pedestal|web|collar|sheave|seam',low):return 'Radome Gray'
 if re.search(r'canister|sensor|dome\b|sheave|radome',low) and l>.4 and not re.search('mount|bracket|ring|base|foot|platform|rail|neck|knee|pedestal|web|collar',low) or l>.7:return 'White Gear'
 if re.search(r'slot lip|shuttle|• ends|hinges|saddles',n):return 'Bare Steel'
 if c in('03','41') and 'round-down' in low or n.startswith('Deck • asymmetric') or n in('Starboard aft','Starboard forward','Port aft') or 'access lids' in n:return 'Non-Skid'
 if re.search(r'\bsole|apron|landing$|return sill|service step|tread|walkway|recessed gallery|^gallery \|',low) and not re.search('rail|post|knee|seam|chord|tab|bracket|stanchion|brace',low):return 'Deck Gray'
 if l<.09:return 'Dark Interior'
 if l<.16:return 'Dark Interior' if re.search(r'reveal|recess|lining|inset|joint|seam|bed|gap',low) else 'Gear Gray'
 return 'Haze Gray'
ZONE={**{k:'hull' for k in'01 02 05 06 34 44 41 43'.split()},**{k:'deck' for k in'03 04 10 11 12 13 14 17 42 47'.split()},**{k:'edge' for k in'09 15 16 18 19 20 21 22'.split()}}
def image(n,data):
 im=bpy.data.images.get(n) or bpy.data.images.load(str((TEX/n).resolve()));im.name=n
 if data:im.colorspace_settings.name='Non-Color'
 if not im.packed_file:im.pack()
 im.filepath='//../Textures/'+n;return im
def build(name):
 m=bpy.data.materials.get(name)
 if m:return m
 st,c,r,me,src=M[name];m=bpy.data.materials.new(name);m.use_nodes=True;m.use_fake_user=True;m.diffuse_color=(*c,1);m.roughness=r;m.metallic=me;m['Source']=src;m['Tile metres']=TILE.get(st,0)
 t=m.node_tree;b=next(n for n in t.nodes if n.type=='BSDF_PRINCIPLED');b.inputs['Metallic'].default_value=me;b.inputs['Roughness'].default_value=r;b.inputs['Base Color'].default_value=(*c,1)
 if st:
  f={'P':'Paint','N':'NonSkid'}[st];new,ln=t.nodes.new,t.links.new
  def tx(k,d,y):n=new('ShaderNodeTexImage');n.image=image(f'{f}_{k}.jpg',d);n.location=(-800,y);return n
  a=tx('BaseColor',0,300);mx=new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=1;mx.inputs['B'].default_value;mx.location=(-400,300)
  mx.inputs[7].default_value=(*[x/MEAN for x in c],1);ln(a.outputs['Color'],mx.inputs[6]);ln(mx.outputs[2],b.inputs['Base Color'])
  o=tx('ORM',1,0);s=new('ShaderNodeSeparateColor');s.location=(-500,0);q=new('ShaderNodeMath');q.operation='MULTIPLY';q.inputs[1].default_value=r/RMEAN;q.use_clamp=True;q.location=(-300,0);ln(o.outputs['Color'],s.inputs[0]);ln(s.outputs[1],q.inputs[0]);ln(q.outputs[0],b.inputs['Roughness'])
  g=tx('Normal',1,-300);nm=new('ShaderNodeNormalMap');nm.location=(-400,-300);ln(g.outputs['Color'],nm.inputs['Color']);ln(nm.outputs['Normal'],b.inputs['Normal'])
 return m
def box_uv(w,poly_n,poly_of_loop,lv,tile=1.):
 """world-aligned box projection in metres / tile. u follows ship length, or athwartships on end faces."""
 a=np.abs(poly_n);ax=np.where(a[:,2]>=np.maximum(a[:,0],a[:,1])*.75,2,np.where(a[:,1]>=a[:,0],1,0))[poly_of_loop];p=w[lv];s=np.where(poly_n[np.arange(len(poly_n)),np.where(a[:,2]>=np.maximum(a[:,0],a[:,1])*.75,2,np.where(a[:,1]>=a[:,0],1,0))]<0,-1,1)[poly_of_loop]
 u=np.where(ax==2,p[:,0],np.where(ax==1,-s*p[:,0],s*p[:,1]));v=np.where(ax==2,s*p[:,1],p[:,2]);return np.column_stack((u,v))/tile
