import json,numpy as np,cv2
H='/home/claude/work/D/';cams=json.load(open(H+'Scripts/cameras.json'));B=json.load(open('boxes.json'))
VIEWS=['I_18','I_38','I_0','I_412','I_413','I_17']
BOT={'I_18':.88,'I_17':.82,'I_0':.93,'I_38':.95,'I_412':.93,'I_413':.93}
def seg(c,thr=None):
 x0,y0,x1,y1=B[c];im=cv2.imread(H+'References/'+cams[c]['photo'])
 pad=int((x1-x0)*.15);X0,X1=max(0,x0-pad),min(im.shape[1],x1+pad);a=im[y0:y1,X0:X1]
 s=600/(y1-y0);a=cv2.resize(a,None,fx=s,fy=s,interpolation=cv2.INTER_AREA if s<1 else cv2.INTER_CUBIC);L=cv2.cvtColor(cv2.GaussianBlur(a,(3,3),0),cv2.COLOR_BGR2LAB).astype(np.float32)
 w=max(8,int(a.shape[1]*.06));l=np.median(L[:,:w],1);r=np.median(L[:,-w:],1);k=9
 f=lambda v:np.stack([cv2.blur(v[:,i:i+1],(1,k))[:,0] for i in range(3)],1)
 l,r=f(l),f(r);t=np.linspace(0,1,a.shape[1])[None,:,None];bg=l[:,None]*(1-t)+r[:,None]*t
 nl=np.concatenate([L[:,:w]-l[:,None],L[:,-w:]-r[:,None]],1);sd=np.sqrt((nl**2).mean(1));sd=np.maximum(cv2.blur(sd,(1,25)),3.0)
 d=np.abs(L-bg)/sd[:,None];d=np.sqrt((d**2).sum(2));m=(d>(thr or (9 if c=='I_0' else 6.5))).astype(np.uint8)
 hsv=cv2.cvtColor(a,cv2.COLOR_BGR2HSV);ig=((hsv[...,1]>125)&(hsv[...,2]>70)&((hsv[...,0]<35)|(hsv[...,0]>160))).astype(np.uint8);ig=cv2.dilate(cv2.morphologyEx(ig,cv2.MORPH_OPEN,np.ones((3,3))),np.ones((25,25)))
 m=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((5,5),np.uint8))
 n,lab,st,_=cv2.connectedComponentsWithStats(m)
 for i in range(1,n):
  if st[i,4]<250:m[lab==i]=0
 inv=1-m;n,lab,st,_=cv2.connectedComponentsWithStats(inv)
 for i in range(1,n):
  if st[i,4]<1500:m[lab==i]=1
 core=cv2.erode(m,np.ones((5,5),np.uint8));wide=cv2.dilate(m,np.ones((21,21),np.uint8))
 g=np.full(m.shape,cv2.GC_PR_BGD,np.uint8);g[m>0]=cv2.GC_PR_FGD;g[(core>0)&(d>14)]=cv2.GC_FGD;g[wide==0]=cv2.GC_BGD;g[ig>0]=cv2.GC_PR_BGD;y0_=int(m.shape[0]*BOT[c])
 cv2.setRNGSeed(1);cv2.grabCut(a[:y0_].copy(),(q:=g[:y0_].copy()),None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK);m[:y0_]=((q==1)|(q==3)).astype(np.uint8)
 inv=1-m;n,lab,st,_=cv2.connectedComponentsWithStats(inv)
 for i in range(1,n):
  if st[i,4]<120:m[lab==i]=1
 m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8));n,lab,st,_=cv2.connectedComponentsWithStats(m)
 for i in range(1,n):
  if st[i,4]<400:m[lab==i]=0
 ig[int(ig.shape[0]*BOT[c]):]=1
 return a,m,ig,(X0,y0,X1,y1),s
if __name__=='__main__':
 R=np.zeros((2*430,4*480,3),np.uint8)
 for i,c in enumerate(VIEWS):
  a,m,ig,b,s=seg(c);v=a.copy();v[m==0]=v[m==0]//3+np.array([90,0,60],np.uint8);v[ig>0]=v[ig>0]//2+np.array([0,60,60],np.uint8);k=min(478/v.shape[1],428/v.shape[0]);v=cv2.resize(v,None,fx=k,fy=k);y,x=(i//4)*430,(i%4)*480;R[y:y+v.shape[0],x:x+v.shape[1]]=v;print(c,b,round(s,2),m.mean().round(3))
 cv2.imwrite('seg.png',R)
