import * as T from 'three'
import {details} from './details.js'
export function sky(scene){
 const uniforms={time:{value:0},cloud:{value:details()}}
 const dome=new T.Mesh(new T.SphereGeometry(14500,48,24),new T.ShaderMaterial({
  uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  fragmentShader:`
  varying vec3 ray;uniform float time;uniform sampler2D cloud;
  void main(){
   vec3 d=normalize(ray);
   float h=max(0.,d.y);
   vec3 col=mix(vec3(.66,.81,.95),vec3(.045,.245,.63),1.-exp(-h*4.4));
   float s=max(dot(d,normalize(vec3(.65,.76,.25))),0.);
   col+=vec3(1.,.87,.68)*(.45*pow(s,13.)+.9*pow(s,220.)+smoothstep(.99985,.99995,s));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 }))
 dome.frustumCulled=false;dome.renderOrder=100
 scene.add(dome)
 return t=>uniforms.time.value=t
}
