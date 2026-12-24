import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createCrew, JERSEY } from '../Web/crew.js'
import glb from '../Web/Crew-C01-web.glb'
import motion from '../Web/Crew-Motion.bin'
import info from '../Web/Crew-Motion.json'
import color from '../Web/Crew-C01-Color.webp'
import normal from '../Web/Crew-C01-Normal.webp'
import surface from '../Web/Crew-C01-Surface.webp'
import tint from '../Web/Crew-C01-Tint.webp'

const $ = s => document.querySelector(s), qa = new URLSearchParams(location.search).has('qa')
const picture = async b => { const i = new Image(); i.src = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); await i.decode(); return i }
const NAMES = { idle: 'Stand', walk: 'Walk', come: 'Come ahead', direct: 'Direct', kneel: 'Kneel and work', brace: 'Brace' }
const renderer = new T.WebGLRenderer({ canvas: $('#c'), antialias: true, preserveDrawingBuffer: qa })
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95
const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .05, 400), orbit = new OrbitControls(camera, $('#c'))
orbit.enableDamping = true; orbit.maxPolarAngle = 1.56; orbit.minDistance = .6; orbit.maxDistance = 90; orbit.target.set(0, .95, 0); camera.position.set(1.7, 1.5, 3.9)

// Sky, used for light as well
const sun = new T.Vector3(.55, .62, .56).normalize()
const sky = new T.Mesh(new T.SphereGeometry(200, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { sun: { value: sun } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 d;uniform vec3 sun;void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(vec3(.62,.71,.78),vec3(.17,.31,.52),pow(h,.55));c=mix(c,vec3(.075,.09,.105),smoothstep(.0,-.05,v.y));float s=max(dot(v,sun),0.);c+=vec3(1.,.9,.72)*(pow(s,900.)*14.+pow(s,24.)*.22);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.add(sky.clone()); scene.environment = pm.fromScene(es, 0, .1, 500).texture; scene.environmentIntensity = .75; scene.add(sky)
const light = new T.DirectionalLight(0xfff1dc, 3.1); light.position.copy(sun).multiplyScalar(30); light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.bias = -.0004; light.shadow.normalBias = .012; scene.add(light, light.target)
// Deck: rough non-skid with a painted line and tie-down points
{
  const c = document.createElement('canvas'); c.width = c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#34383b'; x.fillRect(0, 0, 1024, 1024)
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 52000; i++) { x.fillStyle = `rgba(${r() < .5 ? '10,11,12' : '125,130,132'},${r() * .22})`; x.fillRect(r() * 1024, r() * 1024, 1 + r() * 2.4, 1 + r() * 2.4) }
  for (let i = 0; i < 26; i++) { x.strokeStyle = `rgba(14,15,16,${.05 + r() * .12})`; x.lineWidth = 6 + r() * 26; x.beginPath(); const y = r() * 1024; x.moveTo(-20, y); x.bezierCurveTo(300, y + r() * 60, 700, y - r() * 60, 1044, y + r() * 40); x.stroke() }
  const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(40, 40); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8
  const deck = new T.Mesh(new T.PlaneGeometry(160, 160), new T.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: 1.2, roughness: .93 })); deck.rotation.x = -Math.PI / 2; deck.receiveShadow = true; scene.add(deck)
  const line = new T.Mesh(new T.PlaneGeometry(.3, 160), new T.MeshStandardMaterial({ color: 0xb8b9b2, roughness: .9, transparent: true, opacity: .8 })); line.rotation.x = -Math.PI / 2; line.position.set(-1.1, .004, 0); line.receiveShadow = true; scene.add(line)
  scene.fog = new T.Fog(0x9fb2bf, 40, 130)
}

const model = (await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.byteLength), '')).scene
const [mc, mn, ms, mt] = await Promise.all([color, normal, surface, tint].map(picture))
const crew = createCrew({ model, motion: motion.buffer.slice(motion.byteOffset, motion.byteOffset + motion.byteLength), info, color: mc, normal: mn, surface: ms, tint: mt }, 64)
scene.add(crew.group)

let clip = 'idle', jersey = 'yellow', count = 1, detail, time = 0
const TEAM = ['yellow', 'green', 'green', 'blue', 'red', 'white', 'brown', 'purple', 'yellow', 'green', 'blue', 'red'], PLAY = ['come', 'kneel', 'idle', 'idle', 'brace', 'idle', 'idle', 'walk', 'direct', 'kneel', 'walk', 'idle']
function fill() {
  crew.clear()
  if (count === 1) crew.add({ jersey, seed: 3 })
  else for (let i = 0; i < count; i++) {
    const a = i * 2.39996, d = count === 12 ? 1.0 + Math.sqrt(i) * 1.05 : 1.2 + Math.sqrt(i) * 1.9, p = crew.add({ x: Math.sin(a) * d, z: Math.cos(a) * d - (count === 12 ? .5 : 5), heading: Math.sin(i * 7.3) * 1.4, jersey: TEAM[i % 12], seed: i })
    p.clip = p.base = PLAY[(i * 5 + (i / 12 | 0)) % 12]; p.home = p.at.clone(); p.h0 = p.heading
  }
  if (count === 1) crew.people[0].clip = clip
  const w = count === 1 ? 3 : count === 12 ? 8 : 22; Object.assign(light.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 80 }); light.shadow.camera.updateProjectionMatrix()
}
function play(p, c) { if (p.clip === c && !p.clipB) return; if (p.clipB) { p.clip = p.clipB; p.time = p.timeB } p.clipB = c; p.timeB = 0; p.mix = 0; p.t = 0 }
const e = new T.Vector3()
function step(dt) {
  time += dt
  for (const p of crew.people) {
    const v = dt * p.pace; p.time += v
    if (p.clipB) { p.timeB += v; p.t = Math.min(1, (p.t || 0) + dt / .4); p.mix = p.t * p.t * (3 - 2 * p.t); if (p.t >= 1) { p.clip = p.clipB; p.time = p.timeB; p.clipB = null; p.mix = 0 } }
    if (p.base === 'walk') { const r = 1.6, w = info.clips.walk.speed * p.pace * p.tall / r, a = p.phase + time * w; p.at.set(p.home.x + r * Math.cos(a), 0, p.home.z + r * Math.sin(a)); p.heading = -a }
    // Glance around, and at the camera now and then
    const s = time * .23 + p.phase, busy = ['kneel', 'direct'].includes(p.clipB || p.clip), n = Math.sin(s * 2.1) * Math.sin(s * .83 + 1), k = T.MathUtils.smoothstep(Math.sin(s * 1.27 + 2), .1, .5)
    e.copy(camera.position).sub(p.at); let yaw = Math.atan2(e.x, e.z) - p.heading; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); const see = Math.abs(yaw) < 1.5 ? k : 0
    const ty = busy ? 0 : T.MathUtils.lerp(n * .7, T.MathUtils.clamp(yaw, -1.1, 1.1), see), tp = busy ? 0 : T.MathUtils.lerp(Math.sin(s * 1.6) * .07, -Math.atan2(e.y - 1.62, Math.hypot(e.x, e.z)), see), f = 1 - Math.exp(-dt * 5)
    p.yaw += (ty - p.yaw) * f; p.pitch += (T.MathUtils.clamp(tp, -.4, .35) - p.pitch) * f
  }
}
function size() { const w = innerWidth, h = innerHeight; renderer.setPixelRatio(Math.min(2, devicePixelRatio)); renderer.setSize(w, h, false); camera.aspect = w / h; const tall = w < 620; camera.setViewOffset(w, h, 0, tall ? h * .17 : 0, w, h); camera.updateProjectionMatrix() }
addEventListener('resize', size); size(); fill()
function draw() { crew.update(time, camera, renderer.domElement.height, detail); renderer.info.reset(); renderer.render(scene, camera) }
const pick = (box, b) => box.querySelectorAll('button').forEach(o => o.setAttribute('aria-pressed', o === b))
for (const [k, n] of Object.entries(NAMES)) $('#motion').insertAdjacentHTML('beforeend', `<button data-v="${k}" aria-pressed="${k === clip}">${n}</button>`)
for (const [k, c] of Object.entries(JERSEY)) if (k !== 'black') $('#jersey').insertAdjacentHTML('beforeend', `<button data-v="${k}" aria-label="${k}" title="${k}" aria-pressed="${k === jersey}" style="background:#${c.toString(16).padStart(6, '0')}"></button>`)
const on = (id, f) => $(id).addEventListener('click', ev => { const b = ev.target.closest('button'); if (b) { pick($(id), b); f(b.dataset.v) } })
on('#motion', v => { clip = v; if (count === 1) play(crew.people[0], v); else crew.people.forEach(p => { p.base = v === 'walk' ? 'walk' : 0; play(p, v) }) })
on('#jersey', v => { jersey = v; if (count === 1) crew.people[0].wear(v) })
on('#count', v => { count = +v; fill(); const d = { 1: [1.7, 1.5, 3.9], 12: [3, 2.4, 8.5], 60: [7, 4.5, 19] }[v]; camera.position.set(...d) })
on('#detail', v => (detail = v === '' ? undefined : +v))
$('#wind').oninput = ev => (crew.wind.value = +ev.target.value); crew.wind.value = .6
$('#hide').onclick = () => { const m = $('#p').classList.toggle('min'); $('#hide').textContent = m ? 'Controls' : 'Hide' }
$('#l').remove()
renderer.info.autoReset = false
let last = performance.now(), n = 0, sum = 0
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; step(dt); orbit.update(); draw(); n++; sum += dt
  if (sum > .5) { const t = crew.levels.reduce((a, l) => a + l.count * l.userData.tris, 0); $('#s').textContent = `${crew.people.length} ${crew.people.length === 1 ? 'person' : 'people'}, ${t.toLocaleString('en')} triangles, ${Math.round(n / sum)} frames per second`; n = sum = 0 }
  requestAnimationFrame(tick)
}
if (qa) Object.assign(window, { T, crew, camera, orbit, scene, step, draw, renderer, set: o => { if (o.count) { count = o.count; } if ('detail' in o) detail = o.detail; if (o.jersey) jersey = o.jersey; if (o.clip) clip = o.clip; fill() } })
else requestAnimationFrame(tick)
window.ready = true
