import * as T from 'three'
import {DECK} from './carrier.js'
import outline from '../Ford/Data/Deck.csv'
// Night lights of the ship: blue deck edge lights, the lit landing area with its
// red drop lights down the stern, a masthead light and lit windows. A visual
// layout, not a copy of the real lighting plan. One draw call for all lamps.
// Ship model coordinates: X forward from the stern, Y up, Z starboard.
const HEIGHT=20.2,HALF=16.67,ORIGIN=new T.Vector2(60.83,-1.83),ANGLE=9.09*Math.PI/180
const corners=outline.trim().split('\n').slice(1).map(l=>l.split(',').slice(1,3).map(Number))
function inside(x,z){
 let hit=false
 for(let i=0,j=corners.length-1;i<corners.length;j=i++){
  const [a,b]=corners[i],[c,d]=corners[j]
  if(b>z!==d>z&&x<(c-a)*(z-b)/(d-b)+a)hit=!hit
 }
 return hit
}
function layout(mast){
 const list=[],add=(x,y,z,color,size)=>list.push({x,y,z,color,size})
 // Edge lamps, a little inboard of the edge of the deck.
 corners.forEach(([x,z],i)=>{
  const [u,v]=corners[(i+1)%corners.length],length=Math.hypot(u-x,v-z),n=Math.max(1,Math.round(length/9))
  for(let k=0;k<n;k++){
   const px=x+(u-x)*k/n,pz=z+(v-z)*k/n
   let nx=-(v-z)/length*.7,nz=(u-x)/length*.7
   if(!inside(px+nx,pz+nz)){nx=-nx;nz=-nz}
   add(px+nx,HEIGHT,pz+nz,[.08,.32,1],.9)
  }
 })
 // The angled landing area: s along the landing line, off to port.
 const at=(s,off)=>[ORIGIN.x+s*Math.cos(ANGLE)-off*Math.sin(ANGLE),ORIGIN.y-s*Math.sin(ANGLE)-off*Math.cos(ANGLE)]
 let stern=null
 for(let s=-75;s<=183;s+=7.5)for(const [off,color,size] of [[0,[1,.82,.45],.75],[-HALF,[.75,.82,.9],.55],[HALF,[.75,.82,.9],.55]]){
  const [x,z]=at(s,off)
  if(!inside(x,z))continue
  if(!off&&!stern)stern=[x,z]
  add(x,HEIGHT,z,color,size)
 }
 if(stern)for(let y=HEIGHT-2;y>8;y-=2)add(stern[0]-3,y,stern[1],[1,.06,.03],.8)
 if(mast)add(mast.x,mast.y+.6,mast.z,[1,.05,.02],1.8)
 return list
}
export function nightLights(model){
 model.updateMatrixWorld(true)
 const inverse=model.matrixWorld.clone().invert(),mast=model.getObjectByName('Mast')
 let top=null
 if(mast){const box=new T.Box3().setFromObject(mast).applyMatrix4(inverse),c=box.getCenter(new T.Vector3());top={x:c.x,y:box.max.y,z:c.z}}
 const list=layout(top),geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(list.flatMap(l=>[l.x,l.y,l.z]),3))
 geometry.setAttribute('tint',new T.Float32BufferAttribute(list.flatMap(l=>l.color),3))
 geometry.setAttribute('size',new T.Float32BufferAttribute(list.map(l=>l.size),1))
 const uniforms={amount:{value:0},px:{value:800},storm:{value:0}}
 const points=new T.Points(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`attribute vec3 tint;attribute float size;uniform float px,storm,amount;varying vec3 c;
  void main(){
   vec4 v=modelViewMatrix*vec4(position,1.);
   float w=size*px/-v.z,q=clamp(w,3.5,70.);
   c=tint*amount*min(1.,.55+w/q*.45)*exp(-storm*length(v.xyz)*.0014);
   gl_PointSize=q;v.z+=.3;gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c*(exp(-r*r*12.)*1.5+exp(-r*4.)*.3)*(1.-r),1.);
   #include <colorspace_fragment>
  }`}))
 points.name='DeckLights';points.layers.set(DECK);points.renderOrder=3;points.visible=false
 model.add(points)
 // Windows and lamp glass glow from inside.
 const glass=new Map()
 model.traverse(o=>{if(o.isMesh)for(const m of [o.material].flat())if(/^(Glass|Lamp_Glass)/.test(m.name))glass.set(m,m.emissive.clone())})
 const warm=new T.Color(1,.55,.22)
 let last=-1
 return (night,pixels,storm)=>{
  uniforms.amount.value=night;uniforms.px.value=pixels;uniforms.storm.value=storm;points.visible=night>.01
  if(night===last)return
  last=night
  for(const [m,day] of glass)m.emissive.copy(day).lerp(warm,night*(m.name.startsWith('Lamp')?.9:.45))
 }
}
