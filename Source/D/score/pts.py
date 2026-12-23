import pickle,re,numpy as np
def load(m):
 return {n:(k,a,b,w) for n,k,a,b,w in pickle.load(open('/home/claude/work/%s.pkl'%m,'rb'))}
def one(D,rx,key):
 c=[(n,)+D[n] for n in D if re.fullmatch(rx,n)];return min(c,key=key)
def line_edge(D,m,off):
 """intersection of a landing-frame offset line with the forward angled deck edge"""
 w=D['Deck • asymmetric perimeter'][3];t=w[w[:,2]>19.99][:,:2]
 P=t[np.argmin(np.hypot(*(t-[225.3,41.6]).T))];Q=t[np.argmin(np.hypot(*(t-[258.9,18.9]).T))]
 A,B=((0,-7.63),(240,27.5)) if m=='C08' else ((0,-7.9),(240,30.5));A=np.array(A,float);B=np.array(B,float);u=(B-A)/np.linalg.norm(B-A);v=np.array([-u[1],u[0]]);A=A+v*off
 s=np.linalg.solve(np.c_[u,-(Q-P)],P-A);return np.r_[A+u*s[0],20.]
def model(m):
 D=load(m);R={}
 mid=lambda n:(D[n][1]+D[n][2])/2
 def ctop(rx,key):
  n,k,a,b,w=one(D,rx,key);return np.r_[(a[:2]+b[:2])/2,b[2]]
 dome=lambda rx,ref:ctop(rx,lambda q:np.linalg.norm((q[2]+q[3])/2-np.array(ref,float)))
 g=sorted([n for n in D if n.startswith('Yard • tapered girder')])
 lo=[n for n in g if D[n][2][2]<50];up=[n for n in g if D[n][2][2]>50]
 def tip(ns,s):
  n=max(ns,key=lambda n:s*D[n][2][1] if s>0 else -D[n][1][1]);a,b=D[n][1:3];return np.array([(a[0]+b[0])/2,b[1] if s>0 else a[1],(a[2]+b[2])/2])
 if m not in('C08','D05'):
  G={k:next(D[n][3] for n in D if n=='Yard | %s girder'%k) for k in('upper','lower')}
  for k,w in G.items():
   for s_,t in((-1,'stbd'),(1,'port')):q=w[np.abs(w[:,1]-(w[:,1].min() if s_<0 else w[:,1].max()))<.02];R[k+' yard %s end'%t]=q.mean(0)
 # yard end including the rail deck
 dk=[n for n in D if re.match(r'Yard • transverse rail deck(\.\d+)?$',n)]
 for tag,sel in() if m not in('C08','D05') else (('upper',lambda z:z>50),('lower',lambda z:z<50)):
  n=[n for n in dk if sel(D[n][1][2])][0];a,b=D[n][1:3]
  R[tag+' yard stbd end']=np.array([(a[0]+b[0])/2,a[1],b[2]-.15]);R[tag+' yard port end']=np.array([(a[0]+b[0])/2,b[1],b[2]-.15])
 hd=[n for n in D if re.fullmatch(r'Head dome(\.\d+)?',n)][0];a,b=D[hd][1:3];R['mast head dome top']=np.array([(a[0]+b[0])/2,(a[1]+b[1])/2,b[2]])
 rd=[n for n in D if re.fullmatch(r'Roof dome(\.\d+)?|Crown \| forward dome',n)];big=max(rd,key=lambda n:D[n][2][2]);a,b=D[big][1:3];R['roof dome top']=np.r_[(a[:2]+b[:2])/2,b[2]]
 bd=[n for n in D if re.match(r'Face \d+ • border',n)];F={}
 for n in bd:
  a,b=D[n][1:3];c=(a+b)/2
  if c[0]>80:F.setdefault('low' if c[2]<34 else 'up',[]).append(c)
 R['lower forward array centre']=np.mean(F['low'],0);R['upper forward array centre']=np.mean(F['up'],0)
 if m=='C08':
  R['bridge dome stbd large']=ctop('Roof dome.009',lambda q:0);R['bridge dome stbd small']=ctop('Bridge • small dome.008',lambda q:0);R['bridge dome port large']=ctop('Roof dome.007',lambda q:0);R['bridge dome port small']=ctop('Bridge • small dome.006',lambda q:0);R['auxiliary tower dome top']=ctop('Aft radome',lambda q:0)
 else:
  R['bridge dome stbd large']=ctop('Roof dome.009',lambda q:0);R['bridge dome stbd small']=ctop('Roof dome.008',lambda q:0);R['bridge dome port large']=ctop('Roof dome.007',lambda q:0);R['bridge dome port small']=ctop('Bridge • small dome.006',lambda q:0);R['auxiliary tower dome top']=ctop(r'Aux tower \| dome',lambda q:0)
 n='Fwd • lower plane.001' if m=='C08' else 'Forward | lower radar face';w=D[n][3];z=w[:,2].min();q=w[(w[:,2]<z+.4)&(w[:,0]>w[:,0].max()-1.0)] ;R['lower radar face, stbd bottom corner']=q[q[:,1].argmin()];R['lower radar face, port bottom corner']=q[q[:,1].argmax()]
 t=D['Deck • asymmetric perimeter'][3];t=t[t[:,2]>19.99];q=t[t[:,0]>335];R['bow deck corner stbd']=q[q[:,1].argmin()];R['bow deck corner port']=q[q[:,1].argmax()]
 R['port forward deck corner']=t[np.argmin(np.hypot(t[:,0]-225.3,t[:,1]-41.6))]
 w=D[[n for n in D if n.startswith('CVN 78')][0]][3];Y=lambda y:(w[:,1]>y)
 c=w[:,1].min()+ (w[:,1].max()-w[:,1].min())*.5;p=w[w[:,1]>c];s=w[w[:,1]<c-.3];fx=w[:,0].max()-.09
 R['bow 7 forward port corner']=np.array([fx,p[:,1].max()-.09,20]);R['bow 7 forward stbd corner']=np.array([fx,p[p[:,0]>fx-.3][:,1].min()+.09,20]);R['bow 7 aft tip']=np.array([p[:,0].min()+.09,p[p[:,0]<p[:,0].min()+.2][:,1].max()-.09,20])
 R['bow 8 forward edge']=np.array([s[:,0].max()-.09,(s[:,1].min()+s[:,1].max())/2,20]);R['bow 8 aft edge']=np.array([s[:,0].min()+.09,(s[:,1].min()+s[:,1].max())/2,20])
 for i,n in enumerate(['centre','stbd','port']):R['stem fairlead '+n]=mid('Stem • rolled lip'+('' if i==0 else '.%03d'%i))
 o=8.63 if m=='C08' else 9.0
 R['landing border stbd, forward end']=line_edge(D,m,-o);R['landing centreline, forward end']=line_edge(D,m,0)
 R['forward CIWS top']=ctop('Fore starboard • pedestal.015',lambda q:0)
 return R
if __name__=='__main__':
 a,b=model('C08'),model('D05')
 for k in a:print('%-40s'%k,a[k].round(1),b[k].round(1))
