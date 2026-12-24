import * as T from 'three'
import {assets} from './assets.js'
import {panorama} from './panorama.js'
import {duskGLSL} from './dusk.js'
// Reflections and sky light for the ship. The upper half is the visible sky
// panorama, by day or at sunset. The lower half is a plain sea color, so the
// hull picks up light from below. The sun disc stays out: it has its own light.
export function daylight(scene,renderer){
 const uniforms={...assets,storm:{value:0},dusk:{value:0}}
 const room=new T.Scene()
 room.add(new T.Mesh(new T.SphereGeometry(40,48,32),new T.ShaderMaterial({uniforms,side:T.BackSide,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 ray;uniform float storm;${duskGLSL}${panorama}
  void main(){
   vec3 d=normalize(ray),up=vec3(d.x,max(d.y,.03),d.z);
   vec3 sky=panoramaAt(up,storm,3.);
   // The panorama is graded for display. Take part of the blue out for lighting.
   sky=mix(sky,vec3(dot(sky,vec3(.3,.55,.15))),mix(.42,.8,storm))*mix(vec3(1.),vec3(.95,1.02,1.02),storm);
   vec3 water=mix(vec3(.052,.112,.158),vec3(.094,.112,.122),storm);
   sky*=mix(1.12,1.18,storm);
   if(dusk>0.){
    vec3 late=eveningAir(sky,up,storm,3.);
    sky=mix(sky,mix(late,vec3(dot(late,vec3(.3,.55,.15))),.18+.4*storm),dusk);
    water=mix(water,vec3(.050,.047,.066),dusk*(1.-.6*storm));
   }
   vec3 near=mix(water,sky*.64,exp(d.y*3.6));
   vec3 full=mix(near,sky,smoothstep(-.015,.02,d.y));
   // Moonlit sky light, strong enough to read the shapes of the ship.
   full=mix(full,mix(vec3(.010,.015,.026),vec3(.040,.060,.110),smoothstep(-.1,.5,d.y)),night);
   gl_FragColor=vec4(full,1.);
  }`})))
 const filter=new T.PMREMGenerator(renderer)
 let made=null
 const last=[-1,-1,-1]
 return (...now)=>{
  // The filter runs again only after a visible change of weather or light.
  if(!now.some((k,i)=>Math.abs(k-last[i])>=.04||k!==last[i]&&(k===0||k===1)))return
  now.forEach((k,i)=>last[i]=k);[uniforms.storm.value,uniforms.dusk.value]=now
  const next=filter.fromScene(room,.01,.5,100)
  scene.environment=next.texture;made?.dispose();made=next
 }
}
