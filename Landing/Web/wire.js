// Draws one arresting wire of the ship file as a flexible rope and moves its hook point and couplings.
// const w=wire(THREE,ship,row)        row: an entry of type "wire" from the motions list in the GLB (Ford/Data/Motion.json)
// w.set({run,side,up,kink,phase,k,tension,loose,t})   run: metres pulled out. side: metres to port of the middle. up: hook height over the deck.
// kink: distance that the two bends have run from the hook. phase: angle of the first vibration. k: seconds since the catch.
const N=64,M=8,RAD=.030,PITCH=.28,REST=.13,MU=5.3
export function wire(THREE,ship,m){
 const V=(...a)=>new THREE.Vector3(...a),X=V(1,0,0),get=n=>ship.getObjectByName(n),U=V(...m.axis),E=m.ends.map(e=>V(...e)),mid=E[0].clone().add(E[1]).multiplyScalar(.5),hook=get(m.node)
 const port=E[0].clone().sub(mid).normalize(),deck=mid.y-REST
 const c=Object.assign(document.createElement('canvas'),{width:64,height:64}),x=c.getContext('2d'),d=x.createImageData(64,64)
 for(let i=0;i<4096;i++){const u=((i%64)/64+(i/64|0)/64)%1,f=(u*3)%1,v=70+150*Math.sin(f*Math.PI)**.7;d.data.set([v,v*.96,v*.9,255],i*4)}
 x.putImageData(d,0,0);const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;tex.wrapS=tex.wrapT=THREE.RepeatWrapping;tex.anisotropy=8
 const mat=new THREE.MeshStandardMaterial({color:'#93877a',map:tex,roughness:.42,metalness:.54})
 const S=[m.port,m.starboard].map((n,i)=>{const o=get(n),end=get(n+'_End'),q=new THREE.Quaternion().setFromUnitVectors(mid.clone().sub(E[i]).normalize(),X),g=new THREE.Group()
  g.quaternion.copy(q);g.add(...end.children);end.add(g);get(n+'_Rope').visible=false
  const geo=new THREE.BufferGeometry(),I=[];for(let a=0;a<N;a++)for(let b=0;b<M;b++){const p=a*(M+1)+b,r=p+M+1;I.push(p,p+1,r,r,p+1,r+1)}
  for(const[k,s]of[['position',3],['normal',3],['uv',2]])geo.setAttribute(k,new THREE.BufferAttribute(new Float32Array((N+1)*(M+1)*s),s));geo.setIndex(I)
  const rope=new THREE.Mesh(geo,mat);rope.castShadow=rope.receiveShadow=true;rope.frustumCulled=false;o.parent.add(rope);return{o,end,rope,e:E[i],s:i?-1:1}})
 const P=[...Array(N+1)].map(()=>V()),h=V(),a=V(),b=V(),t_=V(),n1=V(),n2=V(),across=V(),up=V(0,1,0);let last=''
 const put=(o,run,side,y)=>o.copy(mid).addScaledVector(U,run).addScaledVector(port,side).setY(y)
 return{mid,U,m,port,run:0,set(q={}){
  const{run=0,side=0,up:hz=REST,kink=1e3,phase=0,k=9,tension=2e4,loose=0,t=0}=q,key=[run,side,hz,kink,phase,loose,k,tension,t].join();this.run=run;if(key===last)return;last=key
  put(h,run,side,deck+hz);hook.position.copy(h);const half=m.half
  for(const s of S){
   const lat=s.s*half-side,far=Math.abs(lat),bend=kink<far&&run>.01,K=bend?put(b,0,side+s.s*kink,mid.y):null,L=s.e.distanceTo(h),cut=bend?s.e.distanceTo(K)/(s.e.distanceTo(K)+K.distanceTo(h)):0
   // A travelling corner reaches each housing before the transverse mode
   // starts. Ramp up from zero again as the freed pendant falls slack.
   const sag=bend?0:MU*9.81*L*L/(8*Math.max(8e3,tension))
   const onset=Math.min(1,Math.max(0,(kink-far)/2.8))
   const amp=Math.min(1,run/3)*(.21*onset*Math.exp(-k/.68)+.28*loose*(1-Math.exp(-t/.08)))
   across.subVectors(h,s.e).cross(up).normalize().multiplyScalar(s.s)
   const floor=deck+.035+(REST-.035)*Math.max(0,1-run/1.5)
   for(let i=0;i<=N;i++){const f=i/N,p=P[i]
    if(i===0||i===N) p.copy(i===0?s.e:h)
    else if(bend)f<cut?p.lerpVectors(s.e,K,f/cut):p.lerpVectors(K,h,(f-cut)/(1-cut))
    else {
     const v=Math.sin(Math.PI*2*f),w=v*Math.cos(2*phase+t*3)+.36*Math.sin(Math.PI*3*f)*Math.cos(3*phase+1+t*4.4)
     p.lerpVectors(s.e,h,f).addScaledVector(across,amp*w)
     p.y=Math.max(floor,p.y+amp*.38*v*Math.sin(2*phase+t*4)-4*sag*f*(1-f)*Math.min(1,run/3))
    }
   }
   let len=0;for(let i=1;i<=N;i++)len+=P[i].distanceTo(P[i-1]);let l=0;const A=s.rope.geometry.attributes,want=len-m.pendant;let done=false
   for(let i=0;i<=N;i++){const p=P[i];if(i){const g=p.distanceTo(P[i-1]);if(!done&&l+g>=want){done=true;a.lerpVectors(P[i-1],p,(want-l)/g)}l+=g}
    t_.copy(P[Math.min(N,i+1)]).sub(P[Math.max(0,i-1)]).normalize();n1.crossVectors(up,t_).normalize();n2.crossVectors(t_,n1)
    for(let j=0;j<=M;j++){const w=j/M*6.2831853,c_=Math.cos(w),s_=Math.sin(w),z=i*(M+1)+j,nx=n1.x*c_+n2.x*s_,ny=n1.y*c_+n2.y*s_,nz=n1.z*c_+n2.z*s_;A.position.setXYZ(z,p.x+nx*RAD,p.y+ny*RAD,p.z+nz*RAD);A.normal.setXYZ(z,nx,ny,nz);A.uv.setXY(z,j/M,(l-len)/PITCH)}}
   for(const q of['position','normal','uv'])A[q].needsUpdate=true
   if(!done)a.copy(s.e);a.sub(s.e);const r=Math.max(.01,a.length());s.o.quaternion.setFromUnitVectors(X,a.divideScalar(r));s.end.position.set(r,0,0)
  }
 }}
}
