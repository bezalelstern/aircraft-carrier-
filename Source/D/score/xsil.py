import json,numpy as np,cv2
H='/home/claude/work/D/';im=cv2.imread(H+'References/7694416.jpg');b=cv2.GaussianBlur(im,(3,3),0).astype(int);hs=cv2.cvtColor(im,cv2.COLOR_BGR2HSV)
m=((b[...,0]-b[...,2])<34).astype(np.uint8);m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((3,3),np.uint8));g=np.where(m>0,cv2.GC_PR_FGD,cv2.GC_PR_BGD).astype(np.uint8)
hull=np.zeros_like(m);cv2.fillPoly(hull,[np.array([[285,25],[420,25],[425,240],[740,230],[870,350],[720,540],[620,600],[508,722],[430,620],[280,560],[170,400],[165,300],[280,240]])],1);g[hull==0]=cv2.GC_BGD;core=cv2.erode(m,np.ones((9,9),np.uint8));g[(core>0)&(hull>0)]=cv2.GC_FGD
inner=np.zeros_like(m);cv2.fillPoly(inner,[np.array([[345,300],[640,260],[780,330],[690,400],[660,540],[600,585],[508,690],[420,590],[340,540],[260,420],[250,370]])],1);g[inner>0]=cv2.GC_FGD
cv2.setRNGSeed(1);cv2.grabCut(im,g,None,np.zeros((1,65)),np.zeros((1,65)),4,cv2.GC_INIT_WITH_MASK);m=((g==1)|(g==3)).astype(np.uint8)
n,lab,st,_=cv2.connectedComponentsWithStats(m);m=(lab==1+st[1:,4].argmax()).astype(np.uint8)
row=[im];o={}
for t in('C08','D05','D07'):
 r=(cv2.imread(H+'Views/%s_silX.png'%t,-1)[...,3]>127).astype(np.uint8)
 y=np.arange(800)[:,None]*np.ones((1,1000));wl=715;ok=y<wl   # cut at the waterline
 # hull below water in the model is hidden by the sea in the photo: mask the model by the waterplane
 o[t]={'all':None};isl=(y<245)&(np.arange(1000)[None]<430)
 for k,z in(('island above y 245',isl),):o[t][k]=float((m&r&z).sum()/((m|r)&z).sum())
 v=im//2+60;v[(m>0)&(r>0)]=(150,150,150);v[(m>0)&(r==0)]=(40,60,235);v[(m==0)&(r>0)]=(235,150,30);row.append(v)
print(o);cv2.imwrite('x.png',np.hstack(row));json.dump(o,open('xsil.json','w'))
h=json.load(open('heldout.json'));
for t in('C08','D05','D07'):e=np.array(list(h[t]['err'].values()));print(t,len(e),'<=0.5 m',(e<=.5).sum(),'<=1',(e<=1).sum())
s=json.load(open('sil.json'));print({t:np.mean([s[c][t]['iou'] for c in s if c!='H_deck']).round(3) for t in('C08','D05','D07')},{t:np.mean([s[c][t]['iou_shift'] for c in s if c!='H_deck']).round(3) for t in('C08','D05','D07')},{t:np.mean([s[c][t]['edge_mean_m'] for c in s if c!='H_deck']).round(3) for t in('C08','D05','D07')})
