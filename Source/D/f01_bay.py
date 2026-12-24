# Stern bay, from photos 7694418 and 7694413. Main points were triangulated from both photos, they agree within 0.2 to 0.4 m.
# exec inside f01.py. Depth of small fittings, the back wall and everything the photos hide are plausible, not measured.
BG,BD='Bay Gray','Bay Deck';rx=re.compile(r'Stern \| (gallery stanchion|foot shoe|back lining|lining rib|rear stringer|deck header|port header|mezzanine brow|mezzanine knee|upper upright)|Aft service bay|Bay cross tie|Bay post|Inner stanchion|Raised deck|Recess • mezzanine|Mezzanine (edge|return)')
dead=[o for o in visible() if rx.match(base(o)) or base(o)=='Stern | radiused inner frame' and verts(o)[:,0].mean()>6]
for o in dead:retire(o,arch)
for o in visible():
 if base(o) in('Stern | shadow reveal','Stern | overhead joist'):paint(o,BG)
for o in visible():
 if base(o)=='Stern platform | deck':paint(o,BD)
for o in visible():                                                        # working bays and fuel stations in the sides: dark inside in every photo
 if re.search(r'(station|bay|inset)( \| [\w ]+)? • lining$',base(o),re.I):paint(o,BG)
 elif re.search(r'(station|bay|inset)( \| [\w ]+)? • gear',o.name,re.I) and o.data.materials[0].name==HG:paint(o,GG)
print('bay parts replaced',len(dead));Y=Part('Stern bay')
def bx(n,m,x0,x1,y0,y1,z0,z1):Y(n,m).box(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2),(x1-x0,y1-y0,z1-z0))
bx('deck',BD,3.95,11.75,-11.95,12.75,7.30,7.475)
bx('walls',BG,11.35,11.72,.85,12.6,7.44,15.8);bx('walls',BG,9.95,11.72,-11.9,-4.0,7.44,15.8)                      # back wall, and the wall behind the mezzanine
Y('walls',BG).prism([(8.5,-4.1),(11.6,-4.1),(11.6,.95),(10.6,.95),(8.5,-1.0)],7.44,15.8)                          # the enclosed trunk in the middle
for y in np.arange(1.7,12.4,.82):bx('stiffeners',BG,11.2,11.36,y-.05,y+.05,7.44,15.7)
for y in np.arange(-11.4,-4.3,1.05):bx('stiffeners',BG,9.83,9.96,y-.04,y+.04,10.35,15.7)
for y in(-1.06,-2.17,-3.14,-4.04):bx('stiffeners',BG,8.32,8.51,y-.05,y+.05,7.44,15.6)
for z in(9.95,12.7):bx('stiffeners',BG,8.40,8.51,-4.05,-1.05,z-.04,z+.04);bx('stiffeners',BG,11.24,11.36,.95,12.5,z-.04,z+.04)
for z in(14.9,15.25):bx('overhead pipes',GG,8.0,8.12,-11.5,11.8,z-.06,z+.06)
for x in(6.2,7.1,9.0):Y('overhead pipes',GG).tube((x,-11.7,15.45),(x,12.3,15.45),.07,8)
def door(x,y,w,z0,z1,m=HG):bx('doors',m,x-.07,x+.01,y-w/2,y+w/2,z0,z1);bx('door frames',GG,x-.03,x+.01,y-w/2-.07,y+w/2+.07,z0-.07,z1+.07);bx('door handles',GG,x-.12,x-.06,y+w*.32-.03,y+w*.32+.03,(z0+z1)/2-.12,(z0+z1)/2+.12)
door(8.5,-1.62,.86,7.75,9.75,'White Gear');door(8.5,-2.66,.74,7.65,9.75);door(9.95,-5.2,.8,10.45,12.4);door(11.35,3.0,.85,7.65,9.65);door(11.35,8.6,.85,7.65,9.65)
q_=lambda p,d:p
L=[(math.cos(a),math.sin(a)) for a in np.arange(20)*math.pi/10];n_=np.array([-.68,.73,0]);n_/=np.linalg.norm(n_);t_=np.array([n_[1],-n_[0],0]);c_=np.array([8.92,-.61,9.05])+n_*.12                         # lifebuoy on the angled wall
v=[];K=8
for a,b in L:
 for k in range(K):h=k*2*math.pi/K;v.append(c_+(t_*a+np.array([0,0,1])*b)*(.30+.075*math.cos(h))+n_*.075*math.sin(h))
Y('lifebuoy','Buoy Orange').add(v,[(i*K+j,((i+1)%20)*K+j,((i+1)%20)*K+(j+1)%K,i*K+(j+1)%K) for i in range(20) for j in range(K)],True)
bx('cabinets',GG,9.35,10.0,.35,1.45,9.2,10.2);bx('cabinet glass','Glass',9.31,9.36,.45,1.35,9.35,10.05);bx('cabinets',GG,9.45,9.9,.8,1.0,7.44,9.2);bx('cabinets','White Gear',9.0,9.35,-.15,.35,8.15,8.95)
for y,w,h in((2.0,.6,1.7),(4.3,.9,1.95),(5.4,.7,1.3),(6.6,.8,1.9),(10.2,1.1,1.5)):bx('cabinets',HG if h>1.6 else GG,10.75,11.3,y-w/2,y+w/2,7.44,7.44+h)
bx('cabinets','White Gear',11.25,11.36,3.9,4.5,10.6,11.2)
bx('sign','White Gear',9.88,9.96,-7.0,-6.5,12.22,12.55)
for y in(-6.75,-7.05):Y('extinguishers','Deflector Red').lathe((9.75,y,10.5),(9.75,y,11.4),[(0,.02),(.02,.11),(.62,.11),(.74,.04),(.86,.03)],10)
for y in(-3.0,-3.62):Y('drums',HG).lathe((8.02,y,7.44),(8.02,y,8.4),[(0,.27),(.28,.27),(.30,.285),(.33,.27),(.58,.27),(.60,.285),(.63,.27),(.88,.27)],14)
# mezzanine: a walk beside the trunk, then a wide platform at the starboard edge of the opening
mz=[(9.96,-4.1),(9.96,-11.9),(3.45,-11.9),(3.45,-8.3),(4.05,-6.95),(8.45,-6.35),(8.45,-4.1)];Y('mezzanine',HG).prism(mz,10.05,10.30);Y('mezzanine deck',BD).prism([(9.9,-4.2),(9.9,-11.8),(3.6,-11.8),(3.6,-8.35),(4.15,-7.1),(8.6,-6.5),(8.6,-4.2)],10.28,10.32)
ed=[(8.45,-4.15),(8.45,-6.35),(4.05,-6.95),(3.45,-8.3),(3.45,-11.85)]
for a,b in zip(ed,ed[1:]):
 a,b=np.array(a),np.array(b);n=max(1,round(np.linalg.norm(b-a)/1.25))
 for z in(10.72,11.02,11.34):Y('mezzanine rails',HG).tube((*a,z),(*b,z),.022,6)
 for i in range(n+1):p=a+(b-a)*i/n;Y('mezzanine rails',HG).tube((*p,10.28),(*p,11.36),.028,6)
bx('post',HG,4.2,4.38,-7.29,-7.11,7.44,15.8)
bx('machinery box',HG,7.2,8.9,-10.1,-8.3,10.32,12.3);bx('machinery box trim',GG,7.17,8.93,-10.13,-8.27,12.3,12.36);bx('machinery box trim',GG,7.16,7.21,-9.24,-9.18,10.4,12.2)
Y('work table',HG).loops([[(5.2,y,11.05),(6.35,y,11.55),(6.33,y,11.60),(5.18,y,11.10)] for y in(-11.3,-9.9)])
for x,h in((5.4,11.12),(6.2,11.46)):
 for y in(-11.2,-10.0):Y('work table legs',GG).tube((x,y,10.3),(x,y,h),.03,6)
bx('gear crate',HG,4.2,5.2,-9.1,-6.3,7.62,8.45);bx('gear crate trim',GG,4.17,5.23,-9.13,-6.27,8.38,8.48)
# covered gear behind the port edge of the opening
R=np.random.default_rng(5);LV=[]
for h,k in((0,1.),(.45,1.04),(.95,.93),(1.35,.72),(1.62,.42),(1.72,.14)):LV.append([(6.0+1.35*k*math.cos(a)*(1+.05*math.sin(5*a+h*2)),8.75+1.2*k*math.sin(a)*(1+.06*math.cos(4*a-h)),7.44+h+.05*math.sin(3*a+h*3)*(h>0)) for a in np.arange(18)*math.pi/9])
Y('covered gear','Tarp Blue').loops(LV,True)
bx('deck locker','White Gear',3.25,3.75,9.55,10.45,7.75,8.5);bx('deck locker lid',HG,3.22,3.78,9.52,10.48,8.5,8.56)
Y('chute','Buff Deck').loops([[(x,y,z) for x,z in((3.85,10.98),(3.05,10.55),(3.05,10.49),(3.85,10.90))] for y in(8.85,10.05)])
for y in(8.95,9.95):Y('chute brackets',GG).obox((3.85,y,10.2),(3.12,y,10.52),.05,.05)
Y('chute brackets',GG).tube((3.7,9.2,11.0),(3.7,9.2,12.6),.045,8);Y('chute brackets',GG).tube((3.7,9.7,11.0),(3.7,9.7,12.4),.045,8);Y('chute brackets',GG).tube((3.7,8.8,12.5),(3.7,10.1,12.5),.045,8)
for y in(8.1,.1,-5.45,-10.6):Y('brackets under the round-down',HH).loops([[(3.86,y+d,17.2),(2.75,y+d,17.2),(3.86,y+d,15.75)] for d in(-.045,.045)])
for x,y in((3.75,5.0),(3.75,-10.9)):Y('floodlights',GG).box((x-.25,y,14.7 if y>0 else 16.6),(.3,.35,.22))
Y.done()
