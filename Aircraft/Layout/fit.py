import numpy as np,cv2,json,math
C=json.load(open('/home/claude/work/D/Scripts/cameras.json'))['H_deck'];S=16;X0,X1,Y0,Y1,Z=-4,340,46,-46,22.0
W,H=int((X1-X0)*S),int((Y0-Y1)*S);X,Y=np.meshgrid(np.linspace(X0,X1,W),np.linspace(Y0,Y1,H));P=np.stack((X,Y,np.full_like(X,Z)),-1).reshape(-1,3);q=(P-C['C'])@np.array(C['R']).T
u=(C['w']/2+C['f']*q[:,0]/q[:,2]).reshape(H,W).astype('f');v=(C['h']/2+C['f']*q[:,1]/q[:,2]).reshape(H,W).astype('f');im=cv2.remap(cv2.imread('/home/claude/work/D/References/'+C['photo']),u,v,cv2.INTER_CUBIC);cv2.imwrite('photo.png',im)
T=np.load('jet.npz')
def outline(tag,r=.02):
 t=T[tag][:,:,:2];g=np.zeros((800,1000),np.uint8);cv2.fillPoly
 for a in np.round((t+[8,8])/r).astype(np.int32):cv2.fillConvexPoly(g,a,255)
 c=max(cv2.findContours(g,0,cv2.CHAIN_APPROX_NONE)[0],key=cv2.contourArea);c=cv2.approxPolyDP(c,2.5,True)[:,0]*r-8;return c
O={k:outline(k) for k in('folded','spread')};print({k:len(v) for k,v in O.items()});json.dump({k:np.round(v,2).tolist() for k,v in O.items()},open('outline.json','w'))
fa,fb,fc=0,112,222
J=[('A1',fa,312,497,45,517),('A2',fa,200,612,478,547),('A3',fa,330,708,38,727),('A4',fa,243,832,528,810),('A5',fa,367,935,80,965),('B1',fa,318,1000,322,1255),('B2',fa,490,1005,496,1255),('C1',fa,886,405,878,148),('C2',fa,1080,322,1092,75),('C3',fa,1203,270,1375,75),('D1',fa,1757,910,1757,1172),
('E1',fb,160,780,385,920),('E2',fb,388,735,600,888),('E3',fb,598,695,795,870),('E4',fb,768,665,975,825),('D2',fb,178,1068,178,1325),('D3',fb,365,995,405,1250),('D4',fb,565,980,570,1238),('D5',fb,788,1068,795,1328),('D6',fb,1573,935,1573,1200),('D7',fb,1745,1068,1752,1335),('D8',fc,150,1030,172,1290),
('F1',fc,68,722,265,535),('F2',fc,298,648,540,520),('F3',fc,585,625,808,478),('F4',fc,832,612,1060,465),('F5',fc,1080,585,1328,472),('F6',fc,1322,605,1575,510),('G1',fc,912,705,1195,702),
('H1',fc,293,820,500,995),('H2',fc,525,845,765,965),('H3',fc,762,822,1015,925),('H4',fc,1015,818,1270,908),('H5',fc,1270,787,1525,885)]
L=cv2.cvtColor(im,cv2.COLOR_BGR2LAB)[...,0].astype('f');L=cv2.GaussianBlur(L,(0,0),2);N=11.37
def place(x,y,a,tag='folded',s=1):
 c,s_=math.cos(a),math.sin(a);p=O[tag];return np.column_stack((x+p[:,0]*c-p[:,1]*s_,y+p[:,0]*s_+p[:,1]*c))
def px(p):return np.round(np.column_stack(((p[:,0]-X0)*S,(Y0-p[:,1])*S))).astype(np.int32)
def score(x,y,a):
 p=px(place(x,y,a));m=np.zeros((H,W),np.uint8);cv2.fillPoly(m,[p],1);b=cv2.boundingRect(p);k=14;ys,xs=slice(max(0,b[1]-k),b[1]+b[3]+k),slice(max(0,b[0]-k),b[0]+b[2]+k);n=m[ys,xs];ring=cv2.dilate(n,np.ones((13,13)))-cv2.dilate(n,np.ones((5,5)));l=L[ys,xs];return l[n>0].mean()-l[ring>0].mean()
R=[];vis=im.copy()
for n,x0,a,b,c,d in J:
 nx,ny=x0+a/16,44-b/16;tx,ty=x0+c/16,44-d/16;sh=lambda x,y:(x-2*(x-84)/1025,y-2*(y+339)/1025);nx,ny=sh(nx,ny);tx,ty=sh(tx,ty);h=math.atan2(ny-ty,nx-tx);x,y=nx-N*math.cos(h),ny-N*math.sin(h);best=(score(x,y,h),x,y,h);s0=best[0]
 for st,da in((.4,2),(.2,1),(.1,.5)):
  go=True
  while go:
   go=False
   for dx,dy,dh in((st,0,0),(-st,0,0),(0,st,0),(0,-st,0),(0,0,da),(0,0,-da)):
    q=(best[1]+dx,best[2]+dy,best[3]+math.radians(dh))
    if math.hypot(q[0]-x,q[1]-y)>1.5 or abs(q[2]-h)>.12:continue
    e=score(*q)
    if e>best[0]+.02:best=(e,*q);go=True
 R.append(dict(id=n,x=round(best[1],1),y=round(best[2],1),h=round(math.degrees(best[3])%360,1),s=[round(s0,1),round(best[0],1)],moved=round(math.hypot(best[1]-x,best[2]-y),2)));cv2.polylines(vis,[px(place(*best[1:]))],True,(0,255,255),2);cv2.putText(vis,n,tuple(px(np.array([[best[1],best[2]]]))[0]-[14,-6]),0,.7,(0,0,255),2)
json.dump(R,open('fit.json','w'),default=float);[print(r['id'],r['x'],r['y'],r['h'],[float(q) for q in r['s']],r['moved']) for r in R];cv2.imwrite('/tmp/v/fit.jpg',np.vstack((cv2.resize(vis[:,:W//2],None,fx=.68,fy=.68),cv2.resize(vis[:,W//2:],None,fx=.68,fy=.68))))
