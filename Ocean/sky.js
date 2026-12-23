import {duskGLSL} from './dusk.js'
import {assets} from './assets.js'
import {panorama} from './panorama.js'
import {offshore} from './offshore.js'
import {bolt} from "./weather.js"
import {clouds} from "./clouds.js"
import * as T from 'three'
import {details} from './details.js'
export function sky(scene){
 const uniforms={...assets,flash:{value:0},storm:{value:0},time:{value:0},cloud:{value:details()}}
 const dome=new T.Mesh(new T.SphereGeometry(14500,48,24),new T.ShaderMaterial({
  uniforms,side:T.BackSide,depthWrite:false,
  vertexShader:`varying vec3 ray;
  void main(){ray=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
  fragmentShader:`
  varying vec3 ray;uniform float time;uniform sampler2D cloud;
  uniform vec4 newMaps; ${duskGLSL}${panorama}${clouds}${bolt}${offshore}
  void main(){
   vec3 d=normalize(ray);
   float h=max(0.,d.y);
   vec3 col=mix(vec3(.66,.81,.95),vec3(.045,.245,.63),1.-exp(-h*4.4));
   float s=max(dot(d,normalize(vec3(.65,.76,.25))),0.);
   col+=vec3(1.,.87,.68)*(.45*pow(s,13.)+.9*pow(s,220.)+smoothstep(.99985,.99995,s));
   vec2 u=d.xz/(h+.031)*.079+vec2(time*.00075,.17);
   float a=texture2D(cloud,u).b*.71+texture2D(cloud,u*2.83).b*.23+texture2D(cloud,u*8.).b*.06;
   float shade=texture2D(cloud,u+vec2(.009,.012)).b;
   float amount=smoothstep(.56,.69,a)*smoothstep(.006,.075,h);
   col=mix(col,mix(vec3(.65,.74,.84),vec3(1.,.987,.95),smoothstep(.43,.68,shade)),amount);
   if(storm>0.)col=mix(col,overcast(d),storm);
   vec3 skyPhoto=panoramaAt(d,storm,0.);
   skyPhoto+=vec3(1.,.94,.83)*smoothstep(.99982,.99998,s)*(1.-storm);
   col=mix(col,skyPhoto,newMaps.z*mix(.91,.58,storm));
   vec3 air=mix(horizonTint(storm),horizonAir(d,horizonTint(storm),storm),newMaps.z);
   col=mix(air,col,smoothstep(.0,mix(.064,mix(.041,.092,storm),newMaps.z),h));
   if(dusk>0.){
    vec3 evening=twilight(d,storm,0.);
    vec3 cloudsAtDusk=col*vec3(.76,.58,.61)+evening*.27;
    evening=mix(evening,cloudsAtDusk,storm*.87);
    col=mix(col,evening,dusk);
    float a=length(d-solar);
    float disc=1.-smoothstep(.0066,.0085,a);
    vec3 glare=vec3(1.,.37,.095)*(.32*exp(-a*10.)+.72*exp(-a*50.));
    col+=dusk*sunVisible(storm)*(glare+vec3(4.,3.05,1.6)*disc);
   }
   col+=mix(horizonFlash(d,time,flash),strike(d),smoothstep(.0,.014,h));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 }))
 dome.frustumCulled=false;dome.renderOrder=100
 scene.add(dome)
 return (t,k,f)=>{uniforms.flash.value=f;uniforms.time.value=t;uniforms.storm.value=k}
}
