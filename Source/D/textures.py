"""Build the shared texture sets from CC0 Poly Haven scans plus a rolled non-skid ridge profile.
Every download is checked against the SHA-256 published in the mirror manifest.
Base-color maps are neutral detail with a linear mean of 0.8. The material factor supplies the paint color.
ORM maps: R occlusion, G roughness with mean 0.75, B 1.0 so that metallicFactor decides."""
import urllib.request,hashlib,io,sys,pathlib,numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter,map_coordinates
R='https://raw.githubusercontent.com/zuujis-cc0/polyhaven-textures-%s/main/'
dl=pathlib.Path('dl');out=pathlib.Path('tex')
def get(repo,name,kind,res='1k'):
 p=f'{name}/{res}/{name}_{kind}_{res}.jpg';f=dl/p.replace('/','__');m=dl/f'm_{repo}.tsv'
 if not m.exists():m.write_bytes(urllib.request.urlopen(R%repo+'MANIFEST.tsv').read())
 want=[l.split('\t')[2] for l in m.read_text().splitlines() if l.startswith(p+'\t')][0]
 if not f.exists():f.write_bytes(urllib.request.urlopen(R%repo+p).read())
 assert hashlib.sha256(f.read_bytes()).hexdigest()==want,p
 return np.asarray(Image.open(f).convert('RGB'),float)/255
lin=lambda c:np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
srgb=lambda l:np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,1)**(1/2.4)-.055)
blur=lambda a,s:gaussian_filter(a,s,mode='wrap')
def detail(rgb,amp,hp,lim=.35):
 y=lin(rgb)@[.2126,.7152,.0722];y=y/blur(y,hp);y=1+np.clip((y-1)*amp,-lim,lim*.7);return y/y.mean()*.8
def save(n,a,q=90):Image.fromarray(np.rint(np.clip(a,0,1)*255).astype('u1')).save(out/n,quality=q,subsampling=0)
def gray(a):return np.repeat(a[...,None],3,2)
def norm(n):return n/np.linalg.norm(n,axis=2,keepdims=True)*.5+.5
def orm(ao,r):r=np.clip(r/r.mean()*.75,.3,1);save_=np.dstack((ao,r,np.ones_like(r)));return save_
# painted steel, 4 m tile
n='green_metal_rust';d=get('metal',n,'diff');nm=get('metal',n,'nor_gl')*2-1;arm=get('metal',n,'arm')
nm=np.dstack([nm[...,i]-blur(nm[...,i],60) for i in(0,1)]+[nm[...,2]])
save('Paint_BaseColor.jpg',srgb(gray(detail(d,.45,50,.09))));save('Paint_Normal.jpg',norm(nm*[.8,.8,1]),93);r=arm[...,1]/blur(arm[...,1],80);save('Paint_ORM.jpg',orm(np.ones_like(r),1+(r-1)*.8))
# rolled non-skid, 2 m tile: 96 wandering ridges (about 21 mm apart, 1.8 mm high) over scanned aggregate
n='asphalt_floor';d=get('asphalt-and-bitumen',n,'diff');nm=get('asphalt-and-bitumen',n,'nor_gl')*2-1;arm=get('asphalt-and-bitumen',n,'arm')
N=1024;rng=np.random.default_rng(78);noise=lambda sy,sx:(lambda a:a/a.std())(gaussian_filter(rng.standard_normal((N,N)),(sy,sx),mode='wrap'))
x=np.arange(N)[None,:]/N;ph=2*np.pi*96*x+.9*noise(26,7);h=np.clip(np.sin(ph)*.5+.5,0,1)**1.4*(1+.35*noise(6,3));h=blur(np.clip(h,0,1.6),.7)
mm=2000/N;gx=(np.roll(h,-1,1)-np.roll(h,1,1))*1.8/(2*mm);gy=(np.roll(h,-1,0)-np.roll(h,1,0))*1.8/(2*mm)
nm=np.dstack((nm[...,0]*.7-gx,nm[...,1]*.7+gy,nm[...,2]));ao=np.clip(.72+.28*h/h.max()*1.6,0,1)
y=detail(d,.5,40)*(.86+.22*np.clip(h,0,1.3));y=np.clip(y/y.mean()*.8,0,1);save('NonSkid_BaseColor.jpg',srgb(gray(y)));save('NonSkid_Normal.jpg',norm(nm),93)
save('NonSkid_ORM.jpg',orm(ao*arm[...,0]**.5,1+.12*(arm[...,1]/arm[...,1].mean()-1)))
for f in sorted(out.glob('*.jpg')):
 a=np.asarray(Image.open(f).convert('RGB'),float)/255;b=lin(a) if 'Base' in f.name else a
 e=abs(a[:,0]-a[:,-1]).mean()/abs(a[:,1:]-a[:,:-1]).mean(),abs(a[0]-a[-1]).mean()/abs(a[1:]-a[:-1]).mean();print(f.name,f.stat().st_size//1024,'KB mean',b.mean((0,1)).round(3),'edge/inner step',np.round(e,2))
