"""Three wear maps for CVN-78. A map holds the ratio worn / clean color, times 0.8, in sRGB. It multiplies the paint color.
Deck: measured in DVIDS 7694421 (March 2023), hidden areas filled from their surroundings.
Hull and island: streaks from streaks.json, paint mottling at the measured 4%, other effects are estimates marked 'est'."""
import json,numpy as np,cv2
from scipy.ndimage import gaussian_filter as G,map_coordinates
rng=np.random.default_rng(1978);MEAN=.8;OUT='maps/'
import os;os.makedirs(OUT,exist_ok=True)
def srgb(l):l=np.clip(l,0,1);return np.where(l<=.0031308,l*12.92,1.055*l**(1/2.4)-.055)
def save(n,R,q=90):cv2.imwrite(OUT+n,np.rint(srgb(R*MEAN)*255).astype('u1')[:,:,::-1],[cv2.IMWRITE_JPEG_QUALITY,q])
def noise(sh,sy,sx,ang=0):
 h,w=sh
 if ang:
  p=int(3*max(sy,sx))+8;a=rng.standard_normal((h,w)).astype('f');n=int(3*sx)|1;k=np.zeros((n,n),'f');c=n//2;yy,xx=np.mgrid[-c:c+1,-c:c+1];t=np.radians(ang);u=xx*np.cos(t)-yy*np.sin(t);v=xx*np.sin(t)+yy*np.cos(t);k=np.exp(-.5*((u/(sx))**2+(v/sy)**2)).astype('f');a=cv2.filter2D(a,-1,k/k.sum(),borderType=cv2.BORDER_REFLECT)
 else:a=G(rng.standard_normal((h,w)),(sy,sx),mode='wrap')
 return a/a.std()
def fill(v,ok,sig=(2,6,18,60,200)):
 """normalised blur, finest scale that has enough support"""
 out=np.zeros_like(v);done=np.zeros(ok.shape);
 for s in sig:
  w=G(ok.astype(float),s);b=np.dstack([G(np.where(ok,v[...,i],0),s) for i in range(3)])/np.maximum(w,1e-9)[...,None];t=np.clip((w-.02)/.18,0,1)*(1-done);out+=b*t[...,None];done+=t
 return out/np.maximum(done,1e-6)[...,None]
# ---------------------------------------------------------------- deck, 340 x 85 m
d=np.load('deckdata.npz');T=np.load('top.npz');M=T['M'];N=list(T['names']);Z=T['Z'];rel=np.clip(d['rel'].astype(float),.04,3);ok=d['ok'];air=d['air']|d['sh'];H,W=M.shape;r=.17
rl=rel@[.2126,.7152,.0722];cr=np.log(rel[...,0]/rel[...,2]);cr-=np.median(cr[ok]);ok&=~((cv2.dilate((d['air']|d['sh']).astype('u1'),np.ones((13,13)))>0)&(rl<.55))   # leftovers of shadows beside aircraft
ok&=cv2.dilate((abs(cr)>.42).astype('u1'),np.ones((3,3)))==0                                      # yellow gear, red lines
ghost=cv2.dilate(((rl>1.32)&ok).astype('u1'),np.ones((3,3)))>0;ok&=~ghost   # faint lines the model does not have
X=np.arange(W)*r+r/2;Y=42-np.arange(H)*r-r/2;XX,YY=np.meshgrid(X,Y)
rel0=rel.copy();_n,_l,_s,_=cv2.connectedComponentsWithStats(ok.astype('u1'),connectivity=4);ok&=np.isin(_l,[i for i in range(1,_n) if _s[i][4]>160])
ref=np.median(rel[ok],0);rel=rel/(ref/(ref@[.2126,.7152,.0722]));_y=(rel@[.2126,.7152,.0722])[...,None];rel_n=_y*(rel/_y)**.75   # typical deck becomes neutral, tint differences kept at 75%
med=np.dstack([cv2.medianBlur(np.clip(rel_n[...,i],0,2).astype('f'),3) for i in range(3)])      # removes the tie-down dots, which the model has
lo=fill(np.log(med),ok);hi=np.where(ok[...,None],np.log(med)-lo,0)
have=ok.copy()                                                                                 # borrow fine texture for hidden areas from clear deck nearby
for dy,dx in [(0,95),(0,-95),(40,60),(-40,-60),(35,-120),(-35,120),(0,210),(0,-210),(60,0),(-60,0),(0,330),(0,-330)]:
 s=np.roll(hi,(dy,dx),(0,1));so=np.roll(ok,(dy,dx),(0,1));t=so&~have;hi[t]=np.clip(s[t].mean(1,keepdims=True),-.25,.05)*.5;have|=t
deck=np.clip(np.exp(lo+np.clip(hi,-.9,.25)),.12,1.2)
def region(mask,ref,sig=(1,3,9,30)):
 o=mask&~air;q=np.log(np.clip(rel0/np.array(ref),.03,1.3));return np.clip(np.exp(fill(q,o,sig)),.06,1.2)
id_=lambda *n:np.isin(M,[N.index(q) for q in n]);flat=d['flat']
x3=np.zeros_like(flat);
def quad(x0,y0,x1,y1,w):
 """rectangle around the catapult centreline"""
 L=np.hypot(x1-x0,y1-y0);u=((XX-x0)*(x1-x0)+(YY-y0)*(y1-y0))/L;v=(-(XX-x0)*(y1-y0)+(YY-y0)*(x1-x0))/L;return (u>-1)&(u<L+1)&(abs(v)<w)
D=json.load(open('cats.json'));cat=np.zeros_like(flat)
for q in D:cat|=quad(*q,1.0)
cat&=flat;jbd=d['jbd'];buff=id_('Buff Deck')&(YY>0)
R=deck.copy()
Rc=region(cat,(1.71,1.56,1.44),(7,25,70));R[cat]=np.clip(Rc,.35,1.15)[cat]
Rj=region(cv2.erode(jbd.astype('u1'),np.ones((3,3)))>0,(1.19,.85,.59),(1,3,8));R[jbd]=Rj[jbd]
bo=buff&~air;bm=np.median(rel0[bo],0);Rb=np.clip(np.exp(fill(np.log(np.clip(rel0/bm,.2,1.6)),bo,(1,4,15,60))),.4,1.2);R[buff]=Rb[buff]
print('deck mean ratio',deck[flat].mean(0).round(2),'JBD min/median',Rj[jbd].min().round(2),np.median(Rj[jbd],0).round(2),'buff ref',bm.round(2),'measured share',round(float((ok&flat).sum()/flat.sum()),2))
HH,WW=1024,4096;yy,xx=np.mgrid[0:HH,0:WW];src=[(yy+.5)*85/HH/r-.5,(xx+.5)*340/WW/r-.5]
B=np.dstack([map_coordinates(np.log(R[...,i]),src,order=1,mode='nearest') for i in range(3)]);lum=np.exp(B)@[.2126,.7152,.0722]
xm=(xx+.5)*340/WW;ym=42-(yy+.5)*85/HH;ang=9.12;c0=np.array([73.07,9.6]) if 0 else np.array(json.load(open('wire2.json')));t=np.radians(ang)
u=(xm-c0[0])*np.cos(t)+(ym-c0[1])*np.sin(t);v=-(xm-c0[0])*np.sin(t)+(ym-c0[1])*np.cos(t)
rub=np.clip((.80-lum)/.45,0,1)*np.clip((14-abs(v))/3,0,1)*np.clip((u+48)/12,0,1)*np.clip((95-u)/25,0,1)       # inside the landing lane only
sk=noise((HH,WW),.55,34,ang);B-=(rub*np.clip(sk-.35,0,2.2)*.30)[...,None];B+=(rub*np.clip(-sk-.9,0,1.5)*.12)[...,None]
B+=(noise((HH,WW),1.1,1.1)*.022+noise((HH,WW),6,6)*.018)[...,None]
for wx,wy in json.load(open('wires.json')):                                                       # rust-brown trace under each wire, tint measured at the first wire
 a=np.exp(-.5*((xm-wx-(ym-wy)*-np.tan(t))/.28)**2)*np.clip((13-abs(ym-wy))/3,0,1);B+=a[...,None]*np.log([.80,.66,.56])
save('Wear_Deck.jpg',np.clip(np.exp(B),.05,1.25),88);np.save('deck_ratio.npy',np.exp(B).astype('f'))
# ---------------------------------------------------------------- streaks
S=json.load(open('streaks.json'));RUST=np.array([.98,.43,.20]);DIRT=np.array([.52,.47,.42])
def streak(B,x0,ztop,L,w,al,col,px,pz,zt,x_left):
 """one run-down mark: sharp start, thinning tail, broken into filaments"""
 H,W=B.shape[:2];cx=(x0-x_left)/px;i0=(zt-ztop)/pz;n=max(3,L/pz);h=max(.6,w/px/2);a0,a1=int(max(0,cx-4*h-2)),int(min(W,cx+4*h+3));b0,b1=int(max(0,i0-1)),int(min(H,i0+n*1.25+2))
 if a1<=a0 or b1<=b0:return
 yy,xx=np.mgrid[b0:b1,a0:a1].astype(float);s=np.clip((yy-i0)/n,0,1.25);wob=np.interp(yy[:,0],np.linspace(b0,b1,7),rng.normal(0,.35*h,7))[:,None];g=np.exp(-.5*((xx-cx-wob*s)/(h*(1-.45*np.clip(s,0,1))))**2)
 fil=np.clip(1+.45*G(rng.standard_normal(xx.shape),(max(2,n/6),.55))*4,.35,1.5);A=al*g*fil*np.clip((yy-i0+1)/2,0,1)*np.clip(1.25-s,0,1)**.8;A=np.clip(A,0,.85)[...,None];B[b0:b1,a0:a1]=B[b0:b1,a0:a1]*(1-A)+col*A
def alpha(k,s):
 """mix that gives the measured log change of red/blue (rust) or brightness (grime)"""
 a=np.linspace(0,.85,400)
 f=np.log((1-a+a*RUST[0])/(1-a+a*RUST[2])) if k=='rust' else -np.log(1-a+a*DIRT[1]);return float(np.interp(s,f,a))
def put(B,face,px,pz,zt,xl,flip=1):
 for q in S:
  if q['face']==face and not(q['kind']=='grime' and q['strength']>.6):streak(B,q['a'],q['top'],q['top']-q['bottom'],q['width'],alpha(q['kind'],q['strength']),RUST if q['kind']=='rust' else DIRT,px,pz,zt,xl)
def paint(h,w,px,pz):
 """clean paint: measured 4% variation at about 1 m, slightly longer than tall, plus faint rain lines (est)"""
 return np.repeat(np.exp(.026*noise((h,w),.8/pz,1.6/px)+.022*noise((h,w),.25/pz,.35/px)+.014*noise((h,w),2.2/pz,.12/px))[...,None],3,2)
# ---------------------------------------------------------------- hull atlas 4096 x 1024
A=np.ones((1024,4096,3));px,pz=340/4096,20/256
OUTLET=dict(stbd=[58.4,80.8,93,126.8,159.2,182,212.4,236,254,272,291,302.6,308.4],port=[8.4,21.6,78.6,100,127.6,154.2,178,205,232,256.4,273.6,293.6,307.6])
z=20-(np.arange(256)+.5)*pz
for face,row in(('stbd',0),('port',256)):
 B=paint(256,4096,px,pz);zz=z[:,None,None];wv=2.3+.12*G(rng.standard_normal(4096),40)[None,:,None]*20
 salt=np.exp(-.5*((zz-wv-.55)/.45)**2)*np.clip(1+.6*noise((256,4096),3,9)[...,None],0,2)*.10;B=B*(1-salt)+np.array([1.22,1.2,1.14])*salt                               # dried salt above the boot-top, est
 scum=np.clip((1.0-zz)/1.6,0,1)*np.clip(.75+.5*noise((256,4096),2,14)[...,None],0,1.4)*.42;B=B*(1-scum)+np.array([2.0,2.2,1.35])*scum*1.0                                 # growth and salt on the black band, est
 put(B,face,px,pz,20,0)
 for x in OUTLET[face]:                                                                                                                        # overboard discharges: position measured, stain est
  streak(B,x,4.55 if face=='port' else 3.6,1.9,.42,.22,DIRT,px,pz,20,0);streak(B,x+.1,4.4 if face=='port' else 3.45,1.3,.16,.20,RUST,px,pz,20,0)
 LG=[(92.5,1.),(168.2,1.)] if face=='stbd' else [(49.6,.5)]                                                          # rusted aft lift guides and sills: seen to starboard in 7694412, port at half strength est
 xs=(np.arange(4096)+.5)*px
 for xg,k in LG:
  n1=np.clip(1+.55*noise((256,4096),7,1.2),.1,1.8);n2=np.clip(1+.5*noise((256,4096),1.5,5),.1,1.8);a=np.exp(-.5*((xs-xg)/.42)**4)[None]*np.clip((17.8-z)/6,.25,1)[:,None]*((z<18)&(z>4.6))[:,None]*.55*n1
  a+=np.exp(-.5*((xs-xg+1.3)/.9)**2)[None]*np.exp(-.5*((z-8.0)/.75)**2)[:,None]*.5*n2+((xs>xg)&(xs<xg+23.8))[None]*np.exp(-.5*((z-6.55)/.2)**2)[:,None]*.8*n2+((xs>xg)&(xs<xg+23.8))[None]*np.clip((8.4-z)/.3,0,1)[:,None]*np.clip((z-6.4)/.3,0,1)[:,None]*np.clip(.16+.16*noise((256,4096),6,1.6),0,.6)+np.exp(-.5*((xs-xg-23.2)/.5)**4)[None]*np.exp(-.5*((z-6.0)/1.0)**4)[:,None]*.6*n1
  a=np.clip(a*k,0,.8)[...,None];B=B*(1-a)+RUST*a
  for d in rng.uniform(.8,8,11):streak(B,xg+d,8.35,rng.uniform(.8,1.9),rng.uniform(.12,.35),k*rng.uniform(.3,.65),RUST,px,pz,20,0)
  for d in(-2.9,.6,1.7,2.8):streak(B,xg+d,5.2,rng.uniform(1.6,2.8),rng.uniform(.18,.4),k*rng.uniform(.25,.5),RUST,px,pz,20,0)
 A[row:row+256]=B
B=paint(512,2048,88/2048,24/512);put(B,'stern',88/2048,24/512,24,-42);A[512:1024,:2048]=B            # transom, y -42..46, z 0..24
A[512:1024,2048:]=paint(512,2048,.08,.08);save('Wear_Hull.jpg',np.clip(A,.05,1.25),90)
# ---------------------------------------------------------------- island atlas 2048 x 2048, cells 1024 x 682, z 20..48
A=np.ones((2048,2048,3));cell=dict(isl_s=(0,0,58,38),isl_p=(0,1,58,38),isl_f=(1,0,-46,38),isl_a=(1,1,-46,38));pz=28/682
z=48-(np.arange(682)+.5)*pz
for f,(i,j,x0,w) in cell.items():
 px=w/1024;B=paint(682,1024,px,pz);up=1/(1+np.exp(-(z-30.8)/.5))[:,None,None]                           # sunlit faces in 7694413, balanced on the white round-down: island paint is warmer than the hull
 B*=np.array([1.095,.993,.965])*(1-up)+np.array([1.105,.985,1.005])*up
 for _ in range(7):                                                                                          # touch-up patches, est
  w2,h2=rng.uniform(.8,2.6),rng.uniform(.5,1.6);a,b=rng.uniform(x0+3,x0+w-5),rng.uniform(22,45);m=np.zeros((682,1024));m[int((48-b-h2)/pz):int((48-b)/pz),int((a-x0)/px):int((a+w2-x0)/px)]=1;m=np.clip(G(m,1.2)+.12*noise(m.shape,2,2)*(G(m,3)>.2)*(G(m,3)<.8),0,1)[...,None];B*=1-m*np.array([.075,.05,.03])
 put(B,f,px,pz,48,x0)
 if f in('isl_f','isl_s'):                                                                                  # few usable pixels in 2023: light rust at panel feet, est from the measured faces
  for _ in range(9):streak(B,rng.uniform(x0+6,x0+w-8),rng.choice([30.6,41.3,36.1])+rng.uniform(-.3,.3),rng.uniform(.6,1.8),rng.uniform(.1,.25),rng.uniform(.12,.3),RUST,px,pz,48,x0)
 A[i*682:i*682+682,j*1024:j*1024+1024]=B
A[1364:]=paint(684,2048,.04,.04);save('Wear_Island.jpg',np.clip(A,.05,1.25),90)
for n in('Deck','Hull','Island'):print(n,os.path.getsize(OUT+f'Wear_{n}.jpg')//1024,'KB')
