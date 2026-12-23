import * as T from 'three'
import {assets} from './assets.js'
import {panorama} from './panorama.js'
// Reflections and sky light for the ship. The upper half is the visible sky
// panorama. The lower half is a plain sea color, so the hull picks up blue
// or gray from below. The sun disc stays out, because it has its own light.
export function daylight(scene,renderer){
 const uniforms={...assets,storm:{value:0}}
 const room=new T.Scene()
 room.add(new T.Mesh(new T.SphereGeometry(40,48,32),new T.ShaderMaterial({uniforms,side:T.BackSide,
  vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 ray;uniform float storm;${panorama}
  void main(){
   vec3 d=normalize(ray);
   vec3 sky=panoramaAt(vec3(d.x,max(d.y,.03),d.z),storm,3.);
   // The panorama is graded for display. Take part of the blue out for lighting.
   sky=mix(sky,vec3(dot(sky,vec3(.3,.55,.15))),mix(.42,.8,storm))*mix(vec3(1.),vec3(.95,1.02,1.02),storm);
   vec3 water=mix(vec3(.052,.112,.158),vec3(.094,.112,.122),storm);
   vec3 near=mix(water,sky*.72,exp(d.y*3.6));
   gl_FragColor=vec4(mix(near,sky*mix(1.12,1.18,storm),smoothstep(-.015,.02,d.y)),1.);
  }`})))
 const filter=new T.PMREMGenerator(renderer)
 let last=null,made=null
 return k=>{
  // The filter runs again only after a visible change of weather.
  if(last!==null&&Math.abs(k-last)<.04&&!(k!==last&&(k===0||k===1)))return
  last=k;uniforms.storm.value=k
  const next=filter.fromScene(room,.01,.5,100)
  scene.environment=next.texture;made?.dispose();made=next
 }
}
