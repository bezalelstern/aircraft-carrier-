// Film camera for the flight deck viewer. render.py puts this into the page opened with ?qa.
// One film frame is the mean of many pictures: each looks through another point of the lens
// and shows another moment of the open shutter. That gives focus and motion blur for everything,
// shaders of the ship, sea and crew included. Light is kept above display white, for the grade.
(() => {
  const Q = window.flightQA, T = Q.THREE, A = Q.app, R = A.api.renderer, M = A.model
  const canvas = R.domElement
  let ship = M; while (ship.parent.parent) ship = ship.parent
  const scene = ship.parent, sun = scene.children.find((o) => o.isDirectionalLight), mirror = scene.children.find((o) => o.type === 'Reflector')
  const cam = new T.PerspectiveCamera(20, 2.39, 0.2, 22000)
  cam.layers.mask = A.cam.layers.mask
  // The page draws the canvas too. That picture is not needed.
  const draw = R.render.bind(R)
  let skip = false
  R.render = (s, c) => { if (!(skip && s === scene && c === A.cam)) draw(s, c) }
  const mirrored = mirror?.onBeforeRender
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), flat = new T.Scene(), eye = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  flat.add(quad); quad.frustumCulled = false
  const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
  let W, H, raw, sum, out
  const u = { pic: { value: null }, depth: { value: null }, res: { value: new T.Vector2() }, near: { value: 1 }, far: { value: 1 }, coc: { value: 0 }, focus: { value: 1 }, share: { value: 1 }, seed: { value: 0 },
    toWorld: { value: new T.Matrix4() }, unproject: { value: new T.Matrix4() }, at: { value: new T.Vector3() }, sunDir: { value: new T.Vector3() }, haze: { value: new T.Vector4() }, glow: { value: new T.Color() }, drift: { value: new T.Vector3() }, floorY: { value: 0 }, puff: { value: new T.Vector4(0, 0, 0, 0) }, puffTo: { value: new T.Vector4(0, 0, 0, 1) } }
  const mix = new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, transparent: true, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, vertexShader, fragmentShader: `
    varying vec2 v;uniform sampler2D pic,depth;uniform vec2 res;uniform float near,far,coc,focus,share,seed,floorY;uniform mat4 toWorld,unproject;uniform vec3 at,sunDir,glow,drift;uniform vec4 haze,puff,puffTo;
    float dist(vec2 p){float d=texture2D(depth,p).r*2.-1.;return 2.*near*far/(far+near-d*(far-near));}
    // Back from the display curve, so that sun and lamps are much brighter than white
    vec3 open(vec3 c){c=pow(clamp(c,0.,1.),vec3(2.2));return c/(1.10-c*1.02);}
    float h(vec3 p){return fract(sin(dot(p,vec3(12.99,78.23,37.72)))*43758.55);}
    float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
    void main(){
      float z=dist(v),r=coc*abs(1./z-1./focus),spin=h(vec3(gl_FragCoord.xy,seed))*6.283;
      vec3 c=open(texture2D(pic,v).rgb);float w=1.;
      // Smooths over the step between two lens points. A blurred neighbour in front may cover a sharp pixel.
      for(int i=0;i<14;i++){float k=sqrt((float(i)+.5)/14.),a=float(i)*2.39996+spin;vec2 o=vec2(cos(a),sin(a))*k;
        float big=max(r,0.);for(int j=0;j<1;j++){vec2 p=v+o*max(big,coc*.0)/res;float q=dist(p),s=coc*abs(1./q-1./focus);float ok=q<z-.05*z?smoothstep(k*big*.6,k*big,s+.5):1.;c+=open(texture2D(pic,p).rgb)*ok;w+=ok;}}
      c/=w;
      // Haze with the sun in it, thicker near the deck, drifting with the wind
      vec4 e=unproject*vec4(v*2.-1.,1.,1.);vec3 ray=normalize((toWorld*vec4(normalize(e.xyz/e.w),0.)).xyz);float len=min(z/max(.2,dot(normalize(e.xyz/e.w),vec3(0,0,-1))),haze.w),side=pow(max(dot(ray,sunDir),0.),6.);
      float fog=0.,step=len/5.,from=h(vec3(gl_FragCoord.yx,seed+3.)),smoke=0.;
      for(int i=0;i<5;i++){vec3 p=at+ray*step*(float(i)+from);float y=p.y-floorY,low=exp(-max(y,0.)/haze.z);vec3 q=p*.16-drift*.16;float d=n(q)*.6+n(q*2.7+4.)*.3+n(q*6.1)*.1;
        fog+=(haze.x+haze.y*low*smoothstep(.36,.78,d))*step;
        if(puffTo.w>0.&&puff.w>0.){vec3 ab=puffTo.xyz-puff.xyz;float t=clamp(dot(p-puff.xyz,ab)/dot(ab,ab),0.,1.);float g=length(p-puff.xyz-ab*t)/(puff.w*(1.+2.2*t));smoke+=exp(-g*g*2.)*smoothstep(.30,.72,n(p*.55-drift*.9)*.65+n(p*1.7-drift*2.)*.35)*puffTo.w*step*(1.-.55*t);}}
      float a=1.-exp(-fog-smoke);
      c=mix(c,glow*(.32+2.4*side),a);
      gl_FragColor=vec4(c*share,share);
    }` })
  function size(w, h) {
    if (W === w && H === h) return
    W = w; H = h
    const opts = { type: T.HalfFloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter }
    raw = new T.WebGLRenderTarget(W, H, { ...opts, minFilter: T.LinearFilter, magFilter: T.LinearFilter, depthTexture: new T.DepthTexture(W, H, T.FloatType) })
    raw.isXRRenderTarget = true; raw.texture.colorSpace = T.SRGBColorSpace // same tone mapping as on the canvas
    sum = new T.WebGLRenderTarget(W, H, { type: T.FloatType, minFilter: T.NearestFilter, magFilter: T.NearestFilter, depthBuffer: false })
    u.res.value.set(W, H); u.pic.value = raw.texture; u.depth.value = raw.depthTexture; out = new Float32Array(W * H * 4)
  }
  const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k)
  // A value of a shot: a number or list, or keys [[time, value], …]
  function key(row, t) {
    if (!Array.isArray(row) || !Array.isArray(row[0])) return row
    if (t <= row[0][0]) return row[0][1]
    for (let i = 1; i < row.length; i++) if (t <= row[i][0]) { const [a, p] = row[i - 1], [b, q] = row[i], k = ease((t - a) / (b - a)); return Array.isArray(p) ? p.map((x, j) => lerp(x, q[j], k)) : lerp(p, q, k) }
    return row.at(-1)[1]
  }
  // Places: "jet" is metres from the flying aircraft (ahead, up, starboard), "deck" from the ship's origin
  // (X forward, Y up, Z starboard), "crew:<key>" from a person's feet on deck, without turning.
  const place = (space, a) => {
    if (space === 'jet') { Q.root.updateMatrixWorld(true); return Q.root.localToWorld(new T.Vector3(...a)) }
    if (space?.startsWith('crew:')) { const p = Q.people().people.find((q) => q.key === space.slice(5)); return M.localToWorld(new T.Vector3(p.x + a[0], 20.02 + a[1], p.z + a[2])) }
    return M.localToWorld(new T.Vector3(...a))
  }
  const shake = (t, k) => [Math.sin(t * 5.1) * .5 + Math.sin(t * 11.7 + 1) * .3 + Math.sin(t * 23.3) * .16, Math.sin(t * 6.3 + 2) * .5 + Math.sin(t * 13.1) * .3 + Math.sin(t * 27.9 + 4) * .16].map((x) => x * k)
  const plan = {}
  function aim(s, t) {
    const from = place(s.space, key(s.eye, t)), to = place(s.look ?? s.space, key(s.to, t)), [a, b] = shake(t, (s.shake ?? .4) * key(s.fov, t) / 900)
    cam.fov = key(s.fov, t); cam.position.copy(from); cam.up.set(0, 1, 0); cam.lookAt(to); cam.rotateY(a); cam.rotateX(b); cam.rotateZ(a * .6)
    plan.focus = s.focusAt ? from.distanceTo(place(s.focusAt[0], key(s.focusAt[1], t))) : key(s.focus, t) ?? from.distanceTo(to)
  }
  let mode = null
  window.film = {
    // Start a shot: which flight, light, what to hide
    begin(s, w, h) {
      size(w, h); cam.aspect = W / H
      if (mode !== s.mode) { Q.stop(); if (s.mode) Q.start(s.mode); mode = s.mode }
      A.view = 'orbit'
      A.lamps.mode('all', s.lamps ?? 'off')
      const cut = new Set(s.hide || []); for (const o of [...M.children, ...scene.children]) if (cut.has(o.name)) o.visible = false
    },
    frame(s, t, n, wide = 1) {
      const shutter = (s.shutter ?? 180) / 360 / 24
      Q.seek(t); Q.refresh(); M.updateWorldMatrix(true, true); aim(s, t)
      // The page's own frame moves the sea, lamps and shadows. Its camera decides the detail of people and aircraft.
      A.cam.fov = cam.fov; A.cam.position.copy(cam.position); A.cam.quaternion.copy(cam.quaternion); A.api.c.target.copy(place(s.look ?? s.space, key(s.to, t))); A.cam.updateProjectionMatrix(); A.cam.updateMatrixWorld()
      skip = true; if (s.shadow === 'live') A.shadows.redraw(); shot(null, s.sea ?? t); skip = false
      scene.environmentIntensity *= s.fill ?? .4; sun.intensity *= s.sun ?? 1.5
      u.sunDir.value.copy(sun.position).sub(sun.target.position).normalize()
      R.setRenderTarget(sum); R.setClearColor(0, 0); R.clear(); R.setRenderTarget(null)
      const [thin, low, tall, reach] = s.haze || [0, 0, 3, 300]
      u.haze.value.set(thin, low, tall, reach); u.glow.value.setRGB(...(s.glow || [1.5, .82, .36])); u.floorY.value = place('deck', [0, 20.02, 0]).y
      u.share.value = 1 / n
      for (let i = 0; i < n; i++) {
        const k = (i + .5) / n, tt = t + (k - .5) * shutter
        // Moments and lens points are mixed, so that a moving, unfocused thing leaves no pattern
        Q.seek(tt); Q.refresh(); M.updateWorldMatrix(true, true); aim(s, tt)
        const j = (i * 5 + 2) % n, rad = Math.sqrt((j + .5) / n) * (s.iris ?? .04) * wide, ang = j * 2.39996 + .7, dx = rad * Math.cos(ang), dy = rad * Math.sin(ang)
        cam.near = s.near ?? .25; cam.updateProjectionMatrix()
        const p = cam.projectionMatrix.elements, ax = ((i * .7548777) % 1 - .5) * 2 / W, ay = ((i * .5698403) % 1 - .5) * 2 / H
        cam.updateMatrixWorld(); cam.position.add(new T.Vector3(dx, dy, 0).applyQuaternion(cam.quaternion))
        p[8] = -p[0] * dx / plan.focus + ax; p[9] = -p[5] * dy / plan.focus + ay; cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); cam.updateMatrixWorld()
        if (mirror) mirror.onBeforeRender = i ? () => {} : mirrored
        R.setRenderTarget(raw); R.clear(); draw(scene, cam)
        u.near.value = cam.near; u.far.value = cam.far; u.focus.value = plan.focus
        u.coc.value = p[0] * (s.iris ?? .04) * wide * W / 2 * 1.15 / Math.sqrt(n)
        u.seed.value = i + t * 24; u.at.value.copy(cam.position); u.toWorld.value.extractRotation(cam.matrixWorld); u.unproject.value.copy(cam.projectionMatrixInverse)
        const wind = s.wind || [-9, .5, 1.5]; u.drift.value.set(...wind).multiplyScalar(tt)
        if (s.puff) { const [a, b, r, d] = [key(s.puff[0], tt), key(s.puff[1], tt), s.puff[2], key(s.puff[3], tt)]; const p1 = place(s.puffIn ?? 'jet', a), p2 = place(s.puffIn ?? 'jet', b); u.puff.value.set(p1.x, p1.y, p1.z, r); u.puffTo.value.set(p2.x, p2.y, p2.z, d) } else u.puff.value.w = 0
        const auto = R.autoClear; R.autoClear = false; quad.material = mix; R.setRenderTarget(sum); draw(flat, eye); R.autoClear = auto
      }
      R.setRenderTarget(null); if (mirror) mirror.onBeforeRender = mirrored
      R.readRenderTargetPixels(sum, 0, 0, W, H, out)
      // 16 bit, square root, up to 16 times white
      const px = new Uint16Array(W * H * 3); for (let i = 0, k = 0; i < out.length; i += 4) for (let c = 0; c < 3; c++) px[k++] = Math.min(65535, Math.sqrt(Math.max(0, out[i + c]) / 16) * 65535)
      const b = new Uint8Array(px.buffer); let text = ''; for (let i = 0; i < b.length; i += 32768) text += String.fromCharCode.apply(null, b.subarray(i, i + 32768))
      return btoa(text)
    },
    info: () => ({ focus: plan.focus, sun: u.sunDir.value.toArray(), sunOnShip: M.worldToLocal(M.localToWorld(new T.Vector3()).add(u.sunDir.value)).toArray(), jet: M.worldToLocal(Q.root.getWorldPosition(new T.Vector3())).toArray(), parts: M.children.map((o) => o.name || o.type), people: Q.people().people.filter((q) => q.key.startsWith('launch')).map((q) => [q.key, q.clip, +q.x.toFixed(1), +q.z.toFixed(1)]) }),
  }
})()
