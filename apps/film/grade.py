"""The look: one gold color, dark shadows, soft light around the sun, fine grain. Input is linear light, RGB."""
import cv2,numpy as np
LUM=np.array([.2126,.7152,.0722],'f')
def grade(x,s,k=0):
    g=s.get('grade',{});h,w=x.shape[:2];q=cv2.bilateralFilter(np.sqrt(np.clip(x,0,16)).astype('f'),5,.05,1.7);x=q*q*g.get('exposure',1.)   # takes out the speckle of the haze
    small=cv2.resize(np.clip(x-.8,0,6),(w//4,h//4),interpolation=cv2.INTER_AREA);b=sum(cv2.GaussianBlur(small,(0,0),r*w/1280)*q for r,q in((4,.10),(14,.07),(48,.06)))
    x=x+cv2.resize(b,(w,h),interpolation=cv2.INTER_LINEAR)*g.get('bloom',1.)
    y=(x*LUM).sum(-1);c=g.get('contrast',1.45);p=g.get('pivot',.20);k1=(np.maximum(y,1e-5)/p)**c*p;t=k1*(1+k1/9)/(1+k1)                       # contrast around the middle, soft shoulder
    m=np.stack((np.clip(1.24*t**.88,0,1.2),.86*t**1.12,.36*t**1.60),-1)                                            # gold: red lifts, blue falls
    gold=g.get('gold',1.)
    keep=.88*(1-gold)+g.get('keep',.30)*gold
    col=x/np.maximum(y,1e-5)[...,None]*t[...,None]
    m=t[...,None]*(1-gold)+m*gold
    o=m*(1-keep)+np.clip(col,0,1.3)*(1-gold+gold*np.array([1.04,.92,.55],'f'))*keep
    yy,xx=np.mgrid[-1:1:h*1j,-1:1:w*1j].astype('f');o*=(1-g.get('vignette',.30)*np.clip(xx*xx*.75+yy*yy*.45,0,1))[...,None]
    o=np.clip(o,0,1)**(1/2.2);r=np.random.default_rng(k);n=cv2.GaussianBlur(r.normal(0,1,(h,w)).astype('f'),(0,0),.7);o=o+(n*g.get('grain',.020)*(1-.6*o.mean(-1)))[...,None]
    return (np.clip(o,0,1)*255+.5).astype('u1')[...,::-1]
if __name__=='__main__':                                                            # python3 grade.py DIR: grade the 16 bit pictures again
    import json,sys
    from pathlib import Path
    book=Path(sys.argv[1])/'Manifest.json'
    manifest=json.loads(book.read_text()) if book.exists() else {}
    source='Angles.json' if manifest.get('reel')=='angles' else 'Shots.json'
    rows=manifest['shots'] if manifest.get('lighting',{}).get('preset') in ('golden','film') else json.loads((Path(__file__).resolve().parent/source).read_text())['shots']
    for s in rows:
        for f in sorted(Path(sys.argv[1]).glob(s['id']+'-*.png')):
            x=(cv2.imread(str(f),-1)[...,::-1].astype('f')/65535)**2*16;cv2.imwrite(str(f.with_suffix('.jpg')),grade(x,s,int(f.stem[-4:])),[1,94])
