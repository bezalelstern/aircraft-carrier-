import numpy as np,cv2,sys
sys.path.insert(0,'.');from rect import rect
def lin(c):c=c/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
t=np.load('top.npz');Z=t['Z'];M=t['M'];N=list(t['names']);r=.17;H,W=Z.shape
g_x=np.arange(W)*r+r/2;g_y=42-np.arange(H)*r-r/2;XX,YY=np.meshgrid(g_x,g_y);from rect import proj,C,R as RF
ZZ=np.where(M==N.index('Buff Deck'),Z,20.);px,py=proj('H_deck',np.dstack((XX,YY,ZZ)));_s=cv2.imread(RF+C['H_deck']['photo']);_k=_s.shape[1]/C['H_deck']['w'];im=cv2.remap(_s,(px*_k).astype('f'),(py*_k).astype('f'),cv2.INTER_CUBIC);L=lin(im[:,:,::-1].astype(float));lum=L@[.2126,.7152,.0722]
flat=abs(Z-20)<.06;is_=lambda *n:np.isin(M,[N.index(q) for q in n if q in N])
deck=flat&is_('Non-Skid','Dark Interior','Bare Steel','Haze Gray');mark=flat&is_('Marking White','Marking Gray','Marking Yellow','Marking Red');jbd=flat&is_('Blast Deflector')
D=np.array([.254,.27,.337]);rel=L/D;rl=rel@[.2126,.7152,.0722]
near=cv2.dilate((mark|jbd|~flat).astype('u1'),np.ones((5,5)))>0
bright=(rl>1.75)&~cv2.dilate(mark.astype('u1'),np.ones((9,9))).astype(bool)&flat
# drop specks, keep things bigger than 0.6 m2, then grow
n,lb,st,_=cv2.connectedComponentsWithStats(bright.astype('u1'),connectivity=8);big=np.isin(lb,[i for i in range(1,n) if st[i][4]>30])
big=cv2.morphologyEx(big.astype('u1'),cv2.MORPH_CLOSE,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(15,15)))
air=cv2.dilate(big,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(11,11)))>0
# cast shadows: strongly blue and dark, connected to an aircraft or structure
sh=(rl<.34)&(L[...,2]/np.maximum(L[...,0],1e-4)>1.95)&flat;hold=air|~flat;n,lb,st,_=cv2.connectedComponentsWithStats((sh|hold).astype('u1'),connectivity=8)
sh=cv2.dilate(cv2.morphologyEx(sh.astype('u1'),cv2.MORPH_OPEN,np.ones((2,2))),np.ones((7,7)))>0
ok=deck&~near&~air&~sh
np.savez_compressed('deckdata.npz',rel=rel.astype('f'),ok=ok,flat=flat,mark=mark,jbd=jbd,air=air,sh=sh);print('usable deck',round(ok.sum()/deck.sum(),2),'median rel',np.median(rel[ok],0).round(2),np.percentile(rl[ok],[2,10,25,50,75,90,98]).round(2))
v=(np.clip(rel*D/.6,0,1)**(1/2.2)*255).astype('u1')[:,:,::-1].copy();v[~ok]=(v[~ok]*.25+np.array([90,0,90])).astype('u1');v=cv2.resize(v,None,fx=1.8,fy=1.8);cv2.imwrite('dm.png',np.vstack((v[:,:1800],v[:,1800:])))
