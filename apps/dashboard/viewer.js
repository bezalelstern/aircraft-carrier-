// One canvas that shows a model, or two versions of it with one camera and one set of controls.
// Metres, X forward, Y up, Z starboard, as everywhere in the web scene.
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js'
import { shipRig, aircraftRig, tractorRig } from './rigs.js'

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const LIGHT = {
  day: { sky: '#aebfc6', sun: '#fff1dc', power: 3.3, env: 0.8, exposure: 0.92 },
  dusk: { sky: '#4a4650', sun: '#ffb27a', power: 1.9, env: 0.42, exposure: 0.95 },
  night: { sky: '#0d1114', sun: '#a9c0e6', power: 0.55, env: 0.12, exposure: 1.15 },
}

async function download(url, size, progress) {
  const r = await fetch(url)
  if (!r.ok) throw Error(`${url} answered ${r.status}`)
  const total = +r.headers.get('content-length') || size || 0
  if (!r.body) return r.arrayBuffer()
  const parts = [], reader = r.body.getReader()
  let n = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    parts.push(value)
    n += value.length
    progress?.(n, Math.max(total, n))
  }
  return new Blob(parts).arrayBuffer()
}

export function createStage(host, { onPick, onProgress, onSplit } = {}) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.setScissorTest(true)
  host.append(renderer.domElement)
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 9000),
    ctl = new OrbitControls(cam, renderer.domElement)
  ctl.enableDamping = true
  ctl.addEventListener('change', () => (dirty = 2))

  // Daylight reflections: a gradient sky over dark water, as in the ship viewer.
  const environment = (() => {
    const s = new THREE.Scene(), g = new THREE.SphereGeometry(50, 48, 24), p = g.attributes.position,
      col = new Float32Array(p.count * 3), c = new THREE.Color(),
      mix = (a, b, t) => c.set(a).lerp(new THREE.Color(b), t)
    for (let i = 0; i < p.count; i++) {
      const h = p.getY(i) / 50
      if (h > 0) mix('#e6eef2', '#5f97c9', Math.min(1, h ** 0.55))
      else mix('#7f9aa6', '#1b4256', Math.min(1, (-h) ** 0.4))
      c.multiplyScalar(h > 0 ? 1.25 : 0.8).toArray(col, i * 3)
    }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    s.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })))
    const pm = new THREE.PMREMGenerator(renderer), t = pm.fromScene(s, 0.02).texture
    pm.dispose()
    return t
  })()

  // Slot 0 holds the version on show. Slot 1 holds the one it is compared with.
  const slots = [0, 1].map(() => {
    const scene = new THREE.Scene(), sun = new THREE.DirectionalLight('#fff', 3)
    scene.background = new THREE.Color()
    scene.environment = environment
    sun.castShadow = true
    sun.shadow.mapSize.setScalar(2048)
    scene.add(sun, sun.target)
    const ground = new THREE.Mesh(new THREE.CircleGeometry(1, 96).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial())
    ground.receiveShadow = true
    scene.add(ground)
    return { scene, sun, ground, root: null, rig: null, key: '', box: new THREE.Box3() }
  })
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder)
  let dirty = 2, mode = 'single', split = 0.5, flick = 0, wire = false, light = 'day', running = false, last = 0, token = 0, isolated = false
  const runs = new Map(), pins = [], values = {}
  let picked = null
  const frame = new THREE.Box3Helper(new THREE.Box3(), '#ffd23f')
  frame.visible = false

  const parse = async (file, size, what) =>
    (await loader.parseAsync(await download(file, size, (n, t) => onProgress?.(what, n, t)), '')).scene
  function clear(s) {
    if (s.root) {
      s.scene.remove(s.root)
      s.root.traverse((o) => {
        if (!o.isMesh) return
        o.geometry.dispose()
        for (const m of [o.material].flat()) {
          for (const k in m) if (m[k]?.isTexture) m[k].dispose()
          m.dispose()
        }
      })
    }
    s.root = s.rig = null
    s.key = ''
  }

  async function fill(i, model, round) {
    const s = slots[i], key = `${model.id}/${round.id}`
    if (s.key === key) return
    const mine = token
    const root = await parse(round.file, round.bytes, round.id)
    if (round.paint) {
      // The moving E-2D and MH-60 files carry shapes only. Their paint is in the parked models.
      const paint = new Map()
      ;(await parse(round.paint, round.paintBytes, round.id + ' paint')).traverse((o) => o.isMesh && paint.set(o.material.name, o.material))
      root.traverse((o) => { if (o.isMesh) o.material = paint.get(o.material.name) || o.material })
    }
    const table = round.rig ? await (await fetch(round.rig)).json() : null
    if (mine !== token) return
    clear(s)
    root.traverse((o) => {
      if (!o.isMesh) return
      o.castShadow = o.name !== 'TieDowns' && !o.material.transparent
      o.receiveShadow = true
      for (const t of ['map', 'normalMap', 'roughnessMap']) if (o.material[t]) o.material[t].anisotropy = 8
      if (wire) o.material.wireframe = true
    })
    // One hull number at a time: the files hold several, one over the other.
    const numbers = new Set()
    root.traverse((o) => { const n = /Number_(\d{3})/.exec(o.name); if (n) numbers.add(n[1]) })
    const first = [...numbers].sort()[0]
    root.traverse((o) => { const n = /Number_(\d{3})/.exec(o.name); if (n && n[1] !== first) o.visible = false })
    s.root = root
    s.key = key
    s.scene.add(root)
    root.updateMatrixWorld(true)
    s.rig = model.kind === 'ship' ? shipRig(root) : model.kind === 'tractors' ? tractorRig(root) : aircraftRig(root, table)
    for (const id in values) s.rig.set(id, values[id])
    measure(s, model.kind)
  }

  function measure(s, kind) {
    s.root.updateMatrixWorld(true)
    s.box.makeEmpty()
    const b = new THREE.Box3()
    s.root.traverseVisible((o) => { if (o.isMesh) s.box.union(b.setFromObject(o)) })
    const size = s.box.getSize(V()), mid = s.box.getCenter(V()), r = size.length() / 2
    Object.assign(s.sun.shadow.camera, { left: -r, right: r, top: r, bottom: -r, near: r * 0.1, far: r * 5 })
    s.sun.shadow.camera.updateProjectionMatrix()
    s.sun.shadow.normalBias = r * 0.0006
    s.sun.shadow.bias = -0.0004
    s.sun.position.copy(mid).add(V(0.55, 0.62, 0.55).multiplyScalar(r * 2.4))
    s.sun.target.position.copy(mid)
    s.sun.target.updateMatrixWorld()
    const ship = kind === 'ship'
    s.ground.scale.setScalar(ship ? 4200 : r * 14)
    s.ground.position.set(mid.x, ship ? 0 : s.box.min.y - 0.002, mid.z)
    s.ground.material.color.set(ship ? '#0d3345' : '#4c5153')
    s.ground.material.roughness = ship ? 0.35 : 0.94
  }

  function relight() {
    const L = LIGHT[light]
    renderer.toneMappingExposure = L.exposure
    for (const s of slots) {
      s.scene.background.set(L.sky)
      s.scene.fog = s.box.isEmpty() ? null : new THREE.Fog(L.sky, s.box.getSize(V()).length() * 2.6, s.box.getSize(V()).length() * 11)
      s.scene.environmentIntensity = L.env
      s.sun.color.set(L.sun)
      s.sun.intensity = L.power
    }
    touch()
  }
  const touch = () => { renderer.shadowMap.needsUpdate = true; dirty = 2 }

  const LOOK = { 'Three-quarter': [0.72, 0.34, 0.62], Side: [0, 0.06, 1], Front: [1, 0.1, 0.001], Rear: [-1, 0.16, 0.25], Above: [0.001, 1, 0.001] }
  function view(name = 'Three-quarter', about) {
    const s = slots[0]
    if (!s.root) return
    const b = about || s.box, size = b.getSize(V()), mid = b.getCenter(V()), d = V(...LOOK[name]).normalize(),
      a = cam.aspect, t = Math.tan((cam.fov * Math.PI) / 360)
    // Distance at which all eight corners fit, so that a long ship fills the picture.
    const m = new THREE.Matrix4().lookAt(d, V(), V(0, 1, 0)).invert()
    let need = 0
    for (let i = 0; i < 8; i++) {
      const p = V(i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5).multiply(size).applyMatrix4(m)
      need = Math.max(need, p.z + Math.abs(p.x) / (t * a), p.z + Math.abs(p.y) / t)
    }
    ctl.target.copy(mid)
    cam.position.copy(mid).addScaledVector(d, Math.max(need * (mode === 'side' ? 1 : 0.86), 1))
    ctl.minDistance = 0.3
    ctl.maxDistance = Math.max(20, slots[0].box.getSize(V()).length() * 6)
    ctl.update()
    dirty = 2
  }

  function resize() {
    const w = host.clientWidth, h = host.clientHeight
    if (!w || !h) return
    renderer.setSize(w, h)
    cam.aspect = (mode === 'side' ? w / 2 : w) / h
    cam.updateProjectionMatrix()
    dirty = 2
  }
  const watch = new ResizeObserver(resize)
  watch.observe(host)

  function paint(i, x, w) {
    const s = slots[i], W = host.clientWidth, H = host.clientHeight
    if (!s.root) return
    renderer.setScissor(x, 0, w, H)
    if (mode === 'side') renderer.setViewport(x, 0, w, H)
    else renderer.setViewport(0, 0, W, H)
    renderer.shadowMap.needsUpdate = stale
    renderer.render(s.scene, cam)
  }
  let stale = true
  function draw() {
    const W = host.clientWidth, d = cam.position.distanceTo(ctl.target)
    cam.near = Math.max(0.03, Math.min(d * 0.1, 60))
    cam.updateProjectionMatrix()
    stale = renderer.shadowMap.needsUpdate
    if (picked && frame.visible) frame.box.setFromObject(picked.object)
    if (mode === 'single' || !slots[1].root) paint(0, 0, W)
    else if (mode === 'side') { paint(1, 0, Math.floor(W / 2)); paint(0, Math.floor(W / 2), Math.ceil(W / 2)) }
    else if (mode === 'slider') { const x = Math.round(W * split); paint(1, 0, x); paint(0, x, W - x) }
    else paint(flick ? 1 : 0, 0, W)
    renderer.shadowMap.needsUpdate = false
  }

  function set(id, v) {
    values[id] = v
    for (const s of slots) s.rig?.set(id, v)
    touch()
  }
  const range = (id) => slots.map((s) => s.rig?.items.find((i) => i.id === id)).find(Boolean)
  // Moves a part through its range and back, at the speed noted for the part.
  function play(id, on = true) {
    const r = range(id)
    if (!on || !r) return void runs.delete(id)
    runs.set(id, { r, dir: (values[id] ?? r.value) >= r.max - 1e-6 ? -1 : 1, hold: 0 })
  }
  let onMove = null
  function step(dt) {
    for (const [id, q] of runs) {
      const { r } = q
      if (q.hold > 0) { q.hold -= dt; continue }
      let v = (values[id] ?? r.value) + (q.dir * (r.max - r.min) * dt) / Math.max(0.8, r.seconds || 3)
      if (r.loop) v = r.min + ((v - r.min) % (r.max - r.min))
      else if (v >= r.max) { v = r.max; q.dir = -1; q.hold = 0.7 }
      else if (v <= r.min) { v = r.min; q.dir = 1; q.hold = 0.7 }
      set(id, v)
      onMove?.(id, v)
    }
  }
  let clock = 0
  function loop(t) {
    if (!running) return
    requestAnimationFrame(loop)
    const dt = Math.min(0.1, (t - last) / 1000)
    last = t
    step(dt)
    ctl.update()
    if (mode === 'flicker' && slots[1].root && (clock += dt) > 0.9) { clock = 0; flick = 1 - flick; dirty = Math.max(dirty, 1); onSplit?.(flick) }
    if (dirty > 0) { dirty--; draw() }
  }

  // A click names the part. A drag turns the camera.
  let down = null
  renderer.domElement.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]))
  renderer.domElement.addEventListener('pointerup', (e) => {
    if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 4) return
    const b = host.getBoundingClientRect(), W = b.width
    let x = e.clientX - b.left, i = 0, w = W
    if (slots[1].root) {
      if (mode === 'side') { w = W / 2; if (x < w) i = 1; else x -= w }
      else if (mode === 'slider') i = x < W * split ? 1 : 0
      else if (mode === 'flicker') i = flick
    }
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2((x / w) * 2 - 1, 1 - ((e.clientY - b.top) / b.height) * 2), cam)
    const seen = []
    slots[i].root?.traverseVisible((o) => o.isMesh && seen.push(o))
    const hit = ray.intersectObjects(seen, false)[0]
    select(hit ? { object: hit.object, slot: i, local: hit.object.worldToLocal(hit.point.clone()) } : null)
  })
  const part = (o) => { while (o && (!o.name || /_Mesh(_\d+)?$/.test(o.name)) && o.parent) o = o.parent; return o?.name || 'part' }
  function select(p) {
    if (isolated) isolate(false)
    picked = p
    frame.visible = !!p
    if (p) { slots[p.slot].scene.add(frame); frame.box.setFromObject(p.object) }
    dirty = 2
    onPick?.(p && { name: part(p.object), node: p.object.name, slot: p.slot, local: p.local.toArray().map((v) => +v.toFixed(4)) })
  }
  const hidden = []
  function isolate(on) {
    isolated = on && !!picked
    while (hidden.length) hidden.pop().visible = true
    if (isolated) {
      slots[picked.slot].root.traverse((o) => { if (o.isMesh && o.visible && o !== picked.object) { o.visible = false; hidden.push(o) } })
      view('Three-quarter', new THREE.Box3().setFromObject(picked.object))
    } else if (slots[0].root) view()
    touch()
    return isolated
  }

  // Notes hang on the part itself, so they move with it.
  const dot = new THREE.CanvasTexture(Object.assign(document.createElement('canvas'), { width: 64, height: 64 }))
  { const g = dot.image.getContext('2d'); g.fillStyle = '#17191a'; g.beginPath(); g.arc(32, 32, 30, 0, 7); g.fill(); g.fillStyle = '#ffd23f'; g.beginPath(); g.arc(32, 32, 22, 0, 7); g.fill(); dot.needsUpdate = true }
  function showNotes(notes) {
    while (pins.length) pins.pop().removeFromParent()
    for (const n of notes)
      for (const s of slots) {
        if (s.key !== `${n.model}/${n.round}`) continue
        const o = s.root.getObjectByName(n.node)
        if (!o) continue
        const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: dot, sizeAttenuation: false, depthTest: false, toneMapped: false, fog: false }))
        p.position.fromArray(n.local)
        const k = o.getWorldScale(V())
        p.scale.set(0.022 / k.x, 0.022 / k.y, 1)
        p.renderOrder = 9
        o.add(p)
        pins.push(p)
      }
    dirty = 2
  }

  return {
    async show(model, round, other) {
      const mine = ++token, fresh = !slots[0].key.startsWith(model.id + '/')
      if (isolated) isolate(false)
      select(null)
      if (fresh) { runs.clear(); for (const k in values) delete values[k] }
      await fill(0, model, round)
      if (mine !== token) return false
      if (other) await fill(1, model, other)
      else clear(slots[1])
      if (mine !== token) return false
      relight()
      if (fresh) { resize(); view() }
      return true
    },
    // Rows of both versions, each once, with the versions that have it.
    items() {
      const m = new Map()
      slots.forEach((s, i) => s.rig?.items.forEach((r) => { const q = m.get(r.id) || { ...r, value: values[r.id] ?? r.value, in: [] }; q.in.push(i); m.set(r.id, q) }))
      return [...m.values()]
    },
    set, play, view, isolate, showNotes, select,
    playing: (id) => runs.has(id),
    stop: () => runs.clear(),
    rest() { runs.clear(); for (const r of this.items()) set(r.id, slots.map((s) => s.rig?.items.find((i) => i.id === r.id)).find(Boolean).value); for (const k in values) delete values[k] },
    set onMove(f) { onMove = f },
    mode(m) { const was = mode; mode = m; flick = 0; clock = 0; resize(); if ((was === 'side') !== (m === 'side')) view() },
    split(x) { split = x; dirty = 2 },
    wire(on) { wire = on; for (const s of slots) s.root?.traverse((o) => { if (o.isMesh) o.material.wireframe = on }); dirty = 2 },
    light(l) { light = l; relight() },
    run(on) { if (on === running) return; running = on; if (on) { last = performance.now(); resize(); requestAnimationFrame(loop) } },
    redraw() { draw() },
    looks: Object.keys(LOOK),
    qa: { slots, cam, ctl, renderer, draw, step },
  }
}
