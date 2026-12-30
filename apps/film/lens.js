// The film look in the running viewer: focus, motion blur, haze, glow, gold color and grain.
// The scene is drawn once, into a picture with depth. Everything else happens in that picture.
// The film renderer (offline.js) averages many pictures instead, which is cleaner and slower.
import * as T from 'three'
import { vertexShader, optics, grading } from './glsl.js'

export const uniforms = () => ({
  jetZ: { value: new T.Vector2() }, mist: { value: 0 },
  tipA: { value: new T.Vector3() }, tipB: { value: new T.Vector3() }, trailDir: { value: new T.Vector3() },
  disc: { value: new T.Vector4() },
  pic: { value: null }, depth: { value: null }, res: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 1 }, seed: { value: 0 }, floorY: { value: 0 }, time: { value: 0 },
  toWorld: { value: new T.Matrix4() }, unproject: { value: new T.Matrix4() }, at: { value: new T.Vector3() }, sunDir: { value: new T.Vector3(0, 1, 0) }, glow: { value: new T.Color() }, drift: { value: new T.Vector3() },
  haze: { value: new T.Vector4(0, 0, 3, 1) }, puff: { value: new T.Vector4() }, puffTo: { value: new T.Vector4() }, hotFrom: { value: new T.Vector2() }, hotTo: { value: new T.Vector2() }, hot: { value: new T.Vector2() },
})
// Haze, exhaust, sun and hot air of a shot
export function airOf(u, { shot, cam, place, sun, time, t, hot, key }) {
  // A short burst of condensation, timed to the reference launch.
  // Both the full edit and the standalone launch use flight time here.
  if (hot) u.jetZ.value.fromArray(hot.depth || [0, 0])
  const lift = shot.mode === 'launch' && /fl_(wing|edge|wake)$/.test(shot.cue?.base ?? shot.id)
  u.mist.value = lift ? .21 * Math.max(0, Math.min(1, (t-12.3)/.38, (14.9-t)/1.1)) : 0
  if (u.mist.value > 0) {
    u.tipA.value.copy(place('jet', [-3.6, 2.32, -6.22]))
    u.tipB.value.copy(place('jet', [-3.6, 2.32, 6.22]))
    u.trailDir.value.copy(place('jet', [-15.6, 2.64, -6.22])).sub(u.tipA.value).normalize()
  }
  const [thin, low, tall, reach] = shot.haze
  u.haze.value.set(thin, low, tall, reach); u.glow.value.setRGB(...shot.glow); u.time.value = time
  u.at.value.setFromMatrixPosition(cam.matrixWorld); u.toWorld.value.extractRotation(cam.matrixWorld); u.unproject.value.copy(cam.projectionMatrixInverse); u.near.value = cam.near; u.far.value = cam.far
  u.sunDir.value.copy(sun.position).sub(sun.target.position).normalize(); u.floorY.value = place('deck', [0, 20.02, 0]).y; u.drift.value.set(...(shot.wind || [-9, 0.5, 1.5])).multiplyScalar(time)
  u.disc.value.set(0, 0, 0, 0)
  if (shot.flare > 0) {
    const p = u.sunDir.value.clone().transformDirection(cam.matrixWorldInverse)
    if (p.z < -.01) {
      const q = p.applyMatrix4(cam.projectionMatrix)
      u.disc.value.set(.5 + .5*q.x, .5 + .5*q.y, .0037*cam.projectionMatrix.elements[5], shot.flare)
    }
  }
  if (shot.puff) {
    const [a, b, r, d] = shot.puff, p = place('jet', key(a, t)), q = place('jet', key(b, t))
    u.puff.value.set(p.x, p.y, p.z, r); u.puffTo.value.set(q.x, q.y, q.z, key(d, t))
  } else u.puff.value.w = u.puffTo.value.w = 0
  u.hot.value.set(hot?.amount || 0, hot?.width || 1)
  if (hot) { u.hotFrom.value.fromArray(hot.from); u.hotTo.value.fromArray(hot.to) }
}
// Same tone mapping in this picture as on the screen
export function picture(w, h, samples = 0) {
  const raw = new T.WebGLRenderTarget(w, h, { type: T.HalfFloatType, samples, depthTexture: new T.DepthTexture(w, h, T.FloatType) })
  raw.isXRRenderTarget = true; raw.texture.colorSpace = T.SRGBColorSpace
  return raw
}

const LEVEL = { light: { TAPS: 12, STEPS: 3, samples: 0, scale: 0.75 }, medium: { TAPS: 24, STEPS: 5, samples: 0, scale: 1 }, high: { TAPS: 40, STEPS: 7, samples: 4, scale: 1 } }

export function filmLens(renderer) {
  const flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), quad = new T.Mesh(new T.PlaneGeometry(2, 2))
  flat.add(quad); quad.frustumCulled = false
  const u = { ...uniforms(), coc: { value: 0 }, focus: { value: 1 }, wide: { value: null }, back: { value: new T.Matrix4() }, backJet: { value: new T.Matrix4() }, intoJet: { value: new T.Matrix4() }, open_: { value: 0 }, soft: { value: null }, src: { value: null }, dir: { value: new T.Vector2() }, b1: { value: null }, b2: { value: null }, bloom: { value: 1 }, frame: { value: 0 },
    exposure: { value: 1 }, contrast: { value: 1.45 }, pivot: { value: 0.2 }, keep: { value: 0.3 }, vignette: { value: 0.3 }, gold: { value: 1 }, grain: { value: 0.03 } }
  const pass = (fragmentShader, defines = {}) => new T.ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false })
  let level = '', mats, raw, W = 0, H = 0, sets = []
  function build(name) {
    level = name
    const { TAPS, STEPS } = LEVEL[name], head = optics + 'uniform float coc,focus;float ring(float z){return coc*abs(1./z-1./focus);}'
    for (const m of Object.values(mats || {})) m.dispose()
    mats = {
      // Widest blur of what is in front of the focus, on a coarse grid. It reaches over its own edge.
      wide: pass(head + 'void main(){float m=0.;for(int y=-2;y<=2;y++)for(int x=-2;x<=2;x++){float z=dist(v+vec2(x,y)*4./res);if(z<focus)m=max(m,ring(z));}gl_FragColor=vec4(m);}', { STEPS }),
      // Focus and motion in one gather
      soft: pass(head + `uniform sampler2D wide;uniform mat4 back,backJet,intoJet;uniform float open_;
       void main(){
        float z=dist(v);vec3 e=eyeRay();vec3 world=at+(toWorld*vec4(e,0.)).xyz*(z/max(.05,-e.z));
        // Where this point was before. The aircraft has its own way, everything else stands on the ship.
        vec3 j=(intoJet*vec4(world,1.)).xyz;bool own=abs(j.x)<11.&&j.y>-.4&&j.y<6.&&abs(j.z)<7.5;
        vec4 w=(own?backJet:back)*vec4(world,1.);vec2 was=w.w>0.?w.xy/w.w*.5+.5:v,go=(v-was)*open_;float far_=length(go);go*=min(1.,.045/max(far_,1e-6));
        float r=max(ring(z),tex(wide,v).r),move=length(go*res);vec2 uv=bend(v);vec3 c=open(tex(pic,uv).rgb);float sum=1.;
        if(max(r,move)>.6){float spin=h(vec3(gl_FragCoord.xy,seed))*6.283,off=h(vec3(gl_FragCoord.yx,seed+1.));
         for(int i=0;i<TAPS;i++){float f=(float(i)+off)/float(TAPS),k=sqrt(f),a=float(i)*2.39996+spin;vec2 m=go*(fract(float(i)*.61803+off)-.5),p=uv+vec2(cos(a),sin(a))*k*r/res+m;
          float q=dist(p),own_=ring(q),ok=q>z*.97?1.:0.;ok=max(ok,smoothstep(k*r*.55,k*r,own_+.6));if(z<focus&&q>z*1.03)ok*=.6;
          c+=open(tex(pic,p).rgb)*ok;sum+=ok;}}
        gl_FragColor=vec4(air(c/sum,z),1.);}`, { TAPS, STEPS }),
      bright: pass('varying vec2 v;uniform sampler2D soft;uniform vec2 dir;void main(){vec3 c=vec3(0.);for(int y=0;y<4;y++)for(int x=0;x<4;x++)c+=clamp(texture2D(soft,v+(vec2(x,y)-1.5)*dir).rgb-.8,0.,6.);gl_FragColor=vec4(c/16.,1.);}'),
      blur: pass('varying vec2 v;uniform sampler2D src;uniform vec2 dir;void main(){vec3 c=vec3(0.);float s=0.;for(int i=-7;i<=7;i++){float w=exp(-float(i*i)/22.);c+=texture2D(src,v+dir*float(i)).rgb*w;s+=w;}gl_FragColor=vec4(c/s,1.);}'),
      print: pass('varying vec2 v;uniform sampler2D soft,b1,b2;uniform vec2 res;uniform float bloom,frame;float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}' + grading + `
       float noise(vec2 p){float s=0.;for(int y=0;y<2;y++)for(int x=0;x<2;x++)s+=h(vec3(floor(p)+vec2(x,y),frame))-.5;return s;}
       void main(){vec3 c=texture2D(soft,v).rgb+(texture2D(b1,v).rgb*.15+texture2D(b2,v).rgb*.09)*bloom;gl_FragColor=vec4(develop(c,v,noise(v*res)),1.);}`),
    }
  }
  function size(w, h, samples) {
    if (raw && W === w && H === h && raw.samples === samples) return
    raw?.dispose(); raw?.depthTexture.dispose(); for (const s of sets) s.dispose()
    W = w; H = h; raw = picture(W, H, samples)
    const o = { type: T.HalfFloatType, depthBuffer: false }, q = Math.ceil(W / 4), k = Math.ceil(H / 4), a = Math.ceil(W / 16), b = Math.ceil(H / 16)
    sets = [new T.WebGLRenderTarget(W, H, o), new T.WebGLRenderTarget(a * 2, b * 2, o), new T.WebGLRenderTarget(q, k, o), new T.WebGLRenderTarget(q, k, o), new T.WebGLRenderTarget(a, b, o), new T.WebGLRenderTarget(a, b, o)]
  }
  const draw = (material, target) => { quad.material = material; renderer.setRenderTarget(target); renderer.render(flat, eye) }
  const clear = new T.Color(), buffer = new T.Vector2(), shown = new T.Vector2(), view = new T.Matrix4(), inverse = new T.Matrix4(), last = { view: new T.Matrix4(), ship: new T.Matrix4(), jet: new T.Matrix4(), time: null }
  let env, sun, box
  return {
    // Before the page draws the scene: the light of the shot, and a picture to draw into. bars: 2.39 to 1.
    begin(scene, quality, bars, shot, aspect) {
      if (level !== quality) build(quality)
      sun ??= scene.children.find((o) => o.isDirectionalLight)
      renderer.getDrawingBufferSize(buffer); renderer.getSize(shown)
      box = bars ? { w: Math.min(shown.x, shown.y * aspect), h: Math.min(shown.y, shown.x / aspect) } : { w: shown.x, h: shown.y }
      const k = (buffer.x / shown.x) * LEVEL[quality].scale
      size(Math.max(8, Math.round(box.w * k)), Math.max(8, Math.round(box.h * k)), LEVEL[quality].samples)
      scene.environmentIntensity *= shot.fill; sun.intensity *= shot.sun
      renderer.setRenderTarget(raw)
    },
    // cut: nothing moved from the last picture to this one
    finish({ shot, cam, place, time, t, hot, key, focus, jet, ship, dt, cut, look = {} }) {
      if (!raw) return
      airOf(u, { shot, cam, place, sun, time, t, hot, key })
      u.res.value.set(W, H); u.pic.value = raw.texture; u.depth.value = raw.depthTexture; u.focus.value = focus; u.seed.value = (time * 60) % 251; u.frame.value = Math.floor(time * 24) % 997
      u.coc.value = (cam.projectionMatrix.elements[0] * shot.iris * W) / 2
      view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)
      const fresh = cut || last.time == null || !(dt > 0)
      // The shutter is open for 1/48 s, whatever the frame rate
      u.open_.value = fresh ? 0 : Math.min(1, 1 / 48 / dt)
      if (!fresh) {
        u.back.value.copy(last.view).multiply(last.ship).multiply(inverse.copy(ship.matrixWorld).invert())
        u.intoJet.value.copy(jet.matrixWorld).invert(); u.backJet.value.copy(last.view).multiply(last.jet).multiply(u.intoJet.value)
      }
      if (cut || dt > 0 || last.time == null) { last.view.copy(view); last.ship.copy(ship.matrixWorld); last.jet.copy(jet.matrixWorld); last.time = time }
      const g = { exposure: 1, contrast: 1.45, pivot: 0.2, keep: 0.3, vignette: 0.3, gold: 1, bloom: 1, grain: 0.017, ...shot.grade, ...look }
      for (const k in g) u[k].value = g[k]
      const auto = renderer.autoClear, [soft, wide, a, b, c, d] = sets
      renderer.autoClear = false
      draw(mats.wide, wide); u.wide.value = wide.texture
      draw(mats.soft, soft); u.soft.value = soft.texture
      u.dir.value.set(1 / W, 1 / H); draw(mats.bright, a)
      const blur = (src, dst, x, y) => { u.src.value = src.texture; u.dir.value.set(x, y); draw(mats.blur, dst) }
      blur(a, b, 1 / a.width, 0); blur(b, a, 0, 1 / a.height); blur(a, c, 1 / c.width, 0); blur(c, d, 0, 1 / c.height); blur(d, c, 1.6 / c.width, 0); blur(c, d, 0, 1.6 / c.height)
      u.b1.value = a.texture; u.b2.value = d.texture
      renderer.setRenderTarget(null); renderer.getClearColor(clear); const alpha = renderer.getClearAlpha(); renderer.setClearColor(0, 1); renderer.clear(); renderer.setClearColor(clear, alpha)
      renderer.setViewport((shown.x - box.w) / 2, (shown.y - box.h) / 2, box.w, box.h)
      quad.material = mats.print; renderer.render(flat, eye)
      renderer.setViewport(0, 0, shown.x, shown.y); renderer.autoClear = auto
    },
    cut() { last.time = null },
    // Give the memory of the graphics card back
    drop() { raw?.dispose(); raw?.depthTexture.dispose(); for (const s of sets) s.dispose(); raw = null; sets = []; W = H = 0; renderer.setRenderTarget(null) },
    // The part of the window that the picture fills, for a free camera
    box: (aspect) => { renderer.getSize(shown); return [shown.x, shown.y, Math.min(shown.x, shown.y * aspect), Math.min(shown.y, shown.x / aspect)] },
    size: () => [W, H],
  }
}
