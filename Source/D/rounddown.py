# H-20. Two photographs give the fold at x 4.8 and the lip at x 2.3, 1.35 m lower.
A0,A1=np.array((2.0,6.3)),np.array((3.8,-20.5));e_=(A1-A0)/np.linalg.norm(A1-A0);n_=np.array((-e_[1],e_[0]));n_=n_*np.sign(n_[0]);FOLD=2.55;DROP=1.35
def aft_dist(xy):return (np.asarray(xy)-A0)@n_
deck=next(o for o in visible() if o.name=='Deck • asymmetric perimeter');v=verts(deck);dd=aft_dist(v[:,:2]);al=(v[:,:2]-A0)@e_
m=(np.abs(dd)<.12)&(al>-.2)&(al<27.2);print('deck corners moved',m.sum());v[m,:2]+=n_*FOLD;setverts(deck,v)
a,b=A0,A1;p=[(*(a+n_*FOLD),20.0),(*(b+n_*FOLD),20.0),(*b,20-DROP),(*a,20-DROP),(*(a+n_*FOLD),18.72),(*(b+n_*FOLD),18.72),(*b,20-DROP-.42),(*a,20-DROP-.42)]
hull('Deck | round-down',p,[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'S')
o=bpy.data.objects['Deck | round-down'];o.color=deck.color[:]
move(r'(Net|Rakers|Rim) • E00',lambda v,c:v+np.array((0,0,-1.25)),{'16'});move(r'Recessed gallery 00$',lambda v,c:v+np.array((0,0,-.62)),{'03'})
def onslope(v,c):
 v=v.copy();q=aft_dist(v[:,:2]);k=q<FOLD;v[k,2]-=(FOLD-q[k])*DROP/FOLD;return v
print('on slope',move(r'.*',onslope,{'10','17'}))
