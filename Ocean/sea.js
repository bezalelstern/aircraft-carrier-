import * as T from 'three'
export function ocean(scene){
 // Stretch grid spacing with distance from the waterline.
 const grid=new T.PlaneGeometry(2,2,320,240),pos=grid.attributes.position
 for(let i=0;i<pos.count;i++){
  let x=pos.getX(i),y=pos.getY(i)
  pos.setXY(i,x*186+12500*x**13,y*85+12500*y**11)
 }
 const uniforms={time:{value:0},travel:{value:0},knots:{value:0}}
 const vertexShader=`
 varying vec3 p;
 uniform float time,travel,knots;
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
 const fragmentShader=`
 varying vec3 p;
 uniform float time,travel,knots;
 void main(){
  vec3 col=vec3(.008,.107,.23);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`
 const sea=new T.Mesh(grid,new T.ShaderMaterial({uniforms,vertexShader,fragmentShader}))
 sea.rotation.x=-Math.PI/2;sea.frustumCulled=false
 scene.add(sea)
 let distance=0
 return (t,dt,speed)=>{
  distance+=speed*.51444*dt
  uniforms.time.value=t;uniforms.travel.value=distance;uniforms.knots.value=speed
 }
}
