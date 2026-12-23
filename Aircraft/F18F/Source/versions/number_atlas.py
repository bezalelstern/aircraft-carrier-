"""One small image with every aircraft number, cut out of full repaints. python number_atlas.py DIR_WITH_202.png_ETC OUT_DIR
Between two repaints only a few places differ: nose, fin tips and flaps on both sides. The web page swaps just those."""
import sys,json,cv2,numpy as np
from pathlib import Path
D,O=Path(sys.argv[1]),Path(sys.argv[2]);F=sorted(p for p in D.glob('2[0-4][0-7].png'));ref=cv2.imread(str(D/'202.png'));m=np.zeros(ref.shape[:2],np.uint8);N=[p.stem for p in F];S=ref.shape[0]
for p in F:m|=(np.abs(cv2.imread(str(p)).astype(int)-ref).max(-1)>6).astype(np.uint8)
k=cv2.morphologyEx(m,cv2.MORPH_CLOSE,np.ones((61,61),np.uint8));st=cv2.connectedComponentsWithStats(k)[2][1:];st=[s for s in st if m[s[1]:s[1]+s[3],s[0]:s[0]+s[2]].sum()>200];R=[]
for x,y,w,h,_ in sorted(st,key=lambda s:(s[1],s[0])):
 a,b,c,d=(x-6)//4*4,(y-6)//4*4,-(-(x+w+6)//4)*4,-(-(y+h+6)//4)*4;R.append((a,b,c-a,d-b))
print(len(F),'numbers, changed places',R);P=4;W=sum(r[2]//2+2*P for r in R);H=max(r[3]//2 for r in R)+2*P;C=max(1,round((len(F)*H/W)**.5));rows=-(-len(F)//C);im=np.zeros((rows*H,C*W,3),np.uint8)
for i,p in enumerate(F):
 q=cv2.imread(str(p));x=(i%C)*W;y=i//C*H
 for a,b,w,h in R:
  t=cv2.resize(q[b-2*P:b+h+2*P,a-2*P:a+w+2*P],(w//2+2*P,h//2+2*P),interpolation=cv2.INTER_AREA);im[y:y+t.shape[0],x:x+t.shape[1]]=t;x+=t.shape[1]
cv2.imwrite(str(O/'F18F-Numbers.webp'),im,[cv2.IMWRITE_WEBP_QUALITY,92]);iw,ih=C*W,rows*H;c=[];x=0
for a,b,w,h in R:c.append([(x+P)/iw,P/ih,w/2/iw,h/2/ih]);x+=w//2+2*P
json.dump(dict(about='Where the aircraft number sits in the airframe map (rects) and in F18F-Numbers.webp (cells). x, y, width, height as shares of the image, origin top left. Number i is at column i % columns, row i // columns.',numbers=N,rects=[[r/S for r in q] for q in R],cells=c,columns=C,step=[W/iw,H/ih]),open(O/'F18F-Numbers.json','w'),indent=1);print('image',iw,ih,(O/'F18F-Numbers.webp').stat().st_size)
