"""Paint of the aircraft tire, shared by all types: color, relief and roughness. usage: paint.py OUT_DIR
u runs around half the tire and repeats, v runs across it: 0 inner bead, 0.5 crown, 1 outer bead. The proportions are those of the 32 x 11.5 main tire of the F/A-18F."""
import sys,numpy as np,cv2
from pathlib import Path
W,H=1024,512;MM=1.25                                        # one pixel is about 1.25 mm on the main tire
GROOVES=(-.082,-.028,.028,.082);TREAD=.150                  # v from the crown: groove centers, edge of the tread
v=(np.arange(H)+.5)/H-.5;u=(np.arange(W)+.5)/W;U,V=np.meshgrid(u,v);a=abs(V);ss=lambda x,p,q:(lambda t:t*t*(3-2*t))(np.clip((x-p)/(q-p),0,1))
rng=np.random.default_rng(7)
def noise(sx,sy,k=1.):
 """smooth noise that repeats around the tire. sx, sy: size in pixels"""
 n=rng.standard_normal((H,W)).astype('f4');n=np.hstack([n,n,n]);n=cv2.GaussianBlur(n,(0,0),sigmaX=sx,sigmaY=sy)[:,W:2*W];return k*n/n.std()
def main(out):
 out=Path(out);out.mkdir(parents=True,exist_ok=True);tread=1-ss(a,TREAD-.006,TREAD+.006)
 groove=sum(np.exp(-((V-g)/.0062)**4) for g in GROOVES);h=np.zeros((H,W),'f4');h-=5.*groove*tread
 # fine lines left by the mold, scuffs and small cuts from the steel deck
 h+=.10*np.sin(V*H*1.15)*tread*(1-groove);h+=tread*noise(5,.8,.09)+tread*noise(1.1,1.1,.06)
 for _ in range(70):
  x,y=rng.integers(0,W),int(H*(.5+rng.uniform(-TREAD,TREAD)));l=rng.integers(5,26);t=rng.uniform(-.5,.5);m=np.zeros((H,W*3),'f4');cv2.line(m,(W+x,y),(int(W+x+l*np.cos(t)),int(y+l*np.sin(t))),1.,1,cv2.LINE_AA);h-=rng.uniform(.25,.9)*(m[:,:W]+m[:,W:2*W]+m[:,2*W:])
 # wear: the deck rubs the ribs dull, more on the crown than at the shoulders
 side=1-tread
 # sidewall: shoulder step, ribs, a protector ring near the rim, vent dimples
 for c,w,k in((.172,.004,.9),(.186,.003,.6),(.405,.010,1.6),(.440,.004,.8),(.300,.0022,.5),(.352,.0022,.5)):h+=k*np.exp(-((a-c)/w)**4)
 for i in range(14):x=(i+.5)/14;h-=1.1*np.exp(-(((U-x)*W/2.4)**2+((a-.198)*H/2.4)**2))
 # raised letters. Generic words, no maker's name
 T=np.zeros((H,W),'u1');f=cv2.FONT_HERSHEY_DUPLEX
 def text(s,x,cv,size,flip):
  im=np.zeros((64,900),'u1');(w,q),_=cv2.getTextSize(s,f,size,2);cv2.putText(im,s,(8,44),f,size,255,2,cv2.LINE_AA);im=im[44-q-4:50,4:w+14]
  im=im[:,::-1] if flip else im[::-1]          # rows run with v, so upright text is stored upside down
  y=int(H*cv-im.shape[0]/2);x=int(x*W);T[y:y+im.shape[0],x:x+im.shape[1]]=np.maximum(T[y:y+im.shape[0],x:x+im.shape[1]],im)
 for cv,flip in((.5-.326,True),(.5+.326,False)):
  for s,x,z in(('AIRCRAFT',.03,.86),('TUBELESS',.30,.60),('REINFORCED TREAD',.52,.46),('INFLATE WITH NITROGEN',.755,.36)):text(s,x,cv,z,flip)
 L=cv2.GaussianBlur(T.astype('f4')/255,(0,0),.7);h+=.85*L;h+=side*noise(2.2,1.2,.035)
 # color, linear
 dust=np.clip(.55+.22*noise(60,9)+.15*noise(9,3),0,1);rub=np.array([.0215,.0212,.0215]);worn=np.array([.060,.058,.055]);grey=np.array([.098,.092,.084])
 crown=ss(a,.02,TREAD+.01);k=(tread*(1-groove)*np.clip(.72+.16*noise(22,3)-.25*crown,0,1))[...,None];c=rub*(1-k)+worn*k
 s=side*np.clip(.10+.30*dust*(ss(a,.15,.20)*(1-ss(a,.20,.33)))+.16*ss(a,.38,.5)*dust,0,1);c=c*(1-s[...,None]*.5)+grey*(s*.5)[...,None];c+=(.010*L*side)[...,None]
 c*=(1-.55*np.clip(groove*tread,0,1)*(1-.35*dust))[...,None];c*=(1+.05*noise(1.2,1.2))[...,None]
 r=np.clip(.70+.20*k[...,0]+.10*s+.02*noise(3,3)-.04*L,.45,.97)
 # two red slip marks from the bead towards the rim: they show if the tire has crept on the wheel
 mark=(np.abs(U-.965)<.0085)*ss(a,.425,.430)*np.clip(1+.25*noise(4,3),0,1);c=c*(1-mark[...,None])+np.array([.36,.018,.013])*mark[...,None]
 b=np.where(c<=.0031308,c*12.92,1.055*np.maximum(c,1e-6)**(1/2.4)-.055);cv2.imwrite(str(out/'Tire-Color.png'),(np.clip(b,0,1)*255+.5).astype('u1')[:,:,::-1])
 gx=(np.roll(h,-1,1)-np.roll(h,1,1))/(2*MM);gy=np.gradient(h,axis=0)/MM;n=np.dstack([-gx,-gy,np.ones_like(h)]);n/=np.linalg.norm(n,axis=2)[...,None]
 # row 0 is v=0 here. The images are stored top down, so they are turned over below
 cv2.imwrite(str(out/'Tire-Normal.png'),((n*.5+.5)*255+.5).astype('u1')[:,:,::-1]);ao=1-.55*np.clip(groove*tread,0,1);cv2.imwrite(str(out/'Tire-ORM.png'),(np.dstack([0*r,r,ao])*255+.5).astype('u1'))      # blue metal, green roughness, red occlusion
 for q in('Color','Normal','ORM'):p=str(out/f'Tire-{q}.png');i=cv2.imread(p);cv2.imwrite(p,i[::-1])
if __name__=='__main__':main(sys.argv[1])
