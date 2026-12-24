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
   float s=max(dot(d,solar),0.);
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
    vec3 evening=eveningAir(col,d,storm,0.);
    col=mix(col,evening,dusk);
    float a=length(d-solar);
    float disc=1.-smoothstep(.0078,.0098,a);
    vec3 glare=vec3(1.,.314,.062)*(.18*exp(-a*10.)+.39*exp(-a*50.));
    float glow=dusk*sunVisible(storm);
    col=mix(col,col*vec3(1.,.72,.46),glow*exp(-a*6.));
    col+=glow*(glare+vec3(3.,2.39,1.44)*disc);
   }
   if(night>0.){
    vec3 late=mix(nightHorizon(storm),mix(vec3(.0016,.0035,.0110),vec3(.006,.008,.013),storm),smoothstep(0.,.42,h));
    vec3 cell=floor(d*380.);
    float r=fract(sin(dot(cell,vec3(12.9898,78.233,37.719)))*43758.5453);
    float star=step(.9955,r)*(.2+.8*fract(r*91.7))*(1.-smoothstep(.2,.5,length(fract(d*380.)-.5)))*smoothstep(.02,.14,h);
    float m=length(d-solar);
    vec3 moon=vec3(.82,.86,.93)*(1.-smoothstep(.0086,.0104,m))+vec3(.10,.15,.27)*(.35*exp(-m*14.)+.55*exp(-m*80.));
    late+=(vec3(star)+moon)*(1.-smoothstep(.08,.8,storm));
    // Break up banding in the dark gradient.
    late+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)*.0012;
    col=mix(col,late,night);
   }
   col+=mix(horizonFlash(d,time,flash),strike(d),smoothstep(.0,.014,h));
   gl_FragColor=vec4(col,1.);
   #include <colorspace_fragment>
  }`
 }))
 dome.frustumCulled=false;dome.renderOrder=100
 dome.userData.sky=true;scene.add(dome)
 return (t,k,f)=>{uniforms.flash.value=f;uniforms.time.value=t;uniforms.storm.value=k}
}
