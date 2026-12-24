// Read the finished scene so the ocean's custom output and the ship's tone mapping stay intact.
import * as T from 'three'
export function lens(renderer, cam, jet) {
  const u = {
    exhaust: { value: new T.Vector4() },
    heat: { value: 0 },
    frame: { value: null },
    res: { value: new T.Vector2() },
    time: { value: 0 },
    rain: { value: 0 },
    film: { value: 0 },
  }
  const pass = new T.Scene(),
    camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  const mat = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: u,
    vertexShader:
      'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `
 varying vec2 v;
 uniform sampler2D frame;
 uniform vec2 res;
 uniform float time,rain,film,heat; uniform vec4 exhaust;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 void main(){
  vec2 uv=v,pt=1./res,q=uv-.5;
  float rim=0.;
  if(rain>.01){
   vec2 cell=uv*res/res.y*22.;
   float col=hash(vec2(floor(cell.x),3.));
   cell.y+=time*(.1+col*.4);
   vec2 id=floor(cell),s=fract(cell)-.5;
   float k=hash(id),d=length(s*vec2(1.,.74));
   float wet=smoothstep(.04,.11,rain)*step(1.-.46*rain,k);
   uv+=s*.037*wet*(1.-smoothstep(.06,.19,d));
   rim=wet*smoothstep(.09,.15,d)*(1.-smoothstep(.15,.18,d))*max(0.,s.y*5.);
  }
  if(heat>.01){
   vec2 d=(exhaust.zw-exhaust.xy)*res;
   vec2 p=(uv-exhaust.xy)*res;
   float u=clamp(dot(p,d)/max(1.,dot(d,d)),0.,1.);
   float radius=length(d)*(.08+.15*u);
   float mask=(1.-smoothstep(0.,max(radius,1.),length(p-u*d)))*sin(u*3.14159);
   float wave=sin(uv.y*450.+time*29.)+sin(uv.x*311.-time*36.);
   uv+=pt*mask*heat*vec2(wave,cos(uv.y*470.+time*39.))*1.15;
  }
  vec3 rgb=texture2D(frame,uv).rgb;
  if(film>.5){
   vec3 bright=vec3(0.);
   for(int i=0;i<12;i++){
    float a=float(i)*2.4;
    vec3 c=texture2D(frame,uv+vec2(cos(a),sin(a))*pt*(2.+float(i)*.83)).rgb;
    bright+=max(c-.72,0.);
   }
   rgb+=bright*.038;
   rgb=(rgb-.43)*1.036+.43;
   rgb+=(hash(gl_FragCoord.xy+floor(time*24.))-.5)*.016;
  }
  rgb*=1.-(.08+.11*film)*smoothstep(.07,.56,dot(q,q));
  gl_FragColor=vec4(rgb+rim*.24,1.);
 }`,
  })
  pass.add(new T.Mesh(new T.PlaneGeometry(2, 2), mat))
  const start = new T.Vector3(),
    end = new T.Vector3()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)')
  return (quality, time, rain, mesh) => {
    if (quality === 'mobile') return
    const size = renderer.getDrawingBufferSize(u.res.value)
    let f = u.frame.value
    if (!f || f.image.width !== size.x || f.image.height !== size.y) {
      f?.dispose()
      f = u.frame.value = new T.FramebufferTexture(size.x, size.y)
      f.minFilter = f.magFilter = T.LinearFilter
    }
    // Only apply the screen-space shimmer when looking across the plume.
    // A view along the thrust axis could distort the fuselage or the cockpit.
    u.heat.value = 0
    if (!mesh && jet.visible && jet.userData.heat > 0 && !reduce.matches) {
      const eye = jet.worldToLocal(start.copy(cam.position)).normalize()
      if (Math.abs(eye.x) < 0.87) {
        start.set(-6.7, 2.12, 0).applyMatrix4(jet.matrixWorld).project(cam)
        end.set(-13, 2.32, 0).applyMatrix4(jet.matrixWorld).project(cam)
        if (Math.abs(start.z) < 1 && Math.abs(end.z) < 1) {
          u.exhaust.value
            .set(start.x, start.y, end.x, end.y)
            .multiplyScalar(0.5)
            .addScalar(0.5)
          u.heat.value =
            jet.userData.heat *
            T.MathUtils.smoothstep(start.distanceTo(end), 0.025, 0.18)
        }
      }
    }
    u.time.value = time
    u.rain.value = rain
    u.film.value = +(quality === 'cinema')
    const auto = renderer.autoClear
    renderer.copyFramebufferToTexture(f)
    renderer.autoClear = false
    renderer.render(pass, camera)
    renderer.autoClear = auto
  }
}
