// Flight deck finish. Coarse traffic wear is visible at altitude in every light.
// S52 grains and individual scuffs still resolve only at close range.
import placement from './placement.json' with {type:'json'}
import * as T from 'three'
// Half the height of the picture, in metres, where the ground is. A person's view of the
// deck 9 m ahead is 4 m, a camera beside the island is 17 m and more.
export const NEAR=4.5,FAR=17
const N=512,TILE=.62 // one tile of grit in metres, 1.2 mm to a pixel
// The hangar floor and the bays are left as they are.
const kinds=[[/^(Non-Skid|Deck_Gray|Buff_Deck)/,0],[/^Marking_/,1],[/^Catapult_Track/,2]]
export const kindOf=name=>kinds.find(([p])=>p.test(name||''))?.[1]??-1

// Angular grains pressed into paint. rg: slope. b: how light each grain is. a: height.
// b and a average to one half, so that the far mips change nothing.
export function grains(n=N){
 let s=7801
 const rnd=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 const h=new Float32Array(n*n),tone=new Float32Array(n*n).fill(.38)
 for(let k=0;k<n*n*.085;k++){
  const x=rnd()*n,y=rnd()*n,big=rnd()**3,r=1.1+3.1*big,a=rnd()*3.1416,c=Math.cos(a),q=Math.sin(a),long=1+.7*rnd(),top=.35+.65*big+.15*rnd(),light=rnd()
  for(let j=Math.floor(y-r*long);j<=y+r*long;j++)for(let i=Math.floor(x-r*long);i<=x+r*long;i++){
   const u=((i-x)*c+(j-y)*q)/long,v=(j-y)*c-(i-x)*q
   // Between a square and a circle, with a flat top: crushed stone, not beads.
   const d=Math.max(Math.hypot(u,v),(Math.abs(u)+Math.abs(v))*.78)/r
   if(d>=1)continue
   const z=top*Math.min(1,(1-d)*2.3),at=((j%n+n)%n)*n+(i%n+n)%n
   if(z>h[at]){h[at]=z;tone[at]=.25+.6*light*light+.15*big}
  }
 }
 const level=a=>{const m=a.reduce((x,y)=>x+y,0)/a.length,top=Math.sqrt(a.reduce((x,y)=>x+(y-m)**2,0)/a.length);return a.map(v=>Math.max(0,Math.min(1,.5+(v-m)/top*.17)))}
 const H=level(h),B=level(tone),out=new Uint8Array(n*n*4),byte=v=>Math.max(0,Math.min(255,Math.round(v)))
 for(let i=0;i<n*n;i++){
  const x=i%n,j=i-x
  out[4*i]=byte(127.5+(h[j+(x+n-1)%n]-h[j+(x+1)%n])*105)
  out[4*i+1]=byte(127.5+(h[(i+n*n-n)%(n*n)]-h[(i+n)%(n*n)])*105)
  out[4*i+2]=byte(B[i]*255);out[4*i+3]=byte(H[i]*255)
 }
 return out
}

// Where the nearest tie-down is, for scuffs and grime around it. One texel is half a metre
// and holds the way to the closest one, up to 1.5 m, and a number of its own.
const CELL=.5,W=700,D=200,X0=-10,Z0=-50,REACH=1.5
export function tieDowns(points){
 const map=new Uint8Array(W*D*4),best=new Float32Array(W*D).fill(REACH)
 points.forEach(([x,z],n)=>{
  const ci=Math.floor((x-X0)/CELL),cj=Math.floor((z-Z0)/CELL)
  for(let j=cj-3;j<=cj+3;j++)for(let i=ci-3;i<=ci+3;i++){
   if(i<0||j<0||i>=W||j>=D)continue
   const u=x-X0-(i+.5)*CELL,v=z-Z0-(j+.5)*CELL,far=Math.hypot(u,v),at=j*W+i
   if(far>=best[at])continue
   best[at]=far
   map.set([Math.round((u/REACH*.5+.5)*255),Math.round((v/REACH*.5+.5)*255),1+n*97%255,255],at*4)
  }
 })
 return map
}
// In model metres, like the rest positions in the GLB. Bake once into alpha.
// RGB stays intact for nearest-hole lookups (blue is zero wherever no hole
// was found). Stamps overlap softly and have no hard edge at either end.
export function deckTraffic(map,rows,position,parking){
 for(let k=3;k<map.length;k+=4)map[k]=0
 function mark(x,z,dx,dz,length,width,strength){
  const rx=Math.abs(dx)*length+Math.abs(dz)*width,rz=Math.abs(dz)*length+Math.abs(dx)*width
  const start=(v,r,origin)=>Math.max(0,Math.floor((v-r-origin)/CELL))
  for(let j=start(z,rz,Z0);j<D&&Z0+j*CELL<=z+rz;j++){
   for(let i=start(x,rx,X0);i<W&&X0+i*CELL<=x+rx;i++){
    const u=X0+(i+.5)*CELL-x,v=Z0+(j+.5)*CELL-z
    const weight=1-((dx*u+dz*v)/length)**2-((dx*v-dz*u)/width)**2
    if(weight<=0)continue
    const a=4*(j*W+i)+3
    map[a]+=Math.round((255-map[a])*strength*weight*weight)
   }
  }
 }
 for(const r of rows){
  if(r.type!=='wire'&&!/^shuttle_/.test(r.id))continue
  const {x,z}=position(r.node),[dx,,dz]=r.axis
  const along=(s,l,w,k,side=0)=>mark(x+dx*s-dz*side,z+dz*s+dx*side,dx,dz,l,w,k)
  if(r.type==='wire'){
   mark(x,z,-dz,dx,15,1.35,.28)
   if(r.id!=='wire_1')continue
   // Same 58 cm port offset from the wire midpoint as flight.js.
   along(22,61,8,.57,-.58)
   for(const side of [-2.1,2.1]){
    along(8,35,1.95,.89,side-.58)
    along(53,59,1.25,.46,side-.58)
   }
  }else{
   along(0,19,5,.44)
   for(const side of [-2.1,2.1])along(24,53,1.15,.58,side)
  }
 }
 for(const {x,y,heading} of parking){
  const a=-heading*Math.PI/180
  mark(x,-y,Math.cos(a),Math.sin(a),6,3.8,.43)
 }
 return map
}

// The middle of every hole, from the dark triangles of the tie-downs.
export function holes(root,inside){
 const found=new Map(),p=new T.Vector3(),q=new T.Vector3()
 root.getObjectByName('TieDowns')?.traverse(o=>{
  if(!o.isMesh||!/^Dark/.test(o.material.name))return
  const at=o.geometry.attributes.position,index=o.geometry.index,M=new T.Matrix4().multiplyMatrices(inside,o.matrixWorld)
  for(let i=0;i<index.count;i+=3){
   p.set(0,0,0)
   for(let k=0;k<3;k++)p.add(q.fromBufferAttribute(at,index.getX(i+k)))
   p.divideScalar(3).applyMatrix4(M)
   let own=null
   for(let a=-1;a<2&&!own;a++)for(let b=-1;b<2&&!own;b++){const c=found.get((Math.round(p.x*2)+a)*4096+Math.round(p.z*2)+b);if(c&&Math.hypot(c.x/c.n-p.x,c.z/c.n-p.z)<.4)own=c}
   if(!own)found.set(Math.round(p.x*2)*4096+Math.round(p.z*2),own={x:0,z:0,n:0})
   own.x+=p.x;own.z+=p.z;own.n++
  }
 })
 return [...found.values()].map(c=>[c.x/c.n,c.z/c.n])
}

const texture=(data,w,h,smooth)=>{
 const t=new T.DataTexture(data,w,h)
 if(smooth){t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter}
 t.needsUpdate=true
 return t
}
// Before wetness(): that keeps what is set here and adds the water on top.
export function deckGrit(root,renderer,shared){
 root.updateMatrixWorld(true)
 const inside=root.matrixWorld.clone().invert(),stone=texture(grains(),N,N,true)
 stone.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 const map=tieDowns(holes(root,inside))
 const rows=root.getObjectByName('CVN78_Ford').userData.motions
 deckTraffic(map,rows,name=>root.getObjectByName(name).position,Object.values(placement.layouts.B))
 const traffic=texture(map,W,D,true)
 traffic.wrapS=traffic.wrapT=T.ClampToEdgeWrapping
 const uniforms={gritMap:{value:stone},gritHoles:{value:traffic},gritOn:{value:1},gritNoise:shared.detail,gritEvening:shared.eveningStrength,
  gritOrigin:{value:new T.Vector2(root.position.x,root.position.z)}}
 const seen=new Set()
 root.traverse(o=>{
  for(const m of o.isMesh?[o.material].flat():[]){
   const kind=kindOf(m.name)
   if(kind<0||seen.has(m))continue
   seen.add(m)
   m.userData.variant='grit'
   m.onBeforeCompile=shader=>edit(shader,{...uniforms,gritKind:{value:kind}})
  }
 })
 return {set on(v){uniforms.gritOn.value=v?1:0},get on(){return uniforms.gritOn.value>0}}
}
function edit(shader,uniforms){
 Object.assign(shader.uniforms,uniforms)
 shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
  varying float gritHalf;`).replace('#include <project_vertex>',`#include <project_vertex>
  gritHalf=-mvPosition.z/projectionMatrix[1][1];`)
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
  varying float gritHalf;uniform float gritOn,gritKind,gritEvening;uniform vec2 gritOrigin;uniform sampler2D gritMap,gritHoles,gritNoise;
  float gritHash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}`)
 .replace('#include <map_fragment>',`#include <map_fragment>
  float gritFinish=0.,gritMetal=0.,gritNear=0.,gritSmooth=0.,gritFlat=0.;vec2 gritSlope=vec2(0.);
  {
   vec2 g=aboard.xz,gx=dFdx(g),gy=dFdy(g);
   vec3 gn=normalize(cross(dFdx(aboard),dFdy(aboard)));
   gritNear=gritOn*(1.-smoothstep(${NEAR.toFixed(1)},${FAR.toFixed(1)},gritHalf))*smoothstep(.85,.97,abs(gn.y));
   // aboard is relative to the sea's ship group. Correct for the model's
   // translation when addressing the baked map, also for the scuff rings.
   vec2 cellAt=(g-gritOrigin-vec2(${X0.toFixed(1)},${Z0.toFixed(1)}))/${CELL.toFixed(1)};
   float deckSurface=smoothstep(19.7,19.97,aboard.y)*smoothstep(.85,.97,abs(gn.y));
   if(deckSurface>0.){
    vec2 grid=vec2(${W}.0,${D}.0);
    float tracks=textureGrad(gritHoles,cellAt/grid,gx/(grid*${CELL.toFixed(1)}),gy/(grid*${CELL.toFixed(1)})).a;
    // Broad mottling from wet.js survives the close grain fade. Resolve
    // individual streaks in the angled landing area only on detailed tiers.
    float streak=0.;
    if(gritNear>0. && tracks>.01){
     const mat2 stripe=mat2(.9874,.1583,-.1583,.9874);
     vec2 scale=vec2(33.,2.35);
     streak=gritNear*(textureGrad(gritNoise,stripe*g/scale,stripe*gx/scale,stripe*gy/scale).b-.5);
    }
    float useMask=clamp(tracks*(1.+streak*1.8+(broad-.5)*.6),0.,1.);
    float paint=step(.5,gritKind)-step(1.5,gritKind);
    float rail=step(1.5,gritKind);
    float coat=mix(.72+.38*(broad-.5),.98,paint);
    coat=mix(coat,.92,rail)*(1.-useMask*mix(.46,.20,paint));
    diffuseColor.rgb*=mix(1.,coat,deckSurface);
    gritFinish=deckSurface*(.025-.105*paint-.19*rail-.095*useMask+.08*(broad-.5));
    // Low sun picks up burnished rails and traffic on the non-skid.
    // Reuse the landing and taxi maps so the sheen follows the tyre marks.
    float grazing=gritEvening*deckSurface;
    gritFinish-=grazing*(.028+.095*rail+.056*paint+.098*useMask);
    gritMetal=deckSurface*rail*(.42+.15*grazing);
   }
   // Reads name their own gradients, as they stand inside a condition.
   if(gritNear>0.){
    const mat2 turn=mat2(.788,.616,-.616,.788),run=mat2(.9885,.1513,-.1513,.9885);
    #define GRIT(map,m,scale) textureGrad(map,(m)*g/(scale),(m)*gx/(scale),(m)*gy/(scale))
    const mat2 one=mat2(1.);
    vec4 fine=GRIT(gritMap,one,${TILE.toFixed(2)}),coarse=GRIT(gritMap,turn,1.83);
    float broad1=GRIT(gritNoise,one,9.7).b-.5,broad2=GRIT(gritNoise,turn,2.9).b-.5,small=GRIT(gritNoise,turn,.77).b-.5;
    // Everything here is dragged and driven fore and aft, or along the landing area.
    float drag=GRIT(gritNoise,mat2(1.,0.,0.,9.),7.9).b-.5;
    // Thin scratches of chains, hooks and tow bars.
    float scratch=GRIT(gritNoise,mat2(1.,.06,-1.6,34.),8.3).b-.5;
    vec2 r=run*g;
    float roll=textureGrad(gritNoise,vec2(r.x/23.,r.y/1.9),vec2((run*gx).x/23.,(run*gx).y/1.9),vec2((run*gy).x/23.,(run*gy).y/1.9)).b-.5;
    float peak=(fine.a-.5)*1.3+(coarse.a-.5)*.7,speck=(fine.b-.5)*1.2+(coarse.b-.5)*.8;
    // Traffic takes the ridges down.
    float worn=smoothstep(.04,.30,broad1*.8+broad2*.5+drag*.5);
    // Dry pale scuffs lie on the high grains only.
    float scuff=smoothstep(.08,.42,drag*.8+scratch*.45+small*.28+peak*.22)*smoothstep(-.16,.24,broad1+broad2*.35);
    scuff=max(scuff,smoothstep(.27,.40,scratch+drag*.25+peak*.10)*.75);
    float rubber=smoothstep(.10,.36,roll+scratch*.20+small*.15-peak*.12);
    // Drips of oil and hydraulic fluid: at most one in a cell.
    float oil=0.;
    for(int k=0;k<2;k++){
     float size=k==0?2.3:.9;vec2 cell=floor(g/size+float(k)*7.3),in1=fract(g/size+float(k)*7.3);
     float h=gritHash(cell+float(k)*31.);
     if(h>.45)continue;
     vec2 c=vec2(.3+.4*gritHash(cell+3.1),.3+.4*gritHash(cell+8.7));
     float wide=(.025+.115*h*h*5.)/(k==0?1.:.8),far=length(in1-c)+small*.10;
     oil=max(oil,(1.-smoothstep(wide*.55,wide,far))*(.45+.55*gritHash(cell+5.5)));
    }
    // Weld lines of the plates: 12.2 by 3.05 m, an estimate.
    vec2 plate=vec2(g.x+mod(floor(g.y/3.05),2.)*6.1,g.y);
    vec2 off=abs(fract(plate/vec2(12.2,3.05)+.5)-.5)*vec2(12.2,3.05)+small*.012;
    float thick=max(.007,gritHalf*.0022),weld=(1.-smoothstep(thick*.4,thick,min(off.x,off.y)))*.007/thick;
    // Around a tie-down: chains and hooks scrape a pale ring, the hole gathers grime.
    ivec2 cellId=ivec2(floor(cellAt));
    vec4 hole=all(greaterThanEqual(cellId,ivec2(0)))&&cellId.x<${W}&&cellId.y<${D}&&aboard.y>19.?texelFetch(gritHoles,cellId,0):vec4(0.);
    float ring=0.,grime=0.;
    if(hole.b>0.){
     vec2 way=(hole.rg*2.-1.)*${REACH.toFixed(1)}+(floor(cellAt)+.5-cellAt)*${CELL.toFixed(1)};
     float far=length(way*vec2(.55,1.))+small*.14+scratch*.10;
     ring=(1.-smoothstep(.14,.26+.42*hole.b,far))*smoothstep(-.22,.26,small*.5+scratch*.8+peak*.40)*(.40+.60*hole.b);
     grime=(1.-smoothstep(.12,.30,far))*(1.-ring);
    }
    vec3 bed=diffuseColor.rgb;
    if(gritKind<.5||gritKind>1.5){
     float metal=step(1.5,gritKind);
     vec3 dust=vec3(.345,.342,.335);
     bed*=1.+speck*.95+peak*.55;
     bed*=1.+broad2*.34+small*.26;
     bed=mix(bed,dust*(.8+speck*.7),clamp(scuff*.46+ring*.72*(1.-metal),0.,.78)*(1.-metal*.5));
     bed*=mix(vec3(1.),vec3(.50,.49,.50),rubber*.62);
     bed*=mix(vec3(1.),vec3(.42,.39,.36),oil*.85);
     bed*=mix(vec3(1.),vec3(.55,.52,.48),grime*.8+weld*.5);
     // A few small places are down to primer, with rust.
     float bare=smoothstep(.37,.45,small+broad2*.40+peak*.16+ring*.14)*(1.-metal);
     bed=mix(bed,vec3(.125,.078,.056)*(1.+speck),bare*.62);
     gritFlat=clamp(worn*.55+scuff*.25+oil*.5,0.,.85);
     gritSmooth=oil*.14+worn*.03+rubber*.06;
    }else{
     // Paint goes first from the high grains, then where wheels and chains pass.
     float gone=smoothstep(.23,.40,small*.50+drag*.42+scratch*.42+broad2*.30+peak*.55+ring*.12+rubber*.05);
     bed*=1.+speck*.20+peak*.22+small*.16;
     bed=mix(bed,vec3(.118,.122,.126)*(1.+speck*1.1+peak*.5),gone*.88);
     bed*=mix(vec3(1.),vec3(.52,.50,.49),rubber*.55);
     bed*=mix(vec3(1.),vec3(.50,.46,.42),oil*.75+grime*.35);
     bed*=1.-weld*.35;
     gritFlat=.25*(1.-gone);gritSmooth=oil*.12-gone*.04;
    }
    diffuseColor.rgb=mix(diffuseColor.rgb,max(bed,0.),gritNear);
    gritSlope=(1.+.22*deckSurface)*((fine.rg-.5)*1.55+(coarse.rg-.5)*turn*.9)*(gritKind>.5&&gritKind<1.5?.6:1.)*(1.-.45*gritFlat)*(1.-.5*oil);
    #undef GRIT
   }
  }`)
 .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(roughnessFactor-gritSmooth*gritNear+gritFinish,.2,1.);`)
 .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
  metalnessFactor=mix(metalnessFactor,1.,gritMetal);`)
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(gritNear>0.){
   normal=normalize(mix(normal,nonPerturbedNormal,gritFlat*gritNear));
   normal=normalize(normal+mat3(viewMatrix)*vec3(gritSlope.x,0.,gritSlope.y)*gritNear*faceDirection);
  }`)
}
