import {follow} from "./motion.js"
import {wake} from "./wake.glsl.js"
import {widths,hullGLSL,bowGLSL} from "./contact.js"
import {Reflector} from "three/addons/objects/Reflector.js"
import {details} from "./details.js"
import {spectrum} from "./spectrum.js"
import * as T from 'three'
export function ocean(scene,ship){
 // Stretch grid spacing with distance from the waterline.
 const grid=new T.PlaneGeometry(2,2,320,240),pos=grid.attributes.position
 for(let i=0;i<pos.count;i++){
  let x=pos.getX(i),y=pos.getY(i)
  pos.setXY(i,x*186+12500*x**13,y*85+12500*y**11)
 }
 const fft=spectrum()
 const uniforms={beam:{value:widths()},detail:{value:details()},wave:{value:fft.tex},time:{value:0},travel:{value:0},knots:{value:0}}
 const vertexShader=`
 uniform mat4 textureMatrix; varying vec4 mirror;
 varying vec3 p;
 uniform float time,travel,knots;
 uniform sampler2D wave,detail;
 ${hullGLSL}${bowGLSL}
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  p.y+=texture2D(wave,(p.xz+vec2(travel,0.))/160.).r;
  p.y+=1.85*bow(p.xz,smoothstep(0.,28.,knots));
  mirror=textureMatrix*vec4(position,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
 const fragmentShader=`
 uniform sampler2D tDiffuse; varying vec4 mirror;
 varying vec3 p;
 uniform float time,travel,knots;
 uniform sampler2D wave,detail;
 ${hullGLSL}${bowGLSL}
 void main(){
  vec3 col=vec3(.008,.107,.23);
  vec2 q=p.xz+vec2(travel,0.);
  vec2 slope=texture2D(wave,q/160.).gb+texture2D(wave,q.yx/42.+time*.014).bg*.99;
  slope+=(texture2D(detail,q/69.+vec2(.022,.006)*time).rg-.5)*.42;
  slope+=(texture2D(detail,q.yx/24.-vec2(.018,.036)*time).gr-.5)*.29;
  slope+=(texture2D(detail,q/6.+time*.07).rg-.5)*.20;
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 V=normalize(cameraPosition-p),R=reflect(-V,N);
  float f=.025+.975*pow(1.-clamp(dot(N,V),0.,1.),4.5);
  vec3 sky=mix(vec3(.38,.61,.89),vec3(.074,.29,.62),smoothstep(.0,.55,R.y));
  col=mix(vec3(.001,.046,.127)+vec3(.0,.027,.04)*N.z,sky,f*.43);
  vec2 uv=mirror.xy/mirror.w+N.xz*vec2(.083,.265);
  vec3 reflected=texture2D(tDiffuse,clamp(uv,.001,.999)).rgb;
  float edge=smoothstep(0.,.04,min(min(uv.x,uv.y),min(1.-uv.x,1.-uv.y)));
  col=mix(col,reflected*f*.86+vec3(.001,.026,.058)*(1.-f),.52*edge*(1.-smoothstep(.40,.62,reflected.b)));
  float shine=max(dot(R,normalize(vec3(.65,.76,.25))),0.);
  col+=vec3(1.,.89,.72)*(pow(shine,1200.)*2.8+pow(shine,60.)*.064);
  col=mix(col,vec3(.55,.72,.88),1.-exp(-max(0.,length(cameraPosition-p)-410.)*.00031));
  float gap=sideGap(p.xz);
  if(gap<-.65)discard;
  vec2 flow=q*vec2(.62,1.);
  float a=texture2D(detail,flow/29.+time*.014).b;
  float b=texture2D(detail,flow/8.-time*.04).b;
  float grain=texture2D(detail,flow/3.5).a;
  float foamNoise=(a-.5)*.85+(b-.5)*.82+(grain-.5)*.43;
  float power=smoothstep(0.,28.,knots);
  float foam=(.68+.6*foamNoise)*exp(-max(0.,gap)/(.33+3.2*power))*(.27+power);
  float crest=bow(p.xz,power);
  foam+=crest*(1.05+.7*foamNoise)+.65*power*bell((gap-2.)/4.)*bell((p.x-126.)/38.);
  float churn=.45*foam;
  ${wake}
  col=mix(col,vec3(.014,.31,.39),clamp(churn*(1.+foamNoise),0.,.89));
  col=mix(col,vec3(.74,.89,.95)*(.87+.38*foamNoise+.14*grain),smoothstep(.13,1.13,foam+foamNoise*min(1.,foam*3.)));
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`
 const sea=new Reflector(grid,{textureWidth:640,textureHeight:360,multisample:0,shader:{uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null}},vertexShader,fragmentShader}})
 Object.assign(sea.material.uniforms,uniforms)
 sea.rotation.x=-Math.PI/2;sea.frustumCulled=false
 scene.add(sea)
 let distance=0
 return (t,dt,speed,seek)=>{
  fft.step(t)
  distance=seek?t*speed*.51444:distance+speed*.51444*dt
  follow(ship,fft.field,distance,seek?1/24:dt)
  uniforms.time.value=t;uniforms.travel.value=distance;uniforms.knots.value=speed
 }
}
