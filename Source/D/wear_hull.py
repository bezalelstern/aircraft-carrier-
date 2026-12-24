"""F01. Wear map of the hull, 8192 x 2048. Ratio worn / clean paint times 0.8, in sRGB. Same layout as the D14 map, so the UVs stay.
Rows 0 starboard, 1 port (340 x 20 m, 4 cm), 2 stern (88 x 24 m, 2 cm) and undersides. Measured: streaks.json (D14), hull_details.json (F01),
seam heights, frame spacing, blotches on the port quarter wall (photo 7694418). Estimates: patches, waterline growth, drips under the galleries."""
import json,numpy as np,cv2
from pathlib import Path
H_=Path(__file__).resolve().parent;T=next(p for p in(H_.parent/'Textures',H_.parents[1]/'Textures') if p.exists());f=lambda n:json.load(open(next(p for p in(H_/n,H_/'wear'/n,H_.parents[1]/'Checks/D14'/n) if p.exists())))
S=f('streaks.json');D=f('hull_details.json');r=np.random.default_rng(222);RUST=np.array([1.02,.46,.20],'f');RUST2=np.array([.62,.25,.12],'f');DIRT=np.array([.50,.455,.40],'f');SOOT=np.array([.42,.41,.40],'f')
def G(a,sy,sx=None):return cv2.GaussianBlur(a,(0,0),sx or sy,sigmaY=sy,borderType=cv2.BORDER_REFLECT)
def noise(sh,sy,sx):
 k=max(1,int(min(sy,sx)/1.7));h,w=sh;a=G(r.standard_normal((h//k+2,w//k+2)).astype('f'),sy/k,sx/k);a=cv2.resize(a,(w,h),interpolation=cv2.INTER_CUBIC) if k>1 else a[:h,:w];return (a-a.mean())/a.std()
def mix(B,a,col):a=np.clip(a,0,.92)[...,None];B*=1-a;B+=a*col
def streak(B,cx,i0,n,h,al,col,sway=.35):
 """run-down mark in pixels: sharp start, thinning tail, broken into filaments"""
 H,W=B.shape[:2];a0,a1=int(max(0,cx-4*h-3)),int(min(W,cx+4*h+4));b0,b1=int(max(0,i0-1)),int(min(H,i0+n*1.25+2))
 if a1-a0<2 or b1-b0<2:return
 yy,xx=np.mgrid[b0:b1,a0:a1].astype('f');s=np.clip((yy-i0)/n,0,1.25);wob=np.interp(yy[:,0],np.linspace(b0,b1,7),r.normal(0,sway*h,7))[:,None]
 g=np.exp(-.5*((xx-cx-wob*s)/(h*(1-.35*np.clip(s,0,1))+.35))**2);fl=np.clip(1+.5*noise(xx.shape,max(3,n/5),.7),.15,1.7);mix(B[b0:b1,a0:a1],al*g*fl*np.clip((yy-i0+1)/2,0,1)*np.clip(1.25-s,0,1)**.8,col)
def alpha(k,s):
 a=np.linspace(0,.85,400);q=np.log((1-a+a*.98)/(1-a+a*.20)) if k=='rust' else -np.log(1-a+a*.47);return float(np.interp(s,q,a))
SEAM=[3.55,6.2,9.1,11.45,14.0,16.75];F=1.22
def paint(h,w,px,pz,top,k=1.):
 """aged paint: tone per plate, faint frame lines, rain wash, mottling"""
 B=np.zeros((h,w),'f');z=top-(np.arange(h)+.5)*pz;x=(np.arange(w)+.5)*px;st=np.searchsorted(SEAM,z);nb=int(w*px/7.32)+3
 tone=r.normal(0,.026,(8,nb));pl=np.floor((x[None]-(st[:,None]*3.05)%14.64)/7.32).astype(int)%nb;B+=tone[st][np.arange(h)[:,None],pl].astype('f')
 B+=(-.018*np.exp(-.5*(((x/F+.5)%1-.5)*F/.10)**2)*r.uniform(.2,1.6,int(w*px/F)+2)[np.round(x/F).astype(int)]).astype('f')[None]*(.6+.4*np.clip(noise((h,w),2/pz,.5/px),-1,1))
 B+=.034*noise((h,w),1.9/pz,.16/px)+.022*noise((h,w),3.2/pz,.55/px)+.026*noise((h,w),.7/pz,1.1/px)+.013*noise((h,w),.09/pz,.12/px)+.024*noise((h,w),1.8/pz,5/px)
 B=np.repeat(np.exp(B*k)[...,None],3,2);w2=noise((h,w),1.2/pz,1.8/px)*.007;B[...,0]*=1+w2;B[...,2]*=1-w2
 for s in SEAM:                                                       # dirt and thin rust along the welds
  d=abs(z-s);a=np.exp(-.5*(d/max(.028,pz*.55))**2)[:,None]*np.clip(.13+.09*noise((h,w),.5/pz,1.6/px),0,.36);mix(B,a.astype('f'),DIRT);a=np.exp(-.5*(d/max(.024,pz*.5))**2)[:,None]*np.clip(noise((h,w),.6/pz,.9/px)-1.35,0,1.4)*.32;mix(B,a.astype('f'),RUST)
 return B.astype('f')
def patches(B,n,x0,x1,z0,z1,px,pz,top,xl,amp=.07):
 """areas painted again with a roller: soft rectangles, a little lighter or darker"""
 H,W=B.shape[:2]
 for _ in range(n):
  w,h=r.uniform(.5,3.4),r.uniform(.35,1.7);x,z=r.uniform(x0,x1),r.uniform(z0,z1);k=r.normal(0,amp);j0,j1=int((x-xl)/px),int((x+w-xl)/px);i0,i1=int((top-z-h)/pz),int((top-z)/pz)
  a0,a1,b0,b1=max(0,j0-4),min(W,j1+4),max(0,i0-4),min(H,i1+4)
  if a1-a0<6 or b1-b0<6:continue
  m=np.zeros((b1-b0,a1-a0),'f');m[max(0,i0-b0):i1-b0,max(0,j0-a0):j1-a0]=1;e=G(m,1.3);e=np.clip(e+.35*noise(m.shape,2,3)*(e*(1-e)*4),0,1);B[b0:b1,a0:a1]*=np.exp(k*e*(1+.12*noise(m.shape,1.5,9)))[...,None]
def waterline(B,z,px,pz):
 """salt above the boot-top, tug scuffs, growth and chalk on the black band. Estimates"""
 h,w=B.shape[:2];zz=z[:,None].astype('f');wv=2.3+.16*noise((1,w),1,60)
 a=np.exp(-.5*((zz-wv-.5)/.40)**2)*np.clip(.9+.8*noise((h,w),.10/pz,.8/px),0,2.2)*.12;mix(B,a,np.array([1.24,1.22,1.16],'f'))
 g=np.clip((zz-2.3)/.05,0,1)*np.clip((3.5-zz)/1.2,0,1)*np.clip(noise((h,w),.14/pz,1.1/px)+.9*noise((1,w),1,9/px)-.75,0,1.5)*.34;mix(B,g,SOOT)      # rubber and paint from fenders
 b=(zz<2.3);B*=np.where(b,.25,1.)[...,None].astype('f');k=np.clip((.85-zz)/1.1,0,1);a=b*k*np.clip(.55+.55*noise((h,w),.12/pz,.9/px),0,1.5)*.38;mix(B,a,np.array([.50,.60,.36],'f'))     # weed
 a=b*np.clip(noise((h,w),.05/pz,1.6/px)*.6+noise((h,w),.5/pz,.10/px)*.5-.75,0,1.4)*.30;mix(B,a,np.array([.92,.92,.90],'f'))                                 # chalky runs and scrapes
 a=b*np.clip(noise((h,w),.10/pz,.25/px)-2.3,0,1)*.6;mix(B,a,np.array([.95,.50,.28],'f'))
def runs(B,x,z,w,face,px,pz,top,xl,k):
 """rust and dirt under a fitting, seeded, strength for a ship at sea for some months"""
 n=r.poisson(2.2*k)+(1 if k>.8 else 0)
 for _ in range(n):
  c=x+r.choice([-1,1])*w*.5*r.uniform(.3,1.0);L=r.gamma(2.2,.55)+.35;ru=r.random()<.62;streak(B,(c-xl)/px,(top-z)/pz,L/pz,max(.55,r.uniform(.025,.075)/px),r.uniform(.16,.5)*k,RUST if ru else DIRT)
 streak(B,(x-xl)/px,(top-z)/pz,r.uniform(.8,2.4)/pz,w*.34/px,r.uniform(.07,.16)*k,DIRT)
A=np.ones((2048,8192,3),'f');px=340/8192;pz=20/512;z=20-(np.arange(512)+.5)*pz;xs=(np.arange(8192)+.5)*px
for face,row in(('stbd',0),('port',512)):
 B=paint(512,8192,px,pz,20)
 for x0,x1,z0,z1,n in((8,330,2.4,6.6,150),(190,325,6,13,55),(30,240,6,16,70)):patches(B,n,x0,x1,z0,z1,px,pz,20,0)
 for q in S:
  if q['face']==face and not(q['kind']=='grime' and q['strength']>.6):streak(B,q['a']/px,(20-q['top'])/pz,(q['top']-q['bottom'])/pz,max(.6,q['width']/px/2*.8),min(.8,alpha(q['kind'],q['strength'])*1.25),RUST if q['kind']=='rust' else DIRT)
 if face=='port':                                                                    # long yellow-brown runs, 2017 photo z37, at reduced strength
  for x,a,b,w,k in((88.0,13.2,6.6,.35,.16),(91.9,10.6,2.4,.32,.34),(118.2,8.5,2.3,.30,.38),(110.2,5.0,2.3,.10,.3),(112.2,3.6,2.3,.10,.3),(128.4,4.8,2.3,.10,.3),(184.6,15.0,7.5,.7,.14),(190.1,14.0,7.2,.5,.12),(120.7,10.,5.5,.4,.12),(166.0,9.,5.2,.45,.14),(172.5,9.,5.5,.4,.14)):streak(B,x/px,(20-a)/pz,(a-b)/pz,w/px/2,k,np.array([.80,.52,.24],'f'),.8)
 for x,zc,w in D['hoods'][face]:runs(B,x,zc-.2,w,face,px,pz,20,0,1.0);streak(B,x/px,(20-zc+.25)/pz,1.5/pz,w*.3/px,.32,DIRT)
 for x,zc,w,h in D['openings'][face]:runs(B,x,zc-h/2,w,face,px,pz,20,0,.8)
 for x,zc in D['holes'][face]:runs(B,x,zc,.25,face,px,pz,20,0,.7);streak(B,x/px,(20-zc)/pz,1.3/pz,.10/px,.42,RUST2)
 for x,a,b,w in D['pipes'][face]:runs(B,x,b,w*2,face,px,pz,20,0,1.2)
 for x in np.arange(30,322,2.44):                                                   # water runs down from the gallery supports
  if r.random()<.72:c=x+r.normal(0,.3);streak(B,c/px,(20-r.uniform(14.6,17.2))/pz,r.gamma(2.2,1.3)/pz+8,r.uniform(.03,.12)/px+.4,r.uniform(.06,.26),RUST if r.random()<.3 else DIRT)
 waterline(B,z,px,pz)
 LG=[(92.5,1.),(168.2,1.)] if face=='stbd' else [(49.6,.5)]                          # lift guides and sills, as in D14: photo 7694412, port at half strength is an estimate
 def nz(a,b,h=512):return noise((h,8192),a*2,b*2)
 for xg,k in LG:
  n1=np.clip(1+.55*nz(7,1.2),.1,1.8);n2=np.clip(1+.5*nz(1.5,5),.1,1.8);a=np.exp(-.5*((xs-xg)/.42)**4)[None]*np.clip((17.8-z)/6,.25,1)[:,None]*((z<18)&(z>4.6))[:,None]*.55*n1;ed=((xs>xg)&(xs<xg+23.8))[None]
  a=a+np.exp(-.5*((xs-xg+1.3)/.9)**2)[None]*np.exp(-.5*((z-8.0)/.75)**2)[:,None]*.5*n2+ed*np.exp(-.5*((z-6.55)/.2)**2)[:,None]*.8*n2+ed*np.clip((8.4-z)/.3,0,1)[:,None]*np.clip((z-6.4)/.3,0,1)[:,None]*np.clip(.16+.16*nz(6,1.6),0,.6)+np.exp(-.5*((xs-xg-23.2)/.5)**4)[None]*np.exp(-.5*((z-6.0)/1.0)**4)[:,None]*.6*n1
  mix(B,np.clip(a*k,0,.8).astype('f'),RUST)
  for d in r.uniform(.8,23,30):streak(B,(xg+d)/px,(20-8.35)/pz,r.uniform(.8,2.1)/pz,r.uniform(.05,.16)/px,k*r.uniform(.25,.6),RUST)
  for d in r.uniform(-2.9,23.5,16):streak(B,(xg+d)/px,(20-6.4)/pz,r.uniform(1.,2.8)/pz,r.uniform(.05,.18)/px,k*r.uniform(.15,.45),RUST)
 A[row:row+512]=B
# ---- stern: y -42..46, z 24..0
px,pz=88/4096,24/1024;z=24-(np.arange(1024)+.5)*pz;B=paint(1024,4096,px,pz,24);y0=-42
try:
 import sys;im=cv2.imread('/home/claude/work/d22/s_stern_S_stern18.png');L=cv2.cvtColor(im,cv2.COLOR_BGR2GRAY).astype('f')+1;ok=~((im[...,0]==60)&(im[...,1]==0)&(im[...,2]==60))
 m=np.zeros(L.shape,bool)                                                             # clear wall only: port quarter wall, port and starboard facade
 for a,b,c,d in((16.2,30.8,8.8,16.1),(9.9,15.1,2.9,8.7),(11.6,13.4,10.2,17.),(14.3,15.2,10.4,17.)):m[int((24-d)/.025):int((24-c)/.025),int((a+42)/.025):int((b+42)/.025)]=1
 ok&=m;w=G(ok.astype('f'),22)+1e-3;q=np.log(L);lo=G(np.where(ok,q,0).astype('f'),22)/w;R=np.where(ok,np.clip(q-lo,-.28,.2),0).astype('f');e=np.clip(G(cv2.erode(ok.astype('f'),np.ones((31,31))),9)*1.3,0,1);R=cv2.resize(R*e,(4096,1024),interpolation=cv2.INTER_CUBIC);np.save(T.parent/'stern_ratio.npy',R.astype('f2'));print('stern blotches measured',round(float(ok.mean()),3),'std',round(float(R[R!=0].std()),3))
except Exception as ex:R=np.zeros((1024,4096),'f');print('no stern measurement:',ex)
B*=np.exp(R*1.15)[...,None];patches(B,70,-17,17,2.5,17,px,pz,24,y0);patches(B,40,17,31,8.7,16.4,px,pz,24,y0);patches(B,30,-36,-17,8,17,px,pz,24,y0)
for q in S:
 if q['face']=='stern':streak(B,(q['a']-y0)/px,(24-q['top'])/pz,(q['top']-q['bottom'])/pz,max(.7,q['width']/px/2*.75),min(.8,alpha(q['kind'],q['strength'])*1.3),RUST if q['kind']=='rust' else DIRT)
for y,a,b,w in D['stern']['pipes']:streak(B,(y-y0)/px,(24-b+.4)/pz,(b-a+1.5)/pz,.10/px,.55,SOOT,.2);streak(B,(y+.1-y0)/px,(24-b+3.2)/pz,3.6/pz,.05/px,.5,RUST)
for y,zc,q in D['stern']['rings']:runs(B,y,zc-q,q*2,'stern',px,pz,24,y0,1.0)
for y,zc,q in D['stern']['hoods']:runs(B,y,zc-.2,q,'stern',px,pz,24,y0,1.3)
for y,zc in((14.9,9.2),(14.0,9.2),(-14.,9.2),(-14.9,9.2)):runs(B,y,zc,.7,'stern',px,pz,24,y0,1.5)
for y in np.r_[np.linspace(2.4,10.9,7),np.linspace(-11,12,13)]:runs(B,y+r.normal(0,.3),14.9 if y>2.3 and r.random()<.6 else 7.0,.8,'stern',px,pz,24,y0,.8)
for y in r.uniform(-36,31,46):streak(B,(y-y0)/px,(24-r.choice([16.5,17.3,13.6]))/pz,(r.gamma(2,.8)+.3)/pz,r.uniform(.015,.05)/px,r.uniform(.12,.42),RUST if r.random()<.6 else DIRT)
wl=B[int((24-4)/pz):];waterline(wl,z[int((24-4)/pz):],px,pz);A[1024:,:4096]=B
# ---- undersides: x 0..340, y -42..43, darker with drip marks and rust at the frames
px=340/4096;pz=85/1024;B=paint(1024,4096,px,pz,1e3,1.2);mix(B,np.clip(.22+.16*noise((1024,4096),1.5/pz,2.5/px),0,.6),DIRT)
for _ in range(900):mix_=r.integers(20,1000),r.integers(20,4070);cv2.circle(B,(int(mix_[1]),int(mix_[0])),int(r.integers(1,3)),tuple(float(v) for v in B[mix_]*(1-.4)+RUST*.4),-1,cv2.LINE_AA)
A[1024:,4096:]=B
def srgb(l):l=np.clip(l,0,1);return np.where(l<=.0031308,l*12.92,1.055*l**(1/2.4)-.055)
A=np.clip(A,.03,1.25)
cv2.imwrite(str(T/'Wear_Hull.jpg'),np.rint(srgb(A*.8)*255).astype('u1')[:,:,::-1],[1,90]);print('mean light band',A[:512][330:440].mean((0,1)).round(2),A[512:1024][330:440].mean((0,1)).round(2),'size',(T/'Wear_Hull.jpg').stat().st_size//1024,'KB')
