import * as T from 'three'
import {assets} from './assets.js'
// A camera-centred volume, with a wind vector in ship coordinates.
// Keep the drops out of the planar reflection pass.
export function rain(scene,cam){
 let seed=45
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const count=9400,pos=[],tip=[]
 for(let i=0;i<count;i++){
  const p=[rand(),rand(),rand()]
  pos.push(...p,...p)
  tip.push(0,1)
 }
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('tip',new T.Float32BufferAttribute(new Float32Array(tip),1))
 const uniforms={t:{value:0},amount:{value:0},wind:{value:0},night:assets.night}
 const m=new T.ShaderMaterial({
  uniforms,transparent:true,depthWrite:false,
  vertexShader:`
   attribute float tip;varying float opacity;
   uniform float t,amount,wind;
   void main(){
    vec3 w=vec3(-13.-wind,-24.,8.);
    vec3 centre=(fract(position+t*w/62.)-.5)*62.;
    float d=length(centre);
    vec3 p=centre+w*tip*(.013+.026*position.z);
    opacity=amount*(.042+.125*position.x)*(1.-tip*.9)*smoothstep(2.,8.,d)*(1.-smoothstep(23.,31.,d));
    gl_Position=projectionMatrix*viewMatrix*vec4(cameraPosition+p,1.);
   }`,
  fragmentShader:`
   varying float opacity;uniform float night;
   void main(){gl_FragColor=vec4(vec3(.83,.9,.97)*(1.-.75*night),opacity);}`
 })
 const drops=new T.LineSegments(g,m)
 drops.frustumCulled=false;drops.layers.set(1);cam.layers.enable(1)
 scene.add(drops)
 return (time,k,speed)=>{
  drops.visible=k>.28
  uniforms.t.value=time;uniforms.amount.value=T.MathUtils.smoothstep(k,.28,1)
  uniforms.wind.value=speed*.51444
 }
}
export function lightning(t,k){
 const dt=t%13.8
 const pulse=x=>Math.exp(-((dt-x)**2)/.026)
 return T.MathUtils.smoothstep(k,.36,.91)*k*k*Math.max(pulse(4.24),.78*pulse(11.45))
}
export const bolt=`
 uniform float flash;
 float path(float h){
  float u=h*9.;
  return .012*sin(4.*u)+.006*sin(12.*u)+.003*sin(28.*u)+.0013*sin(61.*u);
 }
 vec3 strike(vec3 d){
  float angle=atan(d.z,d.x);
  float aim=mod(time,13.8)<8.?-2.155:-2.86;
  float az=angle-aim;
  float h=d.y;
  float delta=az-.41*h-path(h);
  float fork=az-.41*h-path(.092)-.63*(.092-h)-.32*path(h*1.5);
  float width=clamp(.52*fwidth(delta),.00071,.00187);
  float light=exp(-abs(delta)/width)*1.9+.28*exp(-abs(delta)*243.);
  light+=.74*exp(-abs(fork)/width)*smoothstep(.013,.05,h)*(1.-smoothstep(.084,.093,h));
  float distanceToFlash=length(vec2(az,h-.14));
  return flash*vec3(.69,.8,1.)*(.043+.39*exp(-distanceToFlash*5.)
     +light*(1.-smoothstep(.096,.22,h))*smoothstep(.0,.012,h));
 }`
