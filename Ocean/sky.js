import {marineAir} from './marine-air.js'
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
  ${marineAir}
  varying vec3 ray;uniform float airWeight,time;uniform sampler2D cloud;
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
   if(skyCover>0.)col=mix(col,overcast(d),skyCover);
   vec3 skyPhoto=panoramaAt(d,storm,0.);
   skyPhoto+=vec3(1.,.94,.83)*smoothstep(.99982,.99998,s)*(1.-storm);
   // Forward scattering stays local to the sun. Thin cloud softens it.
   float glare=(1.-dusk)*(1.-smoothstep(.10,.80,skyCover));
   skyPhoto+=vec3(1.,.91,.75)*glare*(.10*pow(s,45.)+.30*pow(s,470.));
   col=mix(col,skyPhoto,newMaps.z*mix(.91,.58,skyCover));
   vec3 air=mix(horizonTint(storm),horizonAir(d,horizonTint(storm),storm),newMaps.z);
   col=mix(air,col,smoothstep(.0,mix(.064,mix(.041,.092,storm),newMaps.z),h));
   if(airWeight>0.){
    float forwardLight=marineForward(d,solar);
    vec3 horizon=marineHorizon(air,forwardLight,skyCover);
    float heightMix=1./(1.+max(0.,cameraPosition.y)/450.);
    float band=1.-smoothstep(0.,.068+.109*heightMix,h);
    // The low layer thins with altitude. Keep a single horizon colour
    // at the tangent and a gradual transition into the cloud texture.
    float nearRim=1.-smoothstep(0.,.052,h);
    vec3 skyDay=mix(col,horizon,mix(.36*band,1.,nearRim));
    float side=1.-abs(dot(d,solar));
    skyDay*=1.-vec3(.14,.055,.008)*side*smoothstep(.04,.31,h)*(1.-smoothstep(.29,.64,col.r));
    // Broad warm aureole and smaller white core, with a soft highlight shoulder.
    float spread=.11*pow(s,14.)+.28*pow(s,96.);
    skyDay+=vec3(1.,.911,.765)*spread*(1.-skyCover);
    vec3 peak=max(skyDay-.82,0.);
    skyDay=min(skyDay,.82)+peak/(1.+peak*5.6);
    // Reserve headroom for the cinema lens where the solar lobe
    // overlaps bright cloud. Only the small disc reaches full white.
    if(s>.88){
     vec3 hot=max(skyDay-.54,0.);
     vec3 held=min(skyDay,.54)+hot/(1.+hot*2.65);
     float core=smoothstep(.99982,.99998,s);
     skyDay=mix(skyDay,mix(held,vec3(1.,.992,.955),core),smoothstep(.88,.984,s));
    }
    col=mix(col,mix(horizon,skyDay,smoothstep(0.,.009,h)),airWeight);
   }
   if(dusk>0.){
    vec3 evening=eveningAir(col,d,storm,0.);
    col=mix(col,evening,dusk);
    float a=length(d-solar);
    float glow=dusk*sunVisible(storm);
    // A few flat clouds: gold where the low sun reaches them, mauve in shade.
    float veil=0.;
    vec2 at=d.xz/(h+.085)*vec2(.115,.16)+time*vec2(.00022,.0001);
    float body=layer(at);
    float low=smoothstep(.022,.085,h)*(1.-smoothstep(.34,.62,h));
    veil=smoothstep(.535,.66,body)*low;
    if(veil>0.){
     float edge=clamp((body-layer(at+normalize(solar.xz)*.028))*7.+.42,0.,1.);
     float toward=pow(.5+.5*dot(normalize(d.xz),normalize(solar.xz)),3.);
     vec3 shade=mix(vec3(.085,.075,.150),vec3(.235,.095,.105),toward);
     vec3 lit=mix(vec3(.50,.22,.26),vec3(1.08,.46,.15),toward);
     vec3 tone=mix(shade,lit,edge*edge*(1.-.55*smoothstep(.62,.78,body)));
     col=mix(col,tone,veil*.86*glow);
    }
    // The low sun is a soft gold disc, redder at its lower edge.
    float radius=.0074,disc=1.-smoothstep(radius*.93,radius*1.07,a);
    float rise=clamp((d.y-solar.y)/radius*.5+.5,0.,1.);
    vec3 face=mix(vec3(2.1,.95,.24),vec3(2.6,2.1,1.25),rise)*(1.-.22*pow(a/radius,2.));
    vec3 glare=vec3(1.,.40,.085)*(.34*exp(-a*7.)+.62*exp(-a*26.)+.55*exp(-a*110.));
    col+=glow*(1.-.6*veil)*(glare+face*disc);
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
