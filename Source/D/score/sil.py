import json,numpy as np,cv2,subprocess,os,sys
from seg import seg,VIEWS
import heldout as ho
H='/home/claude/work/D/';h=json.load(open('heldout.json'));ex={}
for m in('C08','D05','D07'):
 p=np.array(h[m]['cam']);R=cv2.Rodrigues(p[:3])[0];ex['X_'+m]=dict(photo='7694416.jpg',R=R.tolist(),C=(-R.T@p[3:6]*100).tolist(),f=float(np.exp(p[6])*1000),w=1000,h=800)
json.dump(ex,open('extra.json','w'))
S=[];sg={}
for c in VIEWS:
 a,m,ig,b,s=seg(c);sg[c]=(a,m,ig,b,s);S.append('sil%s;%s;%d,%d,%d,%d;%.6f;mask=1'%(c,c,*b,s))
S.append('silH_deck;H_deck;0,0,1999,1333;1;mask=1')
if '--render' in sys.argv:
 for m in('C08','D05','D07'):
  subprocess.run(['/home/claude/work/go.sh',m,'view.py',m]+S+['silX;X_%s;0,0,1000,800;1;mask=1'%m],env=dict(os.environ,EXTRA='/home/claude/work/score/extra.json'),stdout=subprocess.DEVNULL,check=True)
# overhead sea mask
im=cv2.imread(H+'References/high7694421.jpg').astype(np.int16);bl=cv2.GaussianBlur(im.astype(np.uint8),(3,3),0).astype(np.int16)
sea=((bl[...,0]-bl[...,2])>34).astype(np.uint8);k=np.ones((5,5),np.uint8);m=1-sea;m=cv2.morphologyEx(cv2.morphologyEx(m,cv2.MORPH_OPEN,k),cv2.MORPH_CLOSE,np.ones((9,9),np.uint8));n,lab,st,_=cv2.connectedComponentsWithStats(m);m=(lab==1+st[1:,4].argmax()).astype(np.uint8)
inv=1-m;n,lab,st,_=cv2.connectedComponentsWithStats(inv)
for i in range(1,n):
 if st[i,4]<20000:m[lab==i]=1
sg['H_deck']=(im.astype(np.uint8),m,np.zeros_like(m),(0,0,1999,1333),1)
def comp(m,r,ig,al=0):
 ok=ig==0;return (m&r&ok).sum()/max(1,((m|r)&ok).sum())
def edge(m,r,ig):
 """mean distance between outlines, pixels"""
 E=lambda q:(cv2.morphologyEx(q,cv2.MORPH_GRADIENT,np.ones((3,3),np.uint8))>0)
 a,b=E(m)&(ig==0),E(r)&(ig==0);da=cv2.distanceTransform((~a).astype(np.uint8),cv2.DIST_L2,5);db=cv2.distanceTransform((~b).astype(np.uint8),cv2.DIST_L2,5);return (np.median(da[b])+np.median(db[a]))/2,(np.clip(da[b],0,60).mean()+np.clip(db[a],0,60).mean())/2
out={};tiles=[]
cams=json.load(open(H+'Scripts/cameras.json'))
for c,(a,m,ig,b,s) in sg.items():
 row=[a];o={}
 dist=np.linalg.norm(np.array(cams[c]['C'])-(np.array([170,0,20]) if c=='H_deck' else np.array([77,-28,45])));mpp=dist/(cams[c]['f']*s)
 for t in('C08','D05','D07'):
  r=(cv2.imread(H+'Views/%s_sil%s.png'%(t,c),-1)[...,3]>127).astype(np.uint8);r=cv2.resize(r,(m.shape[1],m.shape[0]),interpolation=cv2.INTER_NEAREST)
  best=max((comp(m,cv2.warpAffine(r,np.float32([[1,0,dx],[0,1,dy]]),(m.shape[1],m.shape[0])),ig),dx,dy) for dx in range(-24,25,3) for dy in range(-24,25,3));e=edge(m,r,ig)
  o[t]=dict(iou=float(comp(m,r,ig)),iou_shift=float(best[0]),shift=[best[1]*mpp,best[2]*mpp],edge_med_m=float(e[0]*mpp),edge_mean_m=float(e[1]*mpp))
  v=a.copy()//2+60;v[(m>0)&(r>0)]=(150,150,150);v[(m>0)&(r==0)]=(40,60,235);v[(m==0)&(r>0)]=(235,150,30);v[ig>0]=v[ig>0]//3;row.append(v)
 out[c]=o;tiles.append((c,row));print(c,'mpp %.3f'%mpp,{t:{k:np.round(v,3).tolist() for k,v in q.items()} for t,q in o.items()})
json.dump(out,open('sil.json','w'))
w=640;R=[]
for c,row in tiles:
 R.append(np.hstack([cv2.resize(x,(w,int(x.shape[0]*w/x.shape[1]))) for x in row]))
import pickle;pickle.dump(tiles,open('tiles.pkl','wb'))
cv2.imwrite('sil1.png',np.vstack(R[:3]));cv2.imwrite('sil2.png',np.vstack(R[3:]))
