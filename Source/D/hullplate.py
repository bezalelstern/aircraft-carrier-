"""F01. Shared hull plating tile, 14.64 m square = 12 frames of 1.22 m. The frame spacing was measured in two photos (z37 port, 17 starboard).
Strakes at the measured heights 3.55, 6.2, 9.1, 11.45, 14.0 and 16.75 m above the waterline. Butt joints and plate relief are estimates.
Writes Textures/HullPlate_Normal.jpg and HullPlate_ORM.jpg. Paint relief comes from the 4 m paint tile, scaled to 3.66 m so that it repeats."""
import numpy as np,cv2,sys
from pathlib import Path
H=Path(__file__).resolve().parent;T=next(p for p in(H.parent/'Textures',H.parents[1]/'Textures') if p.exists());N=2048;S=14.64;px=S/N;r=np.random.default_rng(22)
x=(np.arange(N)+.5)*px;z=S-(np.arange(N)+.5)*px   # v up: row 0 is z = 14.64
Z=sorted([3.55,6.2,9.1,11.45,14.0,16.75-S]);X,ZZ=np.meshgrid(x,z)
def wrap(d):return (d+S/2)%S-S/2
def blur(a,sy,sx=None):
 sx=sx or sy;p=int(4*max(sx,sy))+2;return cv2.GaussianBlur(np.pad(a.astype('f'),p,mode='wrap'),(0,0),sx,sigmaY=sy)[p:-p,p:-p]
def noise(sy,sx):a=blur(r.standard_normal((N,N)),sy,sx);return a/a.std()
h=np.zeros((N,N),'f');bead=np.zeros((N,N),'f');dirt=np.zeros((N,N),'f')   # height in metres
F=1.22;fx=(X/F)%1                                                     # frames stand at whole numbers
for i,a in enumerate(Z):
 b=Z[(i+1)%6]+(S if i==5 else 0);t=((ZZ-a)%S)/(b-a);m=(t<1)
 k=np.floor(X/F).astype(int)%12;A=r.uniform(.0025,.0078,12)[k]*np.where(r.random(12)[k]<.12,-.5,1)          # some panels bulge outward
 h-=np.where(m,A*np.sin(np.pi*fx)**2*np.sin(np.pi*np.clip(t,0,1))**1.2,0)
 d=abs(wrap(ZZ-a-.006*np.sin(X*2*np.pi/S*3+i)));g=np.exp(-.5*(d/.013)**2);h+=.0030*g;bead=np.maximum(bead,g);dirt=np.maximum(dirt,np.exp(-d/.05))
 for j in range(2):                                                    # two butts in each strake, staggered between frames
  xb=(((i*2.5+j*6+.5)%12)+.0)*F;d=abs(wrap(X-xb));v=m&(t>0);g=np.exp(-.5*(d/.012)**2)*v;h+=.0026*g;bead=np.maximum(bead,g);dirt=np.maximum(dirt,np.exp(-d/.045)*v)
  h-=.0035*np.exp(-.5*(d/.22)**2)*np.sin(np.pi*np.clip(t,0,1))*v         # plates pull in at a weld
h+=blur(r.standard_normal((N,N)),46)*46*.0016
gy,gx=[(np.roll(h,-1,q)-np.roll(h,1,q))/(2*px) for q in(0,1)];n=np.dstack((-gx*1.35,gy*1.35,np.ones_like(h)))                                  # OpenGL, +Y up. 1.35: a little stronger than real, to survive distance
P=cv2.imread(str(T/'Paint_Normal.jpg'))[:,:,::-1].astype('f')/127.5-1;P=np.tile(cv2.resize(P,(N//4,N//4),interpolation=cv2.INTER_AREA),(4,4,1));n[...,:2]+=P[...,:2]*.8
g=np.exp(-.5*((blur(r.standard_normal((N,N)),1.0))*6)**2);n/=np.linalg.norm(n,axis=2,keepdims=True)
cv2.imwrite(str(T/'HullPlate_Normal.jpg'),np.rint((n[:,:,::-1]*.5+.5)*255).astype('u1'),[1,93])
O=cv2.imread(str(T/'Paint_ORM.jpg'))[:,:,::-1].astype('f')/255;O=np.tile(cv2.resize(O,(N//4,N//4),interpolation=cv2.INTER_AREA),(4,4,1))
ao=np.clip(O[...,0]-.30*dirt*(.6+.4*np.clip(noise(6,6),-1,1)),.4,1);ro=O[...,1]+.10*dirt+.035*noise(30,5)+.03*noise(60,60);ro=np.clip(ro*.75/ro.mean(),.35,1);O=np.dstack((ao,ro,np.ones_like(ao)))
cv2.imwrite(str(T/'HullPlate_ORM.jpg'),np.rint(cv2.resize(O,(1024,1024),interpolation=cv2.INTER_AREA)[:,:,::-1]*255).astype('u1'),[1,90]);print('slope deg p50/p99',np.percentile(np.degrees(np.arctan(np.hypot(gx,gy)*1.35)),[50,90,99]).round(2),'rough mean',ro.mean())
L=np.clip(n@np.array([.55,.25,.8])/1,0,1);cv2.imwrite('/tmp/v/hp.jpg',cv2.resize(np.uint8(L*230),None,fx=.5,fy=.5,interpolation=3))
