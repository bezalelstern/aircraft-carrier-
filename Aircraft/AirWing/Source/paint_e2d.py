"""W02 paint of the E-2D: wear, panel lines, walkways and squadron colours. usage: paint_e2d.py SPREAD.npz IN_TEXTURE_DIR OUT_DIR
The colour scheme is invented. It is not a copy of a real aircraft."""
import sys,json;from weather import *;from PIL import Image
z=np.load(sys.argv[1]);src,out=map(Path,sys.argv[2:4]);out.mkdir(parents=True,exist_ok=True);S=4096;NAVY=(20,36,74);GOLD=(206,152,42);RED=(150,22,26);WHITE=(214,214,208)
im=lambda n:np.asarray(Image.open(src/f'{n}.jpg').convert('RGB')).astype('f4').copy()
sw={}
for mat in('E2D_Airframe','E2D_Dome_Tail_Gear'):
    s=z['m']==mat;P,N,I=raster(z['v'],z['t'][s],z['uv'][s],S);cov=I>=0;x,y,zz=P[...,0],P[...,1],P[...,2];ay=abs(y);c=im(mat+'_BaseColor');orm=im(mat+'_ORM');orm=cv2.resize(orm,(S,S),interpolation=cv2.INTER_LINEAR);lum=c.max(2);sat=c.max(2)-c.min(2);gray=cov&(lum>150)&(sat<34);G=cv2.GaussianBlur(gray.astype('f4'),(0,0),1.2)
    prop=(x>3.45)&(ay>1.1)&(ay<5.4)&cov;pr=np.hypot(ay-3.205,zz-2.765);dome=cov&(zz>4.76)&(np.hypot(x+1.70,y)<3.72);dr=np.hypot(x+1.70,y);wing=cov&(zz>2.60)&(zz<3.45)&(x<2.0)&(x>-3.2)&(ay>1.05);nac=cov&(ay>2.3)&(ay<4.1)&(zz>.95)&(zz<3.05)&(x>-2.2)&(x<3.6);fus=cov&(ay<1.12)&(zz>.55)&(zz<3.3);gear=cov&(zz<1.0)&((ay>2.6)|((x>5.4)&(ay<.5)))
    # ---- colours first, wear comes on top
    c*=np.array([.80,.825,.855])
    if mat.endswith('Gear'):
        up=N[...,2]>0;a=np.arctan2(y,x+1.70)
        band=lambda r0,r1:np.clip((dr-r0)/.006,0,1)*np.clip((r1-dr)/.006,0,1)*dome
        c=over(c,band(2.98,3.42),NAVY);c=over(c,band(2.86,2.93),GOLD);c=over(c,band(3.46,3.50),GOLD)
        def star(n,R,r,ph):      # n pointed star as a signed test in polar form
            u=abs(((a/(2*np.pi)*n+ph)%1)*2-1);th=u*np.pi/n;X=dr*np.cos(np.pi/n-th);Y=dr*np.sin(np.pi/n-th);bx,by=r,0.;px,py=R*np.cos(np.pi/n),R*np.sin(np.pi/n);return np.clip((((px-bx)*(Y-by)-(py-by)*(X-bx))/np.hypot(px-bx,py-by))/.006,0,1)
        st=dome&up;c=over(c,star(4,2.05,.52,.5)*st,GOLD);c=over(c,star(4,2.55,.60,0.)*st,NAVY);c=over(c,np.clip((.40-dr)/.006,0,1)*st,WHITE);c=over(c,np.clip((.30-dr)/.006,0,1)*st,NAVY)
        blue=cov&(c[...,2]>c[...,0]*1.5)&(zz>1.6)&(x<-6.2)&(zz<5.4);c=np.where(blue[...,None],c*.55+np.array(NAVY)*.45,c)
        fin=cov&(x<-6.7)&(abs(N[...,1])>.7)&(ay>3.2);g_=np.clip(1-abs(zz-4.80)/.035,0,1)*fin;c=over(c,g_,GOLD);g_=np.clip(1-abs(zz-2.18)/.035,0,1)*fin;c=over(c,g_,GOLD)
    else:
        # stripe along the fuselage: wide behind the cockpit, narrower and lower at the tail
        c0=np.interp(x,[-8.6,-6.5,5.0],[2.52,2.50,2.46]);h=np.interp(x,[-8.6,-6.0,4.4,5.3],[.05,.10,.10,.0]);side=fus&(abs(N[...,1])>.25)&(x>-8.4)&(x<5.3);d=abs(zz-c0);c=over(c,np.clip((h-d)/.004,0,1)*side,NAVY);c=over(c,np.clip((.016-abs(zz-(c0-h-.035)))/.004,0,1)*side*(x<4.9),GOLD)
        # nacelle: blue lip behind the propeller and a thin gold line
        c=over(c,np.clip((x-3.02)/.005,0,1)*np.clip((3.30-x)/.005,0,1)*nac*(lum>60),NAVY);c=over(c,np.clip(1-abs(x-2.96)/.018,0,1)*nac*(lum>60),GOLD)
        # dark walkway on the inner wing and the back of the fuselage
        wk=wing&(N[...,2]>.6)&(ay>1.25)&(ay<2.35)&(x>-1.0)&(x<.95);ed=wk&((abs(ay-1.25)<.02)|(abs(ay-2.35)<.02)|(abs(x+1.0)<.02)|(abs(x-.95)<.02));c=over(c,wk*.75,(112,117,120));c=over(c,ed*1.,(40,42,44))
    c=over(c,((pr<.40)&prop)*.9,NAVY);c=over(c,np.clip(1-abs(pr-.30)/.02,0,1)*prop*.95,GOLD);c=over(c,((pr>1.60)&(pr<1.74)&prop)*.95,RED)
    # ---- panel lines and rivets on painted metal
    L=np.zeros((S,S),'f4');HA=L.copy()
    def add(cc,at,mask,w=.0045):
        global L,HA
        l,h=lines(cc,at,w,.035);L=np.maximum(L,l*mask);HA=np.maximum(HA,h*mask)
    add(x,[-8.3,-7.55,-6.8,-6.05,-5.2,-4.35,-3.5,-2.6,-1.75,-.9,0,.95,1.85,2.8,3.7,4.6,5.5,6.35,7.2],fus);add(np.arctan2(zz-1.95,ay),[-1.25,-.72,-.18,.52,1.02],fus&(abs(N[...,0])<.5));add(x,[-1.55,-.85,-.1,.6,1.35,2.1,2.8],nac);add(np.arctan2(zz-2.0,ay-3.2),[-2.6,-1.9,-1.2,-.4,.4,1.2],nac&(abs(N[...,0])<.5))
    le=np.interp(ay,[1,3.8,12.2],[1.55,1.54,.51]);te=np.interp(ay,[1,3.8,12.2],[-1.6,-1.6,-.89]);ch=(le-x)/(le-te);add(ay,[1.9,2.7,4.6,5.5,6.45,7.4,8.35,9.3,10.25,11.2],wing);add(ch*3.,[.10*3,.24*3,.42*3,.60*3,.74*3],wing)
    skin=(fus|nac|wing)&gray
    c=mul(c,L*skin*.55);c=mul(c,HA*skin*(.05+.14*noise(P,(1.3,1.3,1.3),2,1)),(.72,.66,.58))
    # ---- wear
    m1=noise(P,(.8,.8,.8),4,2);m2=noise(P,(3.2,3.2,3.2),3,3);c=c*(1+(m1-.5)[...,None]*.20*G[...,None]*np.array([1,1,.94])+((m2-.5)*.07*G)[...,None])
    pt=noise(P,(1.1,1.1,1.1),1,9);c=np.where((gray&(pt>.80))[...,None],c*np.array([1.045,1.045,1.04]),c)      # touched up paint
    sd=1-ss(abs(N[...,2]),.55,.9);dn=noise(P,(7.5,7.5,.55),3,4);c=mul(c,ss(dn,.55,.92)*sd*G*.46,(.62,.55,.46))      # water stains run down the sides
    fl=noise(P,(.42,6.5,2.2),3,5);c=mul(c,ss(fl,.54,.92)*(1-sd)*G*.42,(.60,.54,.46))      # streaks along the airflow on wings and belly
    belly=ss(1.25-zz,0,.6)*fus;c=mul(c,belly*(.18+.42*fl)*G,(.45,.38,.30));foot=((zz>2.85)&(N[...,2]>.6)&(ay<2.6)&(x>-3.5)&(x<2.5)&(dome==0));c=mul(c,foot*ss(m2,.35,.9)*.30*G,(.55,.5,.44))
    # exhaust soot: rear of the nacelles, flaps and the lower wing behind them
    so=np.exp(-((ay-3.45)/.62)**2)*ss(.2-x,0,1.9)*(zz<3.3)*(zz>1.2)*(x>-3.4);so=so*(.55+.75*noise(P,(.7,6,6),3,6));c=mul(c,np.clip(so*.85,0,.8)*cov*(zz<3.35),(.22,.20,.18))
    c=mul(c,gear*(.22+.55*noise(P,(5,5,3),3,7)),(.50,.42,.32))
    dg=ss(noise(P,(.5,.5,.5),3,8),.45,.85)*dome;c=mul(c,dg*.13,(.72,.68,.6));c=mul(c,dome*ss(noise(P,(.35,5,1),3,11),.6,.95)*.13,(.6,.55,.48))
    m4=noise(P,(9.,9.,9.),3,12);ew=cov&(ch<.045)&wing;c=np.where((ew&(m4>.80))[...,None],c*.6+np.array([120,120,118])*.4,c)      # paint worn off the leading edge
    orm[...,1]=np.clip(np.where(gray,np.clip(orm[...,1],95,150)+45*ss(dn,.5,.95)*sd+35*ss(fl,.5,.95)*(1-sd),orm[...,1]),0,255)
    # ---- flat colours for lettering and the fold mechanism, in unused space
    if mat.endswith('Gear'):
        free=~nd.binary_dilation(cov,iterations=10);old=np.asarray(Image.open(src/f'{mat}_BaseColor.jpg').convert('RGB'));B=36;q=np.argwhere(np.lib.stride_tricks.sliding_window_view(free[::8,::8],(6,6)).all((2,3)))*8;q=q[(q[:,0]>220)];used=[]
        for n,(col,ro,me) in dict(ribwhite=((186,187,180),120,0),steel=((128,130,134),95,190),hose=((30,30,32),150,0),yellow=((196,150,30),130,0),fnavy=(NAVY,110,0),fgold=(GOLD,110,40),fred=(RED,120,0),pit=((66,66,62),170,0),brass=((150,118,60),100,160),primer=((122,128,84),150,0)).items():
            p=next(p for p in q if all(abs(p-u).max()>56 for u in used));used.append(p);a,b=p+4;c[a:a+B,b:b+B]=col;orm[a:a+B,b:b+B]=(255,ro,me);sw[n]=((b+B/2)/S,1-(a+B/2)/S)
    Image.fromarray(np.clip(c,0,255).astype('u1')).save(out/f'{mat}_BaseColor.jpg',quality=91,subsampling=0);Image.fromarray(np.clip(cv2.resize(orm,(2048,2048),interpolation=cv2.INTER_AREA),0,255).astype('u1')).save(out/f'{mat}_ORM.jpg',quality=88,subsampling=0);print(mat,'done')
for f in src.glob('*'):
    if not (out/f.name).exists():(out/f.name).write_bytes(f.read_bytes())
json.dump(sw,open(out/'swatches.json','w'));print(sw)
