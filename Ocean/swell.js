// One phase convention shared by buoyancy, spray, the camera and the sea.
// Amplitude in metres, wavelength in metres, heading and phase in radians.
// The first two entries are long swells, one ahead and one on the quarter.
// Only waves about as long as the ship can move her.
export const components=[
 [1.15,345,2.74,1.1],[.78,300,1.12,2.3], [2.1,187,2.58,.48],[1.62,117,3.42,2.78],[1.15,88,2.29,3.9],
 [.91,65,3.71,1.6],[.73,43,2.93,4.2],[.48,28,1.83,.16],
 [.36,20,3.23,2.4],[.24,14,2.54,1.2],[.15,9,4.2,3.15]
].map(([a,l,d,p])=>{
 const k=2*Math.PI/l
 return [a,k*Math.cos(d),k*Math.sin(d),Math.sqrt(9.81*k),p]
})
export function height(x,z,t){
 let y=0
 for(const [a,k,l,w,p] of components){
  const s=Math.sin(x*k+z*l-t*w+p)
  y+=a*(s+.29*(s*s-.5))
 }
 return y
}
const f=x=>x.toFixed(8)
export const swellGLSL=`
 uniform float storm;
 vec4 swell(vec2 pos){
  vec4 v=vec4(0.);
  if(storm<.0001)return v;
  ${components.map(([a,k,l,w,p])=>`{
   vec2 k=vec2(${f(k)},${f(l)});
   float phase=dot(pos,k)-time*${f(w)}+${f(p)};
   float s=sin(phase);
   v+=${f(a)}*vec4(s+.29*(s*s-.5),k*cos(phase)*(1.+.58*s),length(k)*s);
  }`).join('\n')}
  return v*storm;
 }`
