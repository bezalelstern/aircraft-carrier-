import * as T from 'three'
import {FLASH} from './fittings.js'
// The light that deck lamps throw on the deck around them. A coarse map of the deck names the
// nearest lamp for every place, so that a pixel works out one lamp and not all 137. The light
// goes through the relief of the deck, which is what makes a low lamp look real.
const CELL=2,X0=-4,Z0=-48,W=174,H=48,REACH=3.4
const PAINT=/^(Non-Skid|Marking|Catapult_Track|Blast_Deflector|Runout|Buff_Deck|Deck_Gray)/
export function lampPools({model,table,tints,uniforms}){
 const lamps=[]
 table.groups.forEach((g,k)=>{if(g.fit==='flush'||g.fit==='edge')g.lights.forEach((p,i)=>lamps.push({p,k,turn:tints.at(k,i).turn}))})
 const data=new Float32Array(W*H*4)
 for(let j=0;j<H;j++)for(let i=0;i<W;i++){
  const x=X0+(i+.5)*CELL,z=Z0+(j+.5)*CELL
  let best=null,near=REACH+CELL
  for(const l of lamps){const d=Math.hypot(l.p[0]-x,l.p[2]-z);if(d<near){near=d;best=l}}
  data.set(best?[best.p[0],best.p[2],best.k,best.turn]:[0,0,-1,-1],(j*W+i)*4)
 }
 const map=new T.DataTexture(data,W,H,T.RGBAFormat,T.FloatType);map.needsUpdate=true
 const own={lampMap:{value:map},lampPool:{value:table.groups.map(()=>new T.Vector3())},lampClock:uniforms.time}
 const aim=table.groups.find(g=>g.id==='landing_center').facing,l=Math.hypot(aim[0],aim[2]),aims=table.groups.map(g=>g.facing&&g.facing!=='own'?1:0)
 const code=`
  if(beamSpot.y>19.4&&beamSpot.y<20.5){
   ivec2 at=ivec2((beamSpot.xz-vec2(${X0}.,${Z0}.))/${CELL}.);
   vec4 near=texelFetch(lampMap,clamp(at,ivec2(0),ivec2(${W-1},${H-1})),0);
   vec2 off=near.xy-beamSpot.xz;float flat_=length(off);
   if(near.z>=0.&&flat_<${REACH}){
    int who=int(near.z+.5);
    vec3 pool=lampPool[who];
    if(pool.r+pool.g+pool.b>.0004){
     vec3 up=normalize(geometryNormal*(mat3(viewMatrix)*mat3(outOfModel))),to=vec3(off.x,.13,off.y);float far=length(to);to/=far;
     float ahead=dot(-to.xz,vec2(${(aim[0]/l).toFixed(4)},${(aim[2]/l).toFixed(4)}));
     // A slot throws a tongue of light aft, a dome shines to all sides.
     float lobe=lampAims[who]>.5?.05+1.5*pow(max(ahead,0.),3.):.55;
     float edge=1.-flat_/${REACH};
     reflectedLight.directDiffuse+=pool*lampFlash(near.w,lampClock)*(lobe*max(0.,dot(up,to))*edge*edge/(far*far+.03))*BRDF_Lambert(material.diffuseColor);
    }
   }
  }`
 const seen=new WeakSet()
 // Before the floodlights take the materials over: beamSpot is theirs.
 model.getObjectByName('FlightDeck')?.parent.traverse(o=>{
  if(!o.isMesh)return
  for(const m of [o.material].flat()){
   if(seen.has(m)||!m.isMeshStandardMaterial||!PAINT.test(m.name))continue
   seen.add(m)
   const edit=Object.hasOwn(m,'onBeforeCompile')?m.onBeforeCompile:null,key=Object.hasOwn(m,'customProgramCacheKey')?m.customProgramCacheKey:null
   m.onBeforeCompile=(s,gl)=>{
    edit?.call(m,s,gl);Object.assign(s.uniforms,own)
    s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
     uniform highp sampler2D lampMap;uniform vec3 lampPool[${table.groups.length}];uniform float lampClock;
     const float lampAims[${table.groups.length}]=float[${table.groups.length}](${aims.map(a=>a+'.').join()});${FLASH}`)
     .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>${code}`)
   }
   m.customProgramCacheKey=()=>'pools '+(key?key.call(m):edit?edit.toString():'')
   m.needsUpdate=true
  }
 })
 return {lamps:lamps.length,update(levels){own.lampPool.value.forEach((v,k)=>{const g=table.groups[k];if(g.fit==='flush'||g.fit==='edge')v.fromArray(tints.at(k,0).tint).multiplyScalar(levels[k]*(g.fit==='edge'?.24:.85))})}}
}
