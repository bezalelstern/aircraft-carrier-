"""Vertices of the original model in metres, for the camera solves. Run: python lm.py F-18.blend"""
import bpy,sys,numpy as np
bpy.ops.wm.open_mainfile(filepath=sys.argv[1],use_scripts=False); S=18.31/182.86
P={o.name[4:]:np.array([(o.matrix_world@v.co)*S for v in o.data.vertices]) for o in bpy.data.objects if o.type=='MESH'}
np.savez('verts.npz',**P)
A=P['airframe']; f=lambda m:A[m]
def show(n,p): print(n,np.unique(p.round(2),axis=0).tolist()[:14])
show('nose',A[A[:,0]>11.68]); 
s=A[(A[:,0]<-2.6)&(A[:,1]>3.2)&(A[:,2]<.3)]; show('stab outer',s)
t=A[(A[:,2]>2.85)&(A[:,1]>0)]; show('fin top',t)
fb=A[(A[:,2]>.55)&(A[:,2]<.8)&(A[:,1]>.7)&(A[:,1]<1.4)&(A[:,0]<-.5)]; show('fin base',fb[np.argsort(-fb[:,0])][:10])
an=A[(A[:,2]>1.1)&(abs(A[:,1])<.05)&(A[:,0]<3)&(A[:,0]>-3)]; show('antenna',an)
C=P['canopy']; show('canopy front',C[C[:,0]>C[:,0].max()-.05]); show('canopy rear',C[C[:,0]<C[:,0].min()+.05]); show('canopy top',C[C[:,2]>C[:,2].max()-.01])
w=A[(A[:,1]>6.38)]; show('launcher ends',np.vstack([w[w[:,0].argmax()],w[w[:,0].argmin()]]))
i=A[(A[:,0]>1.2)&(A[:,0]<4)&(A[:,1]>.5)&(A[:,1]<1.5)&(A[:,2]<.35)]; show('intake',i[np.argsort(-i[:,0])][:16])
n=A[(A[:,0]<-4.9)&(abs(A[:,1])<1.1)&(A[:,2]>-.5)&(A[:,2]<.7)]; print('nozzle x min',n[:,0].min())
l=A[(A[:,1]>.45)&(A[:,1]<1.0)&(A[:,0]>4.5)&(A[:,0]<8)&(A[:,2]>.1)&(A[:,2]<.5)]; show('lerx',l[np.argsort(-l[:,0])][:10])
