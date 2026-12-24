"""F03. Wear map of the island and mast, 4096 x 4096. Ratio worn / clean paint times 0.8, in sRGB.
Rows 0-2800: starboard, port, forward, aft faces, z 20..48, 38 x 28 m each, 2 cm. Rows 2800-3500: the same four faces, z 48..76, 4 cm.
Rows 3500-4096: up-facing and down-facing surfaces (60 x 45 m, 7.5 cm), then one unrolled radome (azimuth x height).
Measured (island_measure.py, photos 7694418 and 7694413 March 2023, 1-Starboard 2017, 17 at half strength): blotches and rust marks, warm shift of the upper paint.
Read from the same photos: which tone a surface has. Estimates: exact tone of small surfaces, run-down marks (placed under real edges and fittings), undersides, radomes."""
from pathlib import Path
src=(Path(__file__).resolve().parent/'wear_hull.py').read_text();exec(src[src.index('import json'):src.index('A=np.ones((2048')])
r=np.random.default_rng(303);SEAM=sorted(s+14.64*n for s in(2.11,3.55,6.2,9.1,11.45,14.0) for n in range(1,6))
exec(src[src.index('def paint('):src.index('def patches(')].replace('(8,nb)','(len(SEAM)+2,nb)'))
M=cv2.imread(str(H_/'island_marks.png'));J=json.load(open(H_/'island_drips.json'));A=np.ones((4096,4096,3),'f')
#      gray base         pink, faded     warm brown      lavender          blue            radar face
TONE=np.array([(.925,.89,.88),(1.21,1.05,1.02),(.90,.835,.78),(1.03,.945,.985),(.88,.905,.96),(1.,1.,1.02)],'f')
ORANGE=np.array([1.10,.62,.32],'f')
def face(k,n,z1,z0,px,W,H):
 """one wall panel in linear ratio"""
 y0,x0=divmod(n,2);g=M[y0*700:y0*700+700,x0*475:x0*475+475];a,b=(0,350) if z1>70 else (350,700);g=g[a:b];t0=58 if k in'sp' else -46;f=lambda v,i:cv2.resize(v,(W,H),interpolation=i)
 to=f(np.rint(g[...,0]/40).astype('u1'),cv2.INTER_NEAREST);hp=G(f((g[...,1].astype('f')-128)/400,cv2.INTER_LINEAR),1.2);ru=f(g[...,2].astype('f')/255,cv2.INTER_LINEAR)
 T=TONE[np.minimum(to,5)];T=cv2.GaussianBlur(T,(0,0),.8);sc=px/.02
 B=paint(H,W,px,px,z1,1.25);z=z1-(np.arange(H)+.5)*px
 fade=np.clip(noise((H,W),2.2/px,3.4/px)*.5,-1,1)[...,None]                          # uneven fading: pinker and lighter, or cooler and darker
 B*=T*np.exp(fade*np.array([.050,.012,-.012],'f'))*np.exp(hp*1.25)[...,None]
 B*=np.exp(-.10*np.clip((23.5-z)/3.5,0,1))[:,None,None].astype('f')                  # deck grime at the foot
 patches(B,130 if z1<50 else 24,t0,t0+38,z0,z1,px,px,z1,t0,.075)
 mix(B,np.clip(ru*1.15,0,.75),ORANGE*.8)
 w=G(noise((H,W),1.4/px,.10/px),.6);mix(B,np.clip(w-.75,0,1.6)*.16,DIRT)             # rain wash, narrow vertical streaks
 S=lambda t,zz,L,w,al,c,sw=.35:streak(B,(t-t0)/px,(z1-zz)/px,max(3,L/px),max(.5,w/px),al,c,sw) if z0-.2<zz<z1+.5 else None
 # under every ledge: dirt first, rust at some places
 U=[u for u in J[k]['under'] if z0<u[0]<z1]
 run={}
 for zz,t,d in U:
  key=(round(zz,1),int(t/1.6));run.setdefault(key,r.gamma(1.2,.55))
  s=run[key]
  if r.random()<.30*min(1.6,s+.25):S(t+r.normal(0,.03),zz,r.gamma(2.,.42)+.25,r.uniform(.014,.06),r.uniform(.10,.36)*min(1.3,s+.4),DIRT)
  if r.random()<.085*s:S(t,zz,r.gamma(2.1,.48)+.25,r.uniform(.012,.040),r.uniform(.22,.62),RUST if r.random()<.75 else RUST2)
 # rust on the lower lips of ledges and rails
 for zz,t in J[k]['edge']:
  if not z0<zz<z1:continue
  q=r.random()
  if q<.10:S(t,zz+.06,r.uniform(.08,.20),r.uniform(.02,.06),r.uniform(.3,.75),RUST)
  elif q<.13:S(t,zz+.05,r.uniform(.3,1.),r.uniform(.012,.03),r.uniform(.25,.6),RUST)
 # fittings: only those that sit on the visible wall
 P=np.load(GRID/f'ig_{k}.npz')['P'][...,1 if k in'sp' else 0] if GRID else None;c=0
 for t,zb,w,h,out in J['fit'][k]:
  if not z0<zb+h/2<z1:continue
  if P is not None:
   i,j=int((76-zb-h/2)/.08),int((t-t0)/.08)
   if not(0<=i<700 and 0<=j<475) or not abs(P[i,j]-out)<.3:continue
  c+=1
  if w>2.2:continue
  for _ in range(r.poisson(.75+min(1.2,w*.6))):
   x=t+r.uniform(-.5,.5)*w;S(x,zb+.02,r.gamma(2.,.40)+.2,r.uniform(.012,.038),r.uniform(.18,.55),RUST if r.random()<.55 else DIRT)
  if r.random()<.6:S(t,zb+.02,r.uniform(.5,1.8),w*.30,r.uniform(.08,.20),DIRT)
 for a in R_AR.get(k,[]):                                                            # radar faces: rust starts in the frame corners and along the lower seal
  t,zb,w,h=a
  if not z0<zb+h/2<z1:continue
  for x in np.r_[t-w/2,t+w/2,r.uniform(t-w/2,t+w/2,7)]:S(x,zb,r.gamma(2.4,.5)+.4,r.uniform(.02,.055),r.uniform(.35,.7),RUST);
  for s in(-1,1):S(t+s*(w/2+.05),zb+h*r.uniform(.3,.9),h*.7,.022,.38,RUST)
  S(t,zb,1.5,w*.33,.16,DIRT)
 m=G((to==5).astype('f'),1.);q=np.exp(.030*noise((H,W),1.1/px,1.1/px)+.022*noise((H,W),1.6/px,.12/px))[...,None]*TONE[5]*np.array([.97,.985,1.],'f')   # radar faces are smooth panels, no welds
 B[:]=B*(1-m[...,None])+q*m[...,None]
 spots=np.clip(noise((H,W),.035/px,.030/px)-2.9,0,1)*np.clip(noise((H,W),1.6/px,1.6/px),0,2);mix(B,np.clip(spots*1.5,0,.7),RUST);print(k,z1,'fittings used',c,'mean',B.mean((0,1)).round(3),flush=True)
 return B
GRID=next((p for p in(Path('/home/claude/work/wear'),) if (p/'ig_s.npz').exists()),None)
# lower edge, width and height of the six radar faces on the wall they belong to (outer seal)
R_AR={'f':[(-28.55,28.5,4.3,4.0),(-30.15,38.4,2.1,2.7)],'p':[(69.45,31.0,3.9,4.2),(71.1,38.5,2.2,2.8)],'s':[(69.45,31.0,3.9,4.2),(71.25,38.5,2.1,2.8)],'a':[(-24.5,31.,2.8,4.2),(-32.6,31.,2.8,4.2),(-26.2,38.5,1.6,2.8),(-31.2,38.5,1.4,2.8)]}
for n,k in enumerate('spfa'):
 y,x=divmod(n,2);A[y*1400:y*1400+1400,x*1900:x*1900+1900]=face(k,n,48.,20.,.02,1900,1400);A[2800:3500,n*950:n*950+950]=face(k,n,76.,48.,.04,950,700)
# ---- up-facing and down-facing surfaces, x 50..110, y -50..-5
h,w,p=596,800,.0753
B=paint(h,w,p,p,1e3,1.3)*TONE[0];mix(B,np.clip(.16+.13*noise((h,w),1.2/p,1.2/p),0,.55),DIRT);mix(B,np.clip(noise((h,w),.22/p,.22/p)-1.6,0,1)*.45,RUST);A[3500:4096,:800]=B
B=paint(h,w,p,p,1e3,1.3)*TONE[3];mix(B,np.clip(.30+.16*noise((h,w),.8/p,.8/p),0,.7),DIRT);mix(B,np.clip(noise((h,w),.16/p,.16/p)-1.35,0,1.2)*.55,RUST);A[3500:4096,800:1600]=B
# ---- radome: azimuth -200..200 deg, height 0 (top row = crown) .. 1, sizes for a 4 m dome
h,w=596,2496;u=np.linspace(-200,200,w);v=np.linspace(0,1,h);B=np.ones((h,w,3),'f')*np.array([1.03,1.0,.965],'f');cyc=lambda a:np.concatenate((a[:,-125-w//2:],a,a[:,:w]),1)[:,:w]
per=int(w*360/400)
def nz(a,b):
 q=noise((h,per),a,b);e=125;t=np.linspace(0,1,e)[None];q[:,:e]=q[:,:e]*t+q[:,-1:]*(1-t);return np.concatenate((q[:,-(w-per)//2:],q,q[:,:w-per-(w-per)//2]),1)[:,:w].astype('f')
B*=np.exp(.030*nz(70,90)+.030*nz(90,9)+.015*nz(14,20))[...,None]
for d in np.arange(-180,181,30):                                                     # panel joints
 B*=(1-.075*np.exp(-.5*((u-d)/.45)**2))[None,:,None].astype('f')
for q in(.30,.62):B*=(1-.12*np.exp(-.5*((v-q)/.006)**2))[:,None,None].astype('f')
mix(B,np.clip((v-.62)/.38,0,1)[:,None].astype('f')**2*np.clip(.34+.22*nz(60,30),0,.7),DIRT)
mix(B,np.clip(nz(120,4)-.6,0,2)*.11*np.clip(v*1.6,0,1)[:,None].astype('f'),DIRT)
mix(B,np.clip(nz(60,4)-1.75,0,1.5)*.55*np.clip((v-.72)/.2,0,1)[:,None].astype('f'),RUST)
A[3500:4096,1600:]=B
A[:2800,3800:]=A[:2800,3799:3800];A[2800:3500,3800:]=A[2800:3500,3799:3800]
def srgb(l):l=np.clip(l,0,1);return np.where(l<=.0031308,l*12.92,1.055*l**(1/2.4)-.055)
A=np.clip(A,.03,1.25);im=np.empty(A.shape,'u1')
for i in range(0,4096,512):im[i:i+512]=np.rint(srgb(A[i:i+512]*.8)*255)[:,:,::-1]
OUT=next(p for p in(H_.parent/'Textures',H_.parents[1]/'Textures') if p.exists())/'Wear_Island.jpg';cv2.imwrite(str(OUT),im,[1,90]);print('size',OUT.stat().st_size//1024,'KB')
