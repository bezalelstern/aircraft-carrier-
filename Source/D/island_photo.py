"""F03 helper, build machine only: puts a reference photo onto the 8 cm grid of an island face (island_grid.py) and finds the separate surfaces."""
import json,cv2,numpy as np
WK='/home/claude/work/';C=json.load(open(WK+'D/Scripts/cameras.json'));R=WK+'D/References/'
def lin(a):a=a[...,::-1]/255.;return np.where(a<=.04045,a/12.92,((a+.055)/1.055)**2.4)
def unroll(k,c):
 """photo c on face k: BGR image, valid mask, photo pixels per metre"""
 g=np.load(WK+f'wear/ig_{k}.npz');P=g['P'];v=g['v_'+c];q=C[c];im=cv2.imread(R+q['photo']);sc=im.shape[1]/q['w'];X=(P-np.array(q['C']))@np.array(q['R']).T
 u=(q['w']/2+q['f']*X[...,0]/X[...,2])*sc;w=(q['h']/2+q['f']*X[...,1]/X[...,2])*sc;ok=v&np.isfinite(u);o=cv2.remap(im,np.nan_to_num(u,nan=-9).astype('f'),np.nan_to_num(w,nan=-9).astype('f'),cv2.INTER_LINEAR);o[~ok]=(60,0,60);return o,ok,sc*q['f']/np.nanmedian(X[...,2])
def segs(g,ax):
 """connected flat surfaces of island steel: labels, statistics, steel mask"""
 P=g['P'];N=g['N'];K=g['K'];nm=list(g['names']);isl=K==nm.index('Haze Gray Island');d=np.nan_to_num(P[...,1-ax],nan=1e3);e=np.zeros(K.shape,bool)
 for a in(0,1):
  j=(abs(np.diff(d,axis=a))>.35)|((np.diff(N,axis=a)**2).sum(-1)>.02);s=[slice(None)]*2;s[a]=slice(1,None);e[tuple(s)]|=j
 m=(isl&~e).astype('u1');n,l,st,_=cv2.connectedComponentsWithStats(m,connectivity=4);return l,st,isl
