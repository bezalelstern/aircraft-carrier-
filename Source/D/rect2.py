import sys,json,numpy as np,cv2
from PIL import Image,ImageDraw
C=json.load(open('/home/claude/work/D/Scripts/cameras.json'))
def rect(cam,x0,x1,z0,z1,y,s,flip,dx=0,dz=0):
 c=C[cam];W,H=int(abs(x1-x0)*s),int((z1-z0)*s);X,Z=np.meshgrid(np.linspace(x0,x1,W),np.linspace(z1,z0,H));P=np.stack((X+dx,np.full_like(X,y),Z+dz),-1).reshape(-1,3);q=(P-c['C'])@np.array(c['R']).T;u=(c['w']/2+c['f']*q[:,0]/q[:,2]).reshape(H,W).astype('f');v=(c['h']/2+c['f']*q[:,1]/q[:,2]).reshape(H,W).astype('f')
 im=cv2.imread('/home/claude/work/D/References/'+c['photo']);return cv2.remap(im,u,v,cv2.INTER_CUBIC)
def grid(im,x0,x1,z0,z1,s):
 for i,x in enumerate(np.arange(np.ceil(min(x0,x1)/5)*5,max(x0,x1),5)):
  p=int(abs(x-x0)*s);cv2.line(im,(p,0),(p,8),(0,0,255),2);cv2.putText(im,str(int(x)),(p+2,20),0,.45,(0,0,255),1)
 for z in range(int(z0)+1,int(z1)+1,2):cv2.line(im,(0,int((z1-z)*s)),(8,int((z1-z)*s)),(0,0,255),2);cv2.putText(im,str(z),(10,int((z1-z)*s)+4),0,.4,(0,0,255),1)
 return im
if __name__=='__main__':
 out=sys.argv[1];R=[]
 for a in sys.argv[2:]:
  cam,b=a.split(';');x0,x1,z0,z1,y,s=map(float,b.split(','));R.append(grid(rect(cam,x0,x1,z0,z1,y,s,0),x0,x1,z0,z1,s))
 w=max(r.shape[1] for r in R);R=[cv2.copyMakeBorder(r,0,6,0,w-r.shape[1],cv2.BORDER_CONSTANT,value=(255,255,255)) for r in R];cv2.imwrite(out,np.vstack(R),[1,92])
