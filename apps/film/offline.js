// The film renderer. render.py opens the viewer with ?qa and asks for one frame after the other.
// A frame is the mean of many pictures: each looks through another point of the lens and shows another
// moment of the open shutter. That gives focus and motion blur for everything. Light is kept above
// display white, for the grade. A frame depends on its shot and number only, not on the frames before.
import { deckStage } from './deckStage.mjs'
import * as T from 'three'
import { goldenShot } from './golden.mjs'
import { vertexShader, optics } from './glsl.js'
import { uniforms, airOf, picture } from './lens.js'
import { shots, cameras, firstLight, fullFilm, deckTraffic, aim, key, places, ASPECT, fps } from './shots.js'

export function renderer(app, { start, stop, seek, refresh, people }) {
  const stage = deckStage(app)
  const byID = new Map([...shots, ...cameras.shots, ...firstLight.shots, ...fullFilm.shots, ...deckTraffic.shots].map(s => [s.id, s]))
  const R = app.api.renderer, M = app.model
  let ship = M; while (ship.parent.parent) ship = ship.parent
  const scene = ship.parent, sun = scene.children.find((o) => o.isDirectionalLight), mirror = scene.children.find((o) => o.type === 'Reflector'), mirrored = mirror?.onBeforeRender
  const cam = new T.PerspectiveCamera(20, ASPECT, 0.25, 22000), place = places({ model: M, root: () => app.flight.subject().root, people: () => people().people })
  cam.layers.mask = app.cam.layers.mask
  // The page draws its own picture too. That one is not needed.
  const draw = R.render.bind(R)
  let skip = false, W, H, raw, sum, out, mode = null, focus = 1
  R.render = (s, c) => { if (!(skip && s === scene && c === app.cam)) draw(s, c) }
  const flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1), u = { ...uniforms(), coc: { value: 0 }, focus: { value: 1 }, share: { value: 1 } }
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), new T.ShaderMaterial({ uniforms: u, defines: { STEPS: 5 }, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader, fragmentShader: optics + `uniform float coc,focus,share;
    void main(){
      float z=dist(v),r=coc*abs(1./z-1./focus),spin=h(vec3(gl_FragCoord.xy,seed))*6.283;vec2 uv=bend(v);vec3 c=open(tex(pic,uv).rgb);float w=1.;
      // Smooths the step from one lens point to the next. A sharp pixel in front keeps its edge.
      for(int i=0;i<14;i++){float k=sqrt((float(i)+.5)/14.),a=float(i)*2.39996+spin;vec2 p=uv+vec2(cos(a),sin(a))*k*r/res;float q=dist(p),s=coc*abs(1./q-1./focus),ok=q<z-.05*z?smoothstep(k*r*.6,k*r,s+.5):1.;c+=open(tex(pic,p).rgb)*ok;w+=ok;}
      gl_FragColor=vec4(air(c/w,z)*share,share);
    }` }))
  flat.add(quad); quad.frustumCulled = false
  function size(w, h) {
    if (W === w && H === h) return
    raw?.dispose(); sum?.dispose(); W = w; H = h; raw = picture(W, H)
    sum = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false })
    u.res.value.set(W, H); u.pic.value = raw.texture; u.depth.value = raw.depthTexture; out = new Float32Array(W * H * 4); cam.aspect = W / H
  }
  const pose = (s, t) => { seek(t); refresh(); stage(s, t); M.updateWorldMatrix(true, true); cam.near = s.near ?? .25; focus = aim(cam, s, t, place) }
  const text = (px) => { const b = new Uint8Array(px.buffer); let x = ''; for (let i = 0; i < b.length; i += 32768) x += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(x) }
  return {
    shots, fps,
    // Offline capture owns the grade and render target. Only turn on the
    // physical sun here, keeping the live lens out of the sampling loop.
    golden(degrees, ev, reel = false) {
      const g = app.api.golden
      g.degrees = degrees
      g.ev = ev
      g.set(true)
      g.offline = true
      // Older capture clients pass a boolean for the ten-camera study.
      const list = reel === 'deck-traffic' ? deckTraffic.shots : reel === 'first-light' ? firstLight.shots : reel === true || reel === 'angles' ? cameras.shots : shots
      return list.map(s => goldenShot(s, app.env().storm, ev))
    },
    begin(id, w, h) {
      const s = byID.get(id)
      if (!s) throw Error('no shot ' + id)
      size(w, h)
      if (s.space.startsWith('crew:') && app.people.count() === 0) app.people.count(60)
      if (mode !== s.mode) { stop(); app.flight.settings.catapult = s.catapult ?? 2; start(s.mode); mode = s.mode }
      app.view = 'orbit'; app.lamps.mode('all', s.lamps ?? 'off')
      return s
    },
    frame(id, k, n) {
      const original = byID.get(id)
      const s = app.api.golden.offline ? goldenShot(original, app.env().storm, app.api.golden.ev) : original, step = (s.rate ?? 1) / fps, t = s.start + k * step, shutter = (s.shutter ?? 180) / 360 * step
      n ??= s.samples ?? 12; pose(s, t)
      // The page's own frame moves the sea and draws the shadows. Detail is resolved below for the actual lens.
      app.cam.fov = cam.fov; app.cam.position.copy(cam.position); app.cam.quaternion.copy(cam.quaternion); app.api.c.target.copy(place(s.look ?? s.space, key(s.to, t))); app.cam.updateProjectionMatrix(); app.cam.updateMatrixWorld()
      skip = true; app.shadows.redraw(); window.shot(null, 4 + t); skip = false
      scene.environmentIntensity *= s.fill; sun.intensity *= s.sun
      R.setRenderTarget(sum); R.setClearColor(0, 0); R.clear(); R.setRenderTarget(null)
      u.share.value = 1 / n
      for (let i = 0; i < n; i++) {
        const tt = t + ((i + 0.5) / n - 0.5) * shutter
        pose(s, tt)
        // Moments and lens points are mixed, so that a moving, unfocused thing leaves no pattern
        const j = (i * 5 + 2) % n, rad = Math.sqrt((j + 0.5) / n) * s.iris, ang = j * 2.39996 + 0.7, dx = rad * Math.cos(ang), dy = rad * Math.sin(ang)
        cam.updateProjectionMatrix()
        const p = cam.projectionMatrix.elements, ax = (((i * 0.7548777) % 1) - 0.5) * 2 / W, ay = (((i * 0.5698403) % 1) - 0.5) * 2 / H
        cam.position.add(new T.Vector3(dx, dy, 0).applyQuaternion(cam.quaternion)); p[8] = (-p[0] * dx) / focus + ax; p[9] = (-p[5] * dy) / focus + ay
        cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld()
        // Resolve after shutter time, camera jitter and lens shift. The viewer
        // camera can have a different aspect ratio or be looking elsewhere.
        const coverage = app.api.modelDetail(cam, H, s.padding ?? .08)
        if (app.jet.root.visible) app.jet.seatView(cam)
        app.people.draw(R, cam, H, app.env(), coverage)
        if (mirror) mirror.onBeforeRender = i ? () => {} : mirrored
        app.jet.burner.before(R, scene, cam); R.setRenderTarget(raw); R.clear(); draw(scene, cam)
        u.focus.value = focus; u.coc.value = (p[0] * s.iris * W) / 2 * 1.15 / Math.sqrt(n); u.seed.value = (i * 17 + k * 7) % 251
        airOf(u, { shot: s, cam, place, sun, time: tt, t: tt, hot: app.jet.burner.haze(cam), key })
        const auto = R.autoClear; R.autoClear = false; R.setRenderTarget(sum); draw(flat, eye); R.autoClear = auto
      }
      R.setRenderTarget(null); if (mirror) mirror.onBeforeRender = mirrored
      R.readRenderTargetPixels(sum, 0, 0, W, H, out)
      // 16 bit, square root, up to 16 times white
      const px = new Uint16Array(W * H * 3); for (let i = 0, q = 0; i < out.length; i += 4) for (let c = 0; c < 3; c++) px[q++] = Math.min(65535, Math.sqrt(Math.max(0, out[i + c]) / 16) * 65535)
      return text(px)
    },
  }
}
