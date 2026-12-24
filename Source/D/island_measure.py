"""F03 step 1 (build machine only, needs the photos and island_grid.py output). Finds the surfaces of the island on an 8 cm grid, gives each a paint tone,
and measures blotches and rust in photos 7694418, 7694413 (March 2023), 1-Starboard (2017) and 17 (2026, half strength). Writes island_marks.png and island_drips.json."""
import sys,json;from pathlib import Path;exec((Path(__file__).resolve().parent/'island_photo.py').read_text())
G_=lambda a,s:cv2.GaussianBlur(a.astype('f'),(0,0),s);OUT='/home/claude/work/D/Scripts/'
TONES={'gray':0,'pink':1,'warm':2,'lavender':3,'blue':4};rng=np.random.default_rng(303);H,Wd=700,475;M=np.zeros((H*2,Wd*2,3),'u1');Dr={}
PH={'p':[('I_18',1.),('I_413',.6)],'a':[('I_18',1.),('I_413',.6)],'f':[('I_17',.55),('I_412',.5)],'s':[('I_1',.8),('I_412',.5)]}
for n,k in enumerate('spfa'):
 g=np.load(f'/home/claude/work/wear/ig_{k}.npz');P=g['P'];N=g['N'];ax=0 if k in'sp' else 1;l,st,isl=segs(g,ax);z=76-.08*(np.arange(H)+.5);t0=58 if ax==0 else -46;tone=np.full(l.shape,-1,'i2')
 for i in np.argsort(-st[:,4]):
  if i==0 or st[i,4]<120:continue
  x,y,w,h,a=st[i];zc=76-.08*(y+h/2);tc=t0+.08*(x+w/2);zb=76-.08*(y+h);big=a*.0064;s=(slice(y,y+h),slice(x,x+w));m=l[s]==i
  xm=float(np.nanmean(P[s][m][:,0]));ym=float(np.nanmean(P[s][m][:,1]))
  y0_,y1_,x0_,x1_=max(0,y-6),y+h+6,max(0,x-6),x+w+6;t=(slice(y0_,y1_),slice(x0_,x1_));mi=l[t]==i;ring=(cv2.dilate(mi.astype('u1'),np.ones((13,13),'u1'))>0)&~mi&(tone[t]>=0)&(np.abs((N[t]*np.median(N[s][m],0)).sum(-1)-1)<.01)
  if ring.sum()>25:                                                                       # the same wall, cut into strips by halyards or rails in front of it
   D_=P[t][...,1-ax];near=cv2.dilate(np.where(mi,D_,-1e3).astype('f'),np.ones((13,13),'u1'));ring&=np.abs(near-D_)<.25
   if ring.sum()>25:tone[s][m]=np.bincount(tone[t][ring]).argmax();continue
  if zc<29.3 and zb<29.5:q='warm' if k=='p' and xm>75.5 else 'gray'                       # base of the island: darker, neutral; the part behind the port number is browner
  elif big>14:q='pink'                                                                    # radar housings and tall faces: faded, pink cast
  elif zc>57:q='pink'
  elif zc>47.5:q='pink' if rng.random()<.6 else 'lavender'
  elif h*.08<1.7 and w>3*h:q=['lavender','pink','gray'][rng.choice(3,p=[.5,.3,.2])]         # parapets and gallery bands
  else:q=['gray','lavender','pink','blue'][rng.choice(4,p=[.42,.24,.24,.10])]
  if k=='s' and big>14 and 31<zc<44 and xm<74:q='gray'
  tone[s][m]=TONES[q]
 bad=tone<0;_,lab=cv2.distanceTransformWithLabels(bad.astype('u1'),cv2.DIST_L2,5,labelType=cv2.DIST_LABEL_PIXEL);idx=np.zeros(lab.max()+1,'i4');yy,xx=np.where(~bad);idx[lab[yy,xx]]=yy*Wd+xx;tone=tone.ravel()[idx[lab]]
 nm=list(g['names'])
 if 'Array Gray' in nm:tone[g['K']==nm.index('Array Gray')]=5
 hp=np.zeros(l.shape,'f');ru=hp.copy();ww=hp+1e-3
 for c,gain in PH[k]:
  o,ok,_=unroll(k,c);L=np.log(lin(o)+.006).astype('f');v=ok&(l>0)&(cv2.erode((l>0).astype('u1'),np.ones((5,5)))>0);y=L.mean(-1);rg=L[...,0]-.5*(L[...,1]+L[...,2]);big=np.isin(l,np.where(st[:,4]>1000)[0]);v&=big
  if k=='a':v&=(z<200)[:,None]&~((z<27.5)[:,None])                                      # aircraft and crane stand in front of the lower aft face
  if k=='p':v&=~((z<23.2)[:,None]);v[np.ix_((z>31)&(z<44),np.arange(Wd)*.08>16)]=False       # galleries: windows and rails leave ghosts
  if k=='f':v&=~((z<27)[:,None])
  if k=='s':v&=(z<34)[:,None]                                                            # higher up, platforms and domes leave their outline in the photo
  # local mean inside each surface only
  lo=np.zeros_like(y);lr=lo.copy()
  for i in np.unique(l[v]):
   m=(l==i)&v;e=G_(m,13)+1e-3;q=np.where(m,y,0);r=np.where(m,rg,0);a=G_(q,13)/e;b=G_(r,13)/e;lo[m]=a[m];lr[m]=b[m]
  hp+=np.where(v,np.clip(y-lo,-.3,.22)*gain,0);ru+=np.where(v,np.clip((rg-lr-.045)/.30,0,1)*gain,0);ww+=v*1.
 hp/=np.maximum(ww,1);ru/=np.maximum(ww,1);y0,x0=divmod(n,2);s=(slice(y0*H,y0*H+H),slice(x0*Wd,x0*Wd+Wd));M[s]=np.dstack((tone*40,np.clip(128+hp*400,0,255),ru*255)).astype('u1');print(k,'surfaces',int((st[1:,4]>6).sum()),'hp std',round(float(hp[ww>.5].std()),3),'rust',round(float((ru>.15).mean()),4),{q:round(float((tone[isl]==v).mean()),2) for q,v in TONES.items()})
 # ledges: a wall that starts under something that stands out
 D=np.nan_to_num(P[...,1-ax],nan=1e3)*(1 if k in'sf' and False else 1);sg={'s':1,'p':-1,'f':-1,'a':1}[k];dd=(D[1:]-D[:-1])*sg   # positive: the lower sample lies deeper
 op=lambda m:cv2.morphologyEx(m.astype('u1'),cv2.MORPH_OPEN,np.ones((1,5),'u1'))>0              # a ledge is at least 40 cm wide, halyards and posts are not
 L_=[]
 for i,j in zip(*np.where(op((dd>.18)&(dd<6)&isl[1:]))):
  if isl[min(H-1,i+7),j]:L_.append((round(float(z[i+1])+.04,2),round(t0+.08*(j+.5),2),round(float(min(dd[i,j],3)),2)))
 E_=[(round(float(z[i])-.04,2),round(t0+.08*(j+.5),2)) for i,j in zip(*np.where(op(((dd>.18)|(dd<-90))&isl[:-1])))]                # lower edges of ledges
 Dr[k]=dict(under=L_,edge=E_);print('   under ledges',len(L_),'edges',len(E_))
cv2.imwrite(OUT+'island_marks.png',M);json.dump(Dr,open(OUT+'island_drips.json','w'),separators=(',',':'))
v=M.copy();cv2.imwrite('/tmp/v/A.jpg',cv2.resize(np.dstack((M[...,2],M[...,1],M[...,0])),None,fx=1.4,fy=1.4))
