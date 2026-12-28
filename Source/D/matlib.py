"""Material library for CVN-78. Colors are linear RGB. Set P = painted steel (4 m tile), N = rolled non-skid (2 m tile).
chip: FED-STD-595 value. worn: chip adjusted to the tone measured in the project photographs. est: estimate."""
import bpy,re,math,numpy as np
from pathlib import Path
TEX=Path(__file__).resolve().parent/'../Textures';TILE=dict(P=4.,N=2.,H=14.64);MEAN=.8;RMEAN=.75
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
'Bay Gray':('P',mul(hx('848A8C'),.52),.55,0,'photo 7694418: walls inside the stern bay, tone relative to the sunless stern wall'),
'Bay Deck':('N',(.115,.097,.080),.9,0,'photos 7694418 and 7694413: brown working deck'),
'Tarp Blue':('P',(.012,.028,.062),.9,0,'photo 7694413, covered gear'),
'Buoy Orange':('P',(.70,.13,.04),.5,0,'photo 7694418, lifebuoy'),
'Bottom Red':('P',(.185,.040,.034),.7,0,'est, antifouling red'),
'Boot-Top Black':('P',(.020,.020,.021),.55,0,'est, 27040 family'),
'Bare Steel':('P',(.42,.41,.40),.5,1,'est, worn steel'),
'Radome Gray':('P',(.335,.355,.365),.36,0,'photos 7694413 and 17: domes, radar faces and rafts, lighter than the island paint'),
'Array Gray':('P',(.240,.266,.287),.42,0,'photo 7694413, radar panels about as light as the island paint and bluer'),
'White Gear':('P',(.62,.63,.62),.4,0,'est, sheave covers, whips and signs'),
'Buff Deck':('N',(.186,.163,.138),.88,0,'photo 7694418: port quarter deck, tone relative to the flight deck'),
'Deflector Cream':('P',mul(hx('CBBFA4'),.82),.62,0,'Navy video 876281, 8 March 2023: frame, arms and pit of the raised deflector'),
'Deflector Pit':('P',mul(hx('A59471'),.72),.7,0,'NATO video 865184: stained floor and walls under the deflector'),
'Deflector Red':('P',mul(hx('B24A33'),.9),.65,0,'Navy video 876281, edge stripes'),
'Wire Rope':('P',(.105,.098,.088),.5,.6,'Navy video 725279: dark greased steel rope'),
'Runout Plate':('P',(.085,.066,.052),.72,.25,'photo 7694421: brown steel plates in the pull-out path, tone relative to the flight deck'),
'Wire Spring':('P',(.42,.41,.38),.5,.4,'photo 7694421: bright leaf springs under the wires'),
'Wire Rust':('P',(.33,.125,.03),.9,0,'photo 7694421: orange stain under the wires'),
'Net Strap':('P',(.17,.135,.09),.92,0,'Navy photos 8617531 and 8617533: tan nylon webbing'),
'Lens Green':(None,(.03,.42,.20),.25,0,'est, green datum lamps'),
'Lens Red':(None,(.50,.025,.02),.25,0,'photo 7694413, red lamps beside the lens'),
'Lens Amber':(None,(.95,.45,.05),.25,0,'est, amber ball'),
'Weapon Paint':('W',(.8,.8,.8),.75,1,'F02: palette map weapon_tex.py. Colors est, checked against photos 7694418, 7694413 and 17'),
'Glass':(None,(.012,.018,.022),.06,0,'est, dark interior behind glass'),
'Lamp Glass':(None,(.20,.215,.225),.10,0,'photos 7694418 and 0: unlit lamps read mid gray, not white'),
'Rubber':(None,(.018,.018,.018),.85,0,'est, fenders and nets'),
'Bottle Blue':('P',(.022,.185,.275),.5,0,'photo 7694421, gas bottles in the gallery racks'),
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
 if re.search(r'\bdome\b|radome|yard sphere|raft.*(shells|caps)',low) and l>.4 and not re.search('mount|bracket|ring|base|foot|platform|rail|neck|knee|pedestal|web|collar|sheave|seam',low):return 'Radome Gray'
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
  f={'P':'Paint','N':'NonSkid','H':'HullPlate','W':'Weapon'}[st];new,ln=t.nodes.new,t.links.new
  def tx(k,d,y):n=new('ShaderNodeTexImage');n.image=image(f'{f}_{k}.jpg',d);n.location=(-800,y);return n
  a=new('ShaderNodeTexImage') if st=='H' else tx('BaseColor',0,300);a.location=(-800,300);mx=new('ShaderNodeMix');mx.data_type='RGBA';mx.blend_type='MULTIPLY';mx.inputs['Factor'].default_value=1;mx.inputs['B'].default_value;mx.location=(-400,300)
  mx.inputs[7].default_value=(*[x/MEAN for x in c],1);ln(a.outputs['Color'],mx.inputs[6]);ln(mx.outputs[2],b.inputs['Base Color'])
  o=tx('ORM',1,0);s=new('ShaderNodeSeparateColor');s.location=(-500,0);q=new('ShaderNodeMath');q.operation='MULTIPLY';q.inputs[1].default_value=r/RMEAN;q.use_clamp=True;q.location=(-300,0);ln(o.outputs['Color'],s.inputs[0]);ln(s.outputs[1],q.inputs[0]);ln(q.outputs[0],b.inputs['Roughness'])
  if st=='W':ln(s.outputs[2],b.inputs['Metallic']);return m
  g=tx('Normal',1,-300);nm=new('ShaderNodeNormalMap');nm.location=(-400,-300);ln(g.outputs['Color'],nm.inputs['Color']);ln(nm.outputs['Normal'],b.inputs['Normal'])
 return m
def box_uv(w,poly_n,poly_of_loop,lv,tile=1.,flat=.75):
 """world-aligned box projection in metres / tile. u follows ship length, or athwartships on end faces."""
 a=np.abs(poly_n);ax=np.where(a[:,2]>=np.maximum(a[:,0],a[:,1])*flat,2,np.where(a[:,1]>=a[:,0],1,0))[poly_of_loop];p=w[lv];s=np.where(poly_n[np.arange(len(poly_n)),np.where(a[:,2]>=np.maximum(a[:,0],a[:,1])*flat,2,np.where(a[:,1]>=a[:,0],1,0))]<0,-1,1)[poly_of_loop]
 u=np.where(ax==2,p[:,0],np.where(ax==1,-s*p[:,0],s*p[:,1]));v=np.where(ax==2,s*p[:,1],p[:,2]);return np.column_stack((u,v))/tile
# ---- D14: worn materials. Base color comes from a wear map on the second UV set. Normal and ORM stay on the tile.
WEAR={}
def _w(new,base,mp,color=None,src=None,rough=None):
 st,c,r,me,s=M[base];M[new]=(st,color or c,rough or r,me,src or s);WEAR[new]='Wear_'+mp+'.jpg'
for _n in('Non-Skid','Deck Gray','Marking White','Marking Gray','Marking Yellow','Marking Red','Buff Deck'):_w(_n+' Worn',_n,'Deck')
_w('Blast Deflector Worn','Blast Deflector','Deck',(.155,.116,.085),'photo 7694421, clean edge of the panels, 1.19/0.85/0.59 of the deck tone')
_w('Catapult Track Worn','Marking White','Deck',(.222,.212,.206),'photo 7694421, 1.71/1.56/1.44 of the deck tone',.6)
_st,_c,_r,_m,_s=M['Marking White Worn'];M['Marking White Worn']=(_st,(.50,.495,.48),_r,_m,'worn 37875, dulled toward the 2.5 to 1 line-to-deck ratio in photo 7694421')
_w('Haze Gray Hull','Haze Gray','Hull');_w('Boot-Top Hull','Boot-Top Black','Hull',(.080,.080,.084),'est, 27040 family. Four times the paint color, because the wear map holds a quarter there');_w('Haze Gray Island','Haze Gray','Island')
for _n in('Haze Gray Hull','Boot-Top Hull','Haze Gray Island'):M[_n]=('H',)+M[_n][1:]     # F01 hull, F03 island: plating tile with welds and frame relief
_w('Radome Gray Worn','Radome Gray','Island');_w('Array Gray Worn','Array Gray','Island')
_w('Island Number','Marking White','Island',(.56,.55,.53),'photos 7694413 and 7694418: chalky number, about 3 times the wall tone in the same shade');M['Island Number']=('P',)+M['Island Number'][1:]
_w('Island Warning','Marking Yellow','Island',(.40,.27,.13),'photos 7694413 and 7694418: warning text faded to tan');M['Island Warning']=('P',)+M['Island Warning'][1:]
M['Anchor Gold']=('P',(.36,.235,.055),.5,0,'est, gold anchors in photos from 2017, 2023 and 2026')
M['Rusted Steel']=('P',(.205,.088,.040),.85,0,'photo 7694412, lift guides')
M['Hangar White']=('P',(.52,.52,.49),.55,0,'est, F04: light paint of walls, beams and overhead in public hangar photos')
M['Hangar Deck']=('N',(.105,.108,.112),.75,0,'est, F04: dark working deck of the hangar')
M['Hangar Light']=(None,(.82,.82,.78),.4,0,'est, F04: overhead lamps, lit by the viewer')
# F05, matched by eye to the hangar photos in Docs/Hangar-References.md
M['Hangar White']=('P',(.60,.59,.54),.55,0,'photos 9405395 and 7780516: white overhead, by eye')
M['Hangar Deck']=('N',(.074,.068,.064),.72,0,'photos 9405395 and 7780912: coarse black-brown deck, by eye')
M['Hangar Cream']=('P',(.56,.50,.375),.5,0,'photos 8660354 and 9756831: cream walls, by eye')
M['Sign Green']=(None,(.018,.105,.058),.5,0,'photo 8660354: green signs with white text, by eye')
M['Crate Brown']=('P',(.27,.18,.095),.8,0,'photo 8660354: crates along the wall, by eye')
_build=build
def build(name):
 m=bpy.data.materials.get(name)
 if m or name not in WEAR:return m or _build(name)
 m=_build(name);t=m.node_tree;a=next(n for n in t.nodes if n.type=='TEX_IMAGE' and (n.image is None or 'BaseColor' in n.image.name));a.image=image(WEAR[name],0);u=t.nodes.new('ShaderNodeUVMap');u.uv_map='Wear';u.location=(-1000,300);t.links.new(u.outputs[0],a.inputs[0]);return m
def wear_uv(kind,w,n):
 """corner positions and corner face normals -> UV in the wear map (v up)"""
 x,y,z=w.T
 if kind=='Deck':return np.column_stack((x/340,1-(42-y)/85))
 a=np.abs(n);flat=a[:,2]>np.maximum(a[:,0],a[:,1])*1.2;side=a[:,1]>=a[:,0]*.8
 if kind=='Hull':
  px=x/340*4096;py=np.clip((20-z)/20*256,1,255)+np.where(n[:,1]>0,256,0);st=~side&~flat&(n[:,0]<0)&(x<15);px=np.where(st,np.clip((y+42)/88*2048,1,2046),px);py=np.where(st,512+np.clip((24-z)/24*512,1,510),py)
  px=np.where(flat,2050+x/340*2040,px);py=np.where(flat,514+np.clip((y+42)/85,0,1)*506,py);return np.column_stack((np.clip(px,1,4095)/4096,1-py/1024))
 # Island, F03: 4096 x 4096, see wear_island.py. Beyond the panel the map is mirrored, not stretched
 fold=lambda v,l:np.clip(l-np.abs(np.abs(v)-l),0,l)
 x0=np.where(side,58,-46);t=fold(np.where(side,x,y)-x0,38);n4=np.where(side,np.where(n[:,1]>0,1,0),np.where(n[:,0]<0,3,2));up=z>48
 px=np.where(up,n4*950+np.clip(t/.04,1,949),(n4%2)*1900+np.clip(t/.02,1,1899));py=np.where(up,2800+np.clip((76-z)/.04,1,699),(n4//2)*1400+np.clip((48-z)/.02,1,1399))
 px=np.where(flat,np.where(n[:,2]>0,0,800)+np.clip((x-50)/.0753,1,798),px);py=np.where(flat,3500+np.clip((y+50)/.0753,1,594),py);return np.column_stack((px/4096,1-py/4096))
def dome_uv(w,n):
 """radome: azimuth by height. w corner positions, n corner face normals. Faces across the seam stay whole, the map repeats 20 degrees at each side"""
 a,b=w.min(0),w.max(0);c=(a+b)/2;d=w-c;f=np.degrees(np.arctan2(n[:,1],n[:,0]));u=np.degrees(np.arctan2(d[:,1],d[:,0]));top=np.hypot(d[:,0],d[:,1])<.02*(b-a)[0];u=np.where(top,f,f+(u-f+180)%360-180)
 return np.column_stack(((1600+np.clip((u+200)/400,0,1)*2494+1)/4096,1-(3501+np.clip((b[2]-w[:,2])/max(b[2]-a[2],.1),0,1)*592)/4096))
