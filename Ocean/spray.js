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
   attribute vec4 seed;uniform float time,travel,knots,scale,gpu;uniform sampler2D wave;
   varying float alpha;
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
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    gl_PointSize=clamp((.036+(.39+.92*impactWave)*pow(seed.w,3.))*scale/max(1.,-mv.z),1.,21.);
    alpha=max(power,impactWave)*(1.-age*age)*(.13+.47*(1.-seed.w))*(.22+.78*impact+.37*impactWave);
   }`,
   fragmentShader:`
    varying float alpha;
    void main(){gl_FragColor=vec4(.91,.98,1.,alpha*(1.-smoothstep(.05,.5,length(gl_PointCoord-.5))));}`
 }))
 scene.add(mist)
 return (t,k)=>{uniforms.scale.value=innerHeight*1.52;mist.visible=k>2||sea.storm.value>.05}
}
