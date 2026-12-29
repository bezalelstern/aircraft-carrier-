// Read the finished scene so the ocean's custom output and the ship's tone mapping stay intact.
import * as T from 'three'
export function lens(renderer) {
  const u = {
    frame: { value: null },
    res: { value: new T.Vector2() },
    time: { value: 0 },
    rain: { value: 0 },
    film: { value: 0 },
    hotFrom: { value: new T.Vector2() },
    hotTo: { value: new T.Vector2() },
    hot: { value: new T.Vector2() }, // amount, half width as a share of the height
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
 uniform float time,rain,film;
 uniform vec2 hotFrom,hotTo,hot;
 float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 float wave(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y)-.5;}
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
  // Hot air behind the engines
  if(hot.x>0.){
   vec2 k=vec2(res.x/res.y,1.),p=(v-hotFrom)*k,d=(hotTo-hotFrom)*k;
   float s=clamp(dot(p,d)/max(dot(d,d),1e-6),0.,1.),w=hot.y*(.55+1.1*s),r=length(p-d*s)/w;
   float h=hot.x*exp(-r*r*1.6)*(1.-.75*s);
   vec2 q=v*k/hot.y*2.2-normalize(d+1e-5)*time*13.;
   uv+=vec2(wave(q),wave(q.yx+7.3))*h*hot.y*.055/k;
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
  const full = new T.Mesh(new T.PlaneGeometry(2, 2), mat)
  pass.add(full)
  // Without rain, hot air and film only the dark rim is left. It multiplies the picture where it
  // is, so nothing has to be copied.
  const rim = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendSrc: T.ZeroFactor,
    blendDst: T.SrcColorFactor,
    blendSrcAlpha: T.ZeroFactor,
    blendDstAlpha: T.OneFactor,
    vertexShader: mat.vertexShader,
    fragmentShader: 'varying vec2 v;void main(){vec2 q=v-.5;gl_FragColor=vec4(vec3(1.-.08*smoothstep(.07,.56,dot(q,q))),1.);}',
  })
  return (quality, time, rain, haze) => {
    if (quality === 'mobile') return
    const auto = renderer.autoClear
    if (quality !== 'cinema' && rain <= 0.01 && !(haze?.amount > 0)) {
      full.material = rim
      renderer.autoClear = false
      renderer.render(pass, camera)
      renderer.autoClear = auto
      return
    }
    full.material = mat
    const size = renderer.getDrawingBufferSize(u.res.value)
    let f = u.frame.value
    if (!f || f.image.width !== size.x || f.image.height !== size.y) {
      f?.dispose()
      f = u.frame.value = new T.FramebufferTexture(size.x, size.y)
      f.minFilter = f.magFilter = T.LinearFilter
    }
    u.time.value = time
    u.rain.value = rain
    u.film.value = +(quality === 'cinema')
    u.hot.value.set(haze?.amount || 0, haze?.width || 1)
    if (haze) {
      u.hotFrom.value.fromArray(haze.from)
      u.hotTo.value.fromArray(haze.to)
    }
    renderer.copyFramebufferToTexture(f)
    renderer.autoClear = false
    renderer.render(pass, camera)
    renderer.autoClear = auto
  }
}
