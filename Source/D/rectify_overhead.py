import sys,json,numpy as np,cv2
from rect2 import C
def top(cam,x0,x1,y0,y1,z,s):
 c=C[cam];W,H=int(abs(x1-x0)*s),int(abs(y1-y0)*s);X,Y=np.meshgrid(np.linspace(x0,x1,W),np.linspace(y0,y1,H));P=np.stack((X,Y,np.full_like(X,z)),-1).reshape(-1,3);q=(P-c['C'])@np.array(c['R']).T;u=(c['w']/2+c['f']*q[:,0]/q[:,2]).reshape(H,W).astype('f');v=(c['h']/2+c['f']*q[:,1]/q[:,2]).reshape(H,W).astype('f');return cv2.remap(cv2.imread('/home/claude/work/D/References/'+c['photo']),u,v,cv2.INTER_CUBIC)
out,cam=sys.argv[1:3];R=[]
for a in sys.argv[3:]:
 x0,x1,y0,y1,z,s=map(float,a.split(','));im=top(cam,x0,x1,y0,y1,z,s)
 for x in np.arange(np.ceil(min(x0,x1)/5)*5,max(x0,x1),5):p=int(abs(x-x0)*s);cv2.line(im,(p,0),(p,8),(0,0,255),2);cv2.putText(im,str(int(x)),(p+2,20),0,.45,(0,0,255),1)
 for y in np.arange(np.ceil(min(y0,y1)/5)*5,max(y0,y1),5):p=int(abs(y-y0)*s);cv2.line(im,(0,p),(8,p),(0,255,255),2);cv2.putText(im,str(int(y)),(10,p+4),0,.4,(0,255,255),1)
 R.append(im)
w=max(r.shape[1] for r in R);cv2.imwrite(out,np.vstack([cv2.copyMakeBorder(r,0,6,0,w-r.shape[1],cv2.BORDER_CONSTANT,value=(255,255,255)) for r in R]),[1,92])
