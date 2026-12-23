import sys,numpy as np,cv2,json
sys.path.insert(0,'.');from rect import proj,C,R
def side(k,c):
 g=np.load(f'g_{k}.npz');P=g['P'].astype(float);x,y=proj(c,np.nan_to_num(P));im=cv2.imread(R+C[c]['photo']);s=im.shape[1]/C[c]['w'];o=cv2.remap(im,(x*s).astype('f'),(y*s).astype('f'),cv2.INTER_AREA if 0 else cv2.INTER_CUBIC)
 o[~g['v_'+c]|np.isnan(P[...,0])]=(60,0,60);return o,g
if __name__=='__main__':
 for k,cs in dict(stbd=['H_starboard','I_17','I_412'],port=['H_port','S_stern413'],stern=['S_stern18','S_stern413']).items():
  for c in cs:cv2.imwrite(f's_{k}_{c}.png',side(k,c)[0])
 def strip(L,out,f=1):
  W=max(a.shape[1] for a in L);cv2.imwrite(out,cv2.resize(np.vstack([np.pad(a,((4,4),(0,W-a.shape[1]),(0,0))) for a in L]),None,fx=f,fy=f,interpolation=cv2.INTER_CUBIC))
 S=[cv2.imread(f's_stbd_{c}.png') for c in['H_starboard','I_17','I_412']];Q=[cv2.imread(f's_port_{c}.png') for c in['H_port','S_stern413']]
 # photo x reversed views are fine: grid runs stern to bow
 strip([a[:,i:i+565] for i in(0,565,1130) for a in S],'st.png',3);strip([a[:,i:i+565] for i in(0,565,1130) for a in Q],'po.png',3)
 strip([cv2.imread(f's_stern_{c}.png') for c in['S_stern18','S_stern413']],'sr.png',1.5)
