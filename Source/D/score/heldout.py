import numpy as np,cv2,json
from scipy.optimize import least_squares
from pts import model
u=lambda x,y:(x/7.5+285,y/7.5+30);v=lambda x,y:(x/4.2+280,y/4.2+440);g=lambda x,y:(x/5+480,y/5+250);h=lambda x,y:(x/5.5+180,y/5.5+250)
P={'upper yard stbd end':u(60,374),'upper yard port end':u(853,372),'lower yard stbd end':u(40,725),'lower yard port end':u(973,720),'mast head dome top':u(449,136),'roof dome top':u(461,757),
'lower forward array centre':u(521,1437),'upper forward array centre':u(458,1030),'bridge dome stbd large':u(240,1085),'bridge dome stbd small':u(162,1122),'bridge dome port large':u(752,957),'bridge dome port small':u(842,1003),'auxiliary tower dome top':u(160,1465),
'lower radar face, stbd bottom corner':u(333,1552),'lower radar face, port bottom corner':u(710,1550),
'bow deck corner stbd':v(241,312),'bow deck corner port':v(1622,292),'port forward deck corner':g(1838,512),
'bow 7 forward port corner':v(1229,268),'bow 7 forward stbd corner':v(980,270),'bow 7 aft tip':v(1213,167),'bow 8 forward edge':v(770,273),'bow 8 aft edge':v(780,172),
'stem fairlead centre':v(940,597),'stem fairlead stbd':v(822,580),'stem fairlead port':v(1060,576),'landing border stbd, forward end':g(1160,634),'landing centreline, forward end':g(1447,580),'forward CIWS top':h(500,830)}
isl=[k for k in P if any(q in k for q in('yard','dome','array','radar'))]
def proj(p,X):
 Y=X@cv2.Rodrigues(p[:3])[0].T+p[3:6]*100;return Y[:,:2]/Y[:,2:]*np.exp(p[6])*1000+[500,400],Y[:,2]
def fit(X,uv,loss='linear'):
 best=None
 for d in(120,200,300):
  for f in(1000,2000):
   c=np.array([335+d,10,60.]);t=np.array([220,0,20.]);z=(t-c)/np.linalg.norm(t-c);r=np.cross(z,[0,0,1]);r/=np.linalg.norm(r);R=np.array([r,np.cross(z,r),z])
   p=np.r_[cv2.Rodrigues(R)[0].ravel(),-R@c/100,np.log(f/1000)]
   s=least_squares(lambda q:(proj(q,X)[0]-uv).ravel(),p,x_scale='jac',loss='soft_l1',f_scale=4,max_nfev=400)
   if best is None or s.cost<best.cost:best=s
 if loss=='linear':best=least_squares(lambda q:(proj(q,X)[0]-uv).ravel(),best.x,x_scale='jac',max_nfev=400)
 return best.x
if __name__=='__main__':
 K=list(P);uv=np.array([P[k] for k in K]);out={}
 for m in('C08','D05','D07'):
  M=model(m);X=np.array([M[k] for k in K]);p=fit(X,uv);q,z=proj(p,X);e=np.hypot(*(q-uv).T);em=e*z/(np.exp(p[6])*1000)
  R=cv2.Rodrigues(p[:3])[0];print(m,'cam',(-R.T@p[3:6]*100).round(1),'f',round(np.exp(p[6])*1000),'rms %.2f px  median %.2f px | rms %.2f m median %.2f m'%(np.sqrt((e**2).mean()),np.median(e),np.sqrt((em**2).mean()),np.median(em)))
  for t,sel in(('island',[k in isl for k in K]),('deck and bow',[k not in isl for k in K])):
   s=np.array(sel);print('   ',t,'rms %.2f m'%np.sqrt((em[s]**2).mean()))
  out[m]=dict(rms_px=float(np.sqrt((e**2).mean())),median_px=float(np.median(e)),rms_m=float(np.sqrt((em**2).mean())),median_m=float(np.median(em)),err={k:float(x) for k,x in zip(K,em)},px={k:q[i].tolist() for i,k in enumerate(K)},cam=p.tolist())
 for i,k in enumerate(K):print('%-38s'%k,*['%.2f'%out[m]['err'][k] for m in out])
 json.dump(out,open('heldout.json','w'))
