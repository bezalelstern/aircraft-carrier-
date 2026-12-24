import * as T from 'three'
import patches from './lamps.json' with {type:'json'}
// Exterior lights of the parked F/A-18F, from the lenses of model G07: red,
// green and white position lights, green formation strips and red strobes. Two
// draw calls for the whole deck: lit lenses and their glare. k in lamps.json is
// the strength of each light. Only the two wing tip lights have the full value.
const COLOR={form:[.30,1,.50],red:[1,.035,.02],green:[.03,1,.36],white:[1,.93,.80]}
const KIND={position:0,formation:1,strobe:2,beacon:3}
const common=`
 attribute vec3 tint;attribute vec3 mode;uniform vec3 level;uniform float time,every;
 // Three flashes, then a pause of 2.44 s.
 float flash(float t){float a=mod(t,3.14),s=0.;for(int i=0;i<3;i++){float d=a-.32*float(i);if(d>=0.&&d<.16)s+=exp(-d/.030)*min(1.,d/.004+.25);}return s;}
 // Beacon: one flash in 1.2 s, for the E-2D and MH-60.
 float beacon(float t){float a=mod(t,1.2);return exp(-a/.055)*min(1.,a/.006+.25);}
 float power(){return mode.x<.5?level.x:mode.x<1.5?level.y:level.z*max(mode.z,every)*(mode.x<2.5?flash(time+mode.y):beacon(time+mode.y));}`
export function lamps(){
 const uniforms={level:{value:new T.Vector3()},time:{value:0},every:{value:0},px:{value:800},storm:{value:0}}
 const lens=new T.Mesh(new T.BufferGeometry(),new T.ShaderMaterial({uniforms,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:-6,polygonOffsetUnits:-6,
  vertexShader:`${common} varying vec3 c;
  void main(){
   float p=power();
   float gain=mode.x<.5?2.6:mode.x<1.5?.95:9.;
   c=tint*gain*p+gain*p*(mode.x==1.?0.:.18)*vec3(1.,.55,.4)*tint.r;
   gl_Position=p<.004?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`,
  fragmentShader:`varying vec3 c;void main(){gl_FragColor=vec4(min(c,vec3(1.)),1.);
   #include <colorspace_fragment>
  }`}))
 const glare=new T.Points(new T.BufferGeometry(),new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,blending:T.AdditiveBlending,
  vertexShader:`${common} attribute vec3 facing;attribute float size;uniform float px,storm;varying vec3 c;
  void main(){
   vec4 v=modelViewMatrix*vec4(position,1.);
   vec3 toEye=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);
   c=tint*power()*smoothstep(-.12,.55,dot(toEye,normalize(mat3(modelMatrix)*facing)));
   float w=size*px/-v.z,q=clamp(w,4.,160.);
   // Rain and mist widen the glow and dim what is far away.
   c*=min(1.,w/q*1.5)*exp(-storm*length(v.xyz)*.0016);
   gl_PointSize=c.r+c.g+c.b<.003?0.:q;
   v.z+=.12;gl_Position=projectionMatrix*v;
  }`,
  fragmentShader:`varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c*(exp(-r*r*22.)*1.6+exp(-r*3.8)*.34)*(1.-r),1.);
   #include <colorspace_fragment>
  }`}))
 const group=new T.Group();group.name='AircraftLights'
 for(const o of [lens,glare]){o.frustumCulled=false;o.isShade=true;group.add(o)}
 glare.renderOrder=3
 const v=k=>new T.Vector3(...k)
 function show(list){
  const L={position:[],tint:[],mode:[]},G={position:[],tint:[],mode:[],facing:[],size:[]},index=[]
  list.forEach((jet,j)=>{
   const turn=new T.Matrix3().setFromMatrix4(jet.matrix),phase=(j*.83)%3.14
   // Other types bring their own lamps.
   for(const l of jet.patches||patches[jet.spread?'spread':'folded']){
    const n=v(l.n).applyMatrix3(turn),a=v(l.a).applyMatrix3(turn),p=v(l.p).applyMatrix4(jet.matrix)
    const b=new T.Vector3().crossVectors(n,a).normalize().multiplyScalar(l.w)
    const tint=COLOR[l.color].map(x=>x*(l.k??1)),mode=[KIND[l.group],phase,jet.active?1:0],at=L.position.length/3
    for(const [s,t] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
     L.position.push(...p.clone().addScaledVector(n,.025).addScaledVector(a,s).addScaledVector(b,t).toArray());L.tint.push(...tint);L.mode.push(...mode)
    }
    index.push(at,at+1,at+2,at,at+2,at+3)
    const parts=l.group==='formation'?3:1,gain=l.group==='formation'?.10:KIND[l.group]>1?5:1.5
    for(let i=0;i<parts;i++){
     G.position.push(...p.clone().addScaledVector(n,.05).addScaledVector(a,parts>1?i-1:0).multiplyScalar(1).toArray())
     G.tint.push(...tint.map(x=>x*gain));G.mode.push(...mode);G.facing.push(...n.toArray());G.size.push({position:.62,formation:.24,strobe:1.7,beacon:1.5}[l.group])
    }
   }
  })
  for(const [o,data] of [[lens,L],[glare,G]]){
   o.geometry.dispose();o.geometry=new T.BufferGeometry()
   for(const k in data)o.geometry.setAttribute(k,new T.Float32BufferAttribute(data[k],k==='size'?1:3))
  }
  lens.geometry.setIndex(index);group.visible=list.length>0
 }
 // darkness 0 is full daylight. Lenses stay faintly lit by day, as in photos.
 // groups: position, formation and strobe lights, each 0..1. every: strobes flash on
 // every aircraft, not only on those with running engines.
 function update(on,darkness,time,pixels,storm,groups=[1,1,1],every=false){
  const k=on*(.30+.70*darkness)
  uniforms.level.value.set(k*groups[0],k*(.4+.6*darkness)*groups[1],k*groups[2]);uniforms.time.value=time;uniforms.every.value=+every;uniforms.px.value=pixels;uniforms.storm.value=storm
 }
 return {group,show,update}
}
