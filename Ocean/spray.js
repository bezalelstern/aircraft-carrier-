import {swellGLSL} from "./swell.js"
import * as T from 'three'
import {widthAt,bowGLSL,hullGLSL} from './contact.js'
export function spray(scene,sea){
 let s=78
 const rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 const g=new T.BufferGeometry(),pos=[],seeds=[]
 // Emit packets from both shoulders and from sections along the waterline.
 for(let i=0;i<12400;i++){
  const run=i<8500?1+54*rand()**1.65:12+301*rand()
  const x=155-run
  pos.push(x,0,(i%2?-1:1)*(widthAt(x)+.27+rand()*.66))
  seeds.push(rand(),rand(),rand(),rand())
 }
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('seed',new T.Float32BufferAttribute(seeds,4))
 const uniforms={...sea,scale:{value:0}}
 const mist=new T.Points(g,new T.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,
  vertexShader:`
   uniform vec4 newMaps; attribute vec4 seed;uniform float time,travel,knots,scale,gpu;uniform sampler2D wave;
   varying float alpha; varying vec3 sprite;
   ${swellGLSL}${hullGLSL}${bowGLSL}
   void main(){
    float power=smoothstep(0.,28.,knots);
    float run=155.-position.x;
    float shoulder=exp(-run*.027);
    float age=fract(seed.x+time*(.78+seed.y*.53));
    float a=age*(.65+.55*seed.y);
    vec3 p=position;
    p.z+=sign(p.z)*min(4.,run*.107)*shoulder;
    vec3 waveHit=breaker(p.xz,power);
    float impact=waveHit.y;
    vec4 swellAtHull=swell(p.xz+vec2(travel,0.));
    float impactWave=storm*smoothstep(-1.,4.4,swellAtHull.x+2.6*swellAtHull.w);
    float jet=impactWave*(.47+1.05*shoulder)+power*(.22+.78*shoulder)*(.25+.98*impact);
    p.x-=a*(.32+.55*seed.y)*knots*.51444;
    p.z+=sign(p.z)*a*(1.+seed.w*6.+2.*jet)*power;
    p.y=swellAtHull.x+waveHit.x+impactWave*2.1+.08+(2.+seed.z*6.5)*jet*a-4.905*a*a;
    // Larger jets use a soft opacity mask. Retain discrete ballistic droplets.
    float packet=step(.966,seed.z)*newMaps.w;
    float energy=smoothstep(.11,.84,jet);
    p.y-=packet*(.54+.7*impactWave)*age;
    float angle=(seed.y-.5)*1.5+(seed.x-.5)*age*.88;
    sprite=vec3(cos(angle),sin(angle),packet*(seed.x>.5?1.:-1.));
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.036+(.39+.92*impactWave)*pow(seed.w,3.))*scale/max(1.,-mv.z),1.,21.);
    alpha=max(power,impactWave)*(1.-age*age)*(.13+.47*(1.-seed.w))*(.22+.78*impact+.37*impactWave);
    float size=(1.3+2.25*seed.w+2.45*impactWave)*(.62+age)*scale/max(1.,-mv.z);
    gl_PointSize=mix(gl_PointSize,clamp(size,1.,94.),packet);
    float life=smoothstep(.0,.115,age)*(1.-smoothstep(.39,.96,age));
    alpha=mix(alpha,energy*life*(.29+.19*impactWave),packet);
   }`,
   fragmentShader:`
    varying float alpha; varying vec3 sprite;
    uniform sampler2D sprayMap;
    uniform float storm;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float mask=1.-smoothstep(.05,.5,length(uv));
      vec3 tint=vec3(.91,.98,1.);
      if(abs(sprite.z)>.5){
        vec2 q=mat2(sprite.x,sprite.y,-sprite.y,sprite.x)*uv;
        q.x*=sprite.z;
        mask=texture2D(sprayMap,q+.5,-.75).r*(1.-smoothstep(.41,.5,length(uv)));
        tint=mix(tint,vec3(.73,.81,.86),storm);
      }
      gl_FragColor=vec4(tint,alpha*mask);
    }`
 }))
 scene.add(mist)
 return (t,k)=>{uniforms.scale.value=innerHeight*1.52;mist.visible=k>2||sea.storm.value>.05}
}
