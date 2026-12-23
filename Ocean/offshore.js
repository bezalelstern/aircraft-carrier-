// Slowly warp the coordinates of the two periodic fields offshore. The
// undistorted zone around the hull keeps contact and the motion sampler aligned.
export const offshore=`
 vec2 distort(vec2 point,vec2 q){
  float fade=smoothstep(22.,160.,max(abs(point.x)-163.,abs(point.y)-21.));
  vec2 u=vec2(dot(q,vec2(.0121,.0079)),dot(q,vec2(-.0107,.0127)));
  return q+fade*(vec2(9.,8.)*sin(u)+4.3*cos(u.yx*1.83));
 }
 vec3 horizonFlash(vec3 d,float t,float intensity){
  float az=atan(d.z,d.x)-(mod(t,13.8)<8.?-2.155:-2.86);
  return intensity*vec3(.69,.8,1.)*(.043+.39*exp(-length(vec2(az,-.14))*5.));
 }
 vec3 horizonTint(float k){
  return mix(vec3(.606,.77,.912),vec3(.163,.206,.229),k);
 }`
