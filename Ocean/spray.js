import * as T from 'three'
import {widthAt} from './contact.js'
export function spray(scene){
 let s=78
 const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 const g=new T.BufferGeometry(),pos=[],seeds=[]
 for(let i=0;i<4300;i++){
  const x=154-43*rand()**1.6
  pos.push(x,.25,(i%2?-1:1)*(widthAt(x)+rand()*1.8))
  seeds.push(rand(),rand(),rand(),rand())
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
 const uniforms={time:{value:0},strength:{value:0},scale:{value:0}}
 const mist=new T.Points(g,new T.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,
  vertexShader:`
   attribute vec4 seed;uniform float time,strength,scale; varying float alpha;
   void main(){
    float age=fract(seed.x+time*(.72+seed.y*.46));
    float a=age*(.70+.55*seed.z);
    vec3 p=position;
    float hit=.74+.26*sin(time*3.+position.x*.42);
    p.x-=a*(5.+seed.y*11.)*strength;
    p.z+=sign(p.z)*a*(6.+seed.w*7.)*strength;
    p.y+=strength*hit*(1.+(3.4+4.5*seed.z)*a)-4.905*a*a;
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.09+seed.w*seed.w*.94)*scale/max(1.,-mv.z),1.,31.);
    alpha=strength*(1.-age*age)*(.17+.44*(1.-seed.w));
   }`,
   fragmentShader:`
    varying float alpha;
    void main(){gl_FragColor=vec4(.91,.98,1.,alpha*(1.-smoothstep(.1,.5,length(gl_PointCoord-.5))));}`
 }))
 scene.add(mist)
 return (t,k)=>{uniforms.time.value=t;uniforms.strength.value=Math.min(1.25,k/24);uniforms.scale.value=innerHeight*1.52;mist.visible=k>2}
}
