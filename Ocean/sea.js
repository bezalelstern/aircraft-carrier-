import {details} from "./details.js"
import {spectrum} from "./spectrum.js"
import * as T from 'three'
export function ocean(scene){
 // Stretch grid spacing with distance from the waterline.
 const grid=new T.PlaneGeometry(2,2,320,240),pos=grid.attributes.position
 for(let i=0;i<pos.count;i++){
  let x=pos.getX(i),y=pos.getY(i)
  pos.setXY(i,x*186+12500*x**13,y*85+12500*y**11)
 }
 const fft=spectrum()
 const uniforms={detail:{value:details()},wave:{value:fft.tex},time:{value:0},travel:{value:0},knots:{value:0}}
 const vertexShader=`
 varying vec3 p;
 uniform float time,travel,knots;
 uniform sampler2D wave,detail;
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  p.y+=texture2D(wave,(p.xz+vec2(travel,0.))/160.).r;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
 const fragmentShader=`
 varying vec3 p;
 uniform float time,travel,knots;
 uniform sampler2D wave,detail;
 void main(){
  vec3 col=vec3(.008,.107,.23);
  vec2 q=p.xz+vec2(travel,0.);
  vec2 slope=texture2D(wave,q/160.).gb+texture2D(wave,q.yx/42.+time*.014).bg*.83;
  slope+=(texture2D(detail,q/69.+vec2(.022,.006)*time).rg-.5)*.245;
  slope+=(texture2D(detail,q.yx/24.-vec2(.018,.036)*time).gr-.5)*.21;
  slope+=(texture2D(detail,q/6.+time*.07).rg-.5)*.14;
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  col*=1.+N.z*4.;
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`
 const sea=new T.Mesh(grid,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}))
 sea.rotation.x=-Math.PI/2;sea.frustumCulled=false
 scene.add(sea)
 let distance=0
 return (t,dt,speed)=>{
  fft.step(t)
  distance+=speed*.51444*dt
  uniforms.time.value=t;uniforms.travel.value=distance;uniforms.knots.value=speed
 }
}
