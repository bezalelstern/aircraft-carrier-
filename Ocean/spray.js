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
 const uniforms={...sea,scale:{value:0},px:{value:1}}
 const mist=new T.Points(g,new T.ShaderMaterial({
  uniforms,depthWrite:false,transparent:true,
  vertexShader:`
   uniform vec4 newMaps; attribute vec4 seed;uniform float time,travel,knots,scale,gpu,px;uniform sampler2D wave,launchMap;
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
    if(contactMode>.5){
     float side=sign(p.z);
     float period=.80+.66*seed.y;
     float phase=fract(seed.x+time/period);
     float flight=period*phase;
     float tick=min(floor(time*20.),(time-flight)*20.);
     vec4 launch=texture2D(launchMap,vec2((position.x+162.5+step(0.,side)*319.)/638.,(tick+.5)/32.));
     float load=launch.x;
     float strength=smoothstep(.09,1.31,load);
     float atWall=launch.b+.61*launch.g;
     float width=halfBeam(position.x,atWall);
     float stem=power*shoulder;
     float base=.22+stem*(.68+min(run*.14,3.));
     float radial=(1.45+4.5*seed.w+1.9*strength)*(.37+strength);
     float up=(2.3+5.3*seed.z)*(.32+.84*strength)+clamp(.26*launch.a,0.,1.4);
     float height=atWall+stem*(.6+.76*load)+.16;
     p.x=position.x-flight*(knots*.51444*(.32+.44*seed.y)+storm*flight*2.6);
     p.z=side*(width+base+radial*flight)+storm*flight*flight*1.65;
     p.y=height+up*flight-4.905*flight*flight;
     // Follow horizontal hull motion without rotating the ballistic height.
     p.xz=((vec3(p.x,0.,p.z)-intoShip[3].xyz)*mat3(intoShip)).xz;
     vec4 eye=modelViewMatrix*vec4(p,1.);
     gl_Position=projectionMatrix*eye;
     float layer=step(.93,seed.w);
     float roll=(seed.x-.5)*.91+.18*flight;
     sprite=vec3(cos(roll),sin(roll),layer*(seed.x>.5?1.:-1.));
     float fade=smoothstep(.0,.085,phase)*(1.-smoothstep(.42,.96,phase));
     float jetSize=(1.28+1.52*seed.z+1.45*strength)*(.66+phase);
     float dropSize=.023+.128*seed.w*seed.w+.078*strength;
     gl_PointSize=clamp(mix(dropSize,jetSize,layer)*scale/max(1.,-eye.z),px,85.*px);
     alpha=fade*smoothstep(.09,.65,load)*mix(.51,.42,layer)*(.65+.35*strength);
     return;
    }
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
    gl_PointSize=clamp((.036+(.39+.92*impactWave)*pow(seed.w,3.))*scale/max(1.,-mv.z),px,21.*px);
    alpha=max(power,impactWave)*(1.-age*age)*(.13+.47*(1.-seed.w))*(.22+.78*impact+.37*impactWave);
    float size=(1.3+2.25*seed.w+2.45*impactWave)*(.62+age)*scale/max(1.,-mv.z);
    gl_PointSize=mix(gl_PointSize,clamp(size,px,94.*px),packet);
    float life=smoothstep(.0,.115,age)*(1.-smoothstep(.39,.96,age));
    alpha=mix(alpha,energy*life*(.29+.19*impactWave),packet);
   }`,
   fragmentShader:`
    varying float alpha; varying vec3 sprite;
    uniform sampler2D sprayMap,sheetMap; uniform float contactMode;
    uniform float storm,dusk,night;
    void main(){
      vec2 uv=gl_PointCoord-.5;
      float mask=1.-smoothstep(.05,.5,length(uv));
      vec3 tint=vec3(.91,.98,1.);
      if(abs(sprite.z)>.5){
        vec2 q=mat2(sprite.x,sprite.y,-sprite.y,sprite.x)*uv;
        q.x*=sprite.z;
        mask=texture2D(sprayMap,q+.5,-.75).r*(1.-smoothstep(.41,.5,length(uv)));
        if(contactMode>.5){
         float edge=texture2D(sheetMap,q+.5,-.65).r;
         mask=(sprite.z<0.?edge:.61*mask+.39*edge)*(1.-smoothstep(.41,.5,length(uv)));
        }
        tint=mix(tint,vec3(.73,.81,.86),storm);
      }
      tint=mix(tint,vec3(1.,.73,.53),dusk*(.75-.59*storm));
      tint=mix(tint,vec3(.10,.15,.25),night);
      gl_FragColor=vec4(tint,alpha*mask);
    }`
 }))
 scene.add(mist)
 return (t,k,ratio=1,share=1,height=innerHeight,hidden=false)=>{g.setDrawRange(Math.round(12400*(1-share)),12400);uniforms.px.value=ratio;uniforms.scale.value=height*1.52*ratio;mist.visible=!hidden&&(k>2||sea.storm.value>.05)}
}
