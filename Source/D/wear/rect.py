import json,numpy as np,cv2,sys
C=json.load(open('/home/claude/work/D/Scripts/cameras.json'));R='/home/claude/work/D/References/'
def proj(cam,P):
 c=C[cam];q=(P-np.array(c['C']))@np.array(c['R']).T;return c['f']*q[...,0]/q[...,2]+c['w']/2,c['f']*q[...,1]/q[...,2]+c['h']/2
def rect(cam,origin,u,v,w,h,res):
 """orthographic view of a plane: origin + s*u + t*v, res metres per pixel"""
 c=C[cam];im=cv2.imread(R+c['photo']);s=np.arange(0,w,res);t=np.arange(0,h,res);S,T=np.meshgrid(s,t);P=np.array(origin)+S[...,None]*np.array(u)+T[...,None]*np.array(v);x,y=proj(cam,P);k=im.shape[1]/c['w'];return cv2.remap(im,(x*k).astype('f'),(y*k).astype('f'),cv2.INTER_CUBIC)
if __name__=='__main__':
 d=rect('H_deck',(0,42,20),(1,0,0),(0,-1,0),340,82,.17);cv2.imwrite('deck.png',d);print(d.shape)
 cv2.imwrite('deck_a.png',cv2.resize(d[:,:1000],None,fx=1.8,fy=1.8,interpolation=cv2.INTER_CUBIC));cv2.imwrite('deck_b.png',cv2.resize(d[:,1000:],None,fx=1.8,fy=1.8,interpolation=cv2.INTER_CUBIC))
