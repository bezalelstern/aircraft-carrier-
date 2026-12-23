"""Find vertical rust and grime streaks in the photos after mapping them onto the ship surfaces.
Output: streaks.json, one row per streak: face, a (metres along the face), z top, z bottom, width, strength, kind, photo."""
import sys,json,numpy as np,cv2
sys.path.insert(0,'.');from rect import proj,C,R
RES=.08
def lin(c):c=c/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def load(k,c):
 g=np.load(f'g_{k}.npz');P=g['P'];A=g['A'];Z=g['Z'];s=(A[1]-A[0])/RES;H,W=[int(round(n*s)) for n in P.shape[:2]];bad=np.isnan(P[...,0])|~g['v_'+c]|(np.abs(g['N'][...,1 if k[0] in'sp' and k!='stern' or k in('isl_s','isl_p') else 0])<.35)
 Q=cv2.resize(np.nan_to_num(P),(W,H),interpolation=cv2.INTER_LINEAR).astype(float);jump=cv2.dilate((np.abs(np.diff(np.nan_to_num(P)[...,1 if k in('stbd','port','isl_s','isl_p') else 0],axis=1,append=0))>.5).astype('u1'),np.ones((3,3)))
 m=cv2.resize(cv2.dilate((bad|(jump>0)).astype('u1'),np.ones((3,3))),(W,H),interpolation=cv2.INTER_NEAREST)==0
 x,y=proj(c,Q);im=cv2.imread(R+C[c]['photo']);k_=im.shape[1]/C[c]['w'];o=cv2.remap(im,(x*k_).astype('f'),(y*k_).astype('f'),cv2.INTER_CUBIC);return lin(o[:,:,::-1].astype(float)),m,A[0],Z[0]
def nblur(a,m,kx,ky):w=cv2.blur(m.astype(float),(kx,ky));return cv2.blur(np.where(m,a,0),(kx,ky))/np.maximum(w,1e-6)
def run(k,c,z0,z1,tr,tg):
 L,m,a0,zt=load(k,c);z=zt-np.arange(L.shape[0])*RES;m&=((z>z0)&(z<z1))[:,None];lum=np.clip(L@[.2126,.7152,.0722],1e-4,None);rb=np.log(np.clip(L[...,0],1e-4,None)/np.clip(L[...,2],1e-4,None));ll=np.log(lum);out=[]
 for kind,sig,t in(('rust',rb,tr),('grime',-ll,tg)):
  s=nblur(sig,m,3,1);d=s-nblur(sig,m,int(4/RES)|1,int(1.6/RES)|1);d=nblur(d,m,1,int(1.0/RES)|1);d[~m]=0
  # reject edges: the streak must be a ridge, higher than both neighbours 0.7 m away
  q=int(.7/RES);d=np.minimum(d,np.minimum(d-np.roll(d,q,1),d-np.roll(d,-q,1)))
  b=((d>t)&m).astype('u1');n,lb,st,_=cv2.connectedComponentsWithStats(b,connectivity=8)
  for i in range(1,n):
   x0,y0,w,h,ar=st[i]
   if h*RES<.9 or h<2.2*w or ar<.35*h:continue
   v=d[lb==i];xs=np.where(lb==i)[1].mean();out.append(dict(face=k,a=round(a0+xs*RES,2),top=round(zt-y0*RES,2),bottom=round(zt-(y0+h)*RES,2),width=round(max(.1,ar/h*RES),2),strength=round(float(np.percentile(v,80)),3),kind=kind,photo=c))
 return out,L,m

S=[];Vw={}
for k,c,z0,z1,tr,tg in [('stbd','I_412',2.4,18,.10,.13),('port','S_stern413',2.4,18,.10,.13),('port','H_port',2.4,18,.09,.13),('stern','S_stern413',1.5,17.5,.10,.16),('stern','S_stern18',1.5,17.5,.10,.16),('isl_a','I_413',22,50,.10,.2),('isl_a','I_18',22,50,.10,.2),('isl_p','I_413',22,50,.10,.2),('isl_p','I_18',22,50,.10,.2),('isl_f','I_412',22,50,.12,.2),('isl_s','I_412',22,50,.12,.2)]:
 o,L,m=run(k,c,z0,z1,tr,tg);S+=o;print(k,c,'coverage %.2f'%m.mean(),'rust',sum(s['kind']=='rust' for s in o),'grime',sum(s['kind']=='grime' for s in o));Vw[k,c]=(L,m,o)
json.dump(S,open('streaks_raw.json','w'),indent=0)
import pickle
def draw(k,c,f,a0,a1,name):
 L,m,o=Vw[k,c];g=np.load(f'g_{k}.npz');A0=g['A'][0];Z0=g['Z'][0];im=np.clip(L/np.percentile(L[m],97),0,1)**(1/2.2);im=(im*255).astype('u1')[:,:,::-1].copy();im[~m]=im[~m]//3;im=im[:,int((a0-A0)/RES):int((a1-A0)/RES)];im=cv2.resize(im,None,fx=f,fy=f)
 for s in o:
  if a0<s['a']<a1:x=int((s['a']-a0)/RES*f);cv2.line(im,(x+7,int((Z0-s['top'])/RES*f)),(x+7,int((Z0-s['bottom'])/RES*f)),(0,140,255) if s['kind']=='rust' else (255,255,0),1)
 cv2.imwrite(name,im);return im
L=[draw('stbd','I_412',1,a,a+112,'t.png') for a in(0,112,224)]+[draw('port','S_stern413',1,a,a+112,'t.png') for a in(0,112)]+[draw('port','H_port',1,a,a+112,'t.png') for a in(0,112,224)]
W=max(a.shape[1] for a in L);cv2.imwrite('det.png',np.vstack([np.pad(a,((3,3),(0,W-a.shape[1]),(0,0))) for a in L]))
