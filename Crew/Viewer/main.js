import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { createCrew, JERSEY, LABELS } from '../Web/crew.js'
import { planWalk } from '../Web/gait.js'
import glb from '../Web/Crew-C01-web.glb'
import motion from '../Web/Crew-Motion.bin'
import info from '../Web/Crew-Motion.json'
import color from '../Web/Crew-C01-Color.webp'
import normal from '../Web/Crew-C01-Normal.webp'
import surface from '../Web/Crew-C01-Surface.webp'
import tint from '../Web/Crew-C01-Tint.webp'

const $ = s => document.querySelector(s), qa = new URLSearchParams(location.search).has('qa')
const picture = async b => { const i = new Image(); i.src = URL.createObjectURL(new Blob([b], { type: 'image/webp' })); await i.decode(); return i }
const NAMES = { idle: 'Stand', wait: 'Wait', wait2: 'Wait, other way', shift: 'Shift weight', arms: 'Arms folded', hips: 'Hands on hips', talk: 'Talk', walk: 'Walk', jog: 'Jog', kneel: 'Kneel and work', brace: 'Brace', come: 'Come ahead', turnL: 'Turn left', turnR: 'Turn right', stop: 'Stop', tension: 'Tension', tensionR: 'Tension, mirrored', thumb: 'Thumbs up', salute: 'Salute', launch: 'Launch', launchR: 'Launch, mirrored' }
const lit = c => (wands && info.clips[c + 'W'] ? c + 'W' : c); let wands = false, night = false
const renderer = new T.WebGLRenderer({ canvas: $('#c'), antialias: true, preserveDrawingBuffer: qa })
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap; renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .95
const scene = new T.Scene(), camera = new T.PerspectiveCamera(38, 1, .05, 400), orbit = new OrbitControls(camera, $('#c'))
orbit.enableDamping = true; orbit.maxPolarAngle = 1.56; orbit.minDistance = .6; orbit.maxDistance = 90; orbit.target.set(0, .95, 0); camera.position.set(1.7, 1.5, 3.9)

// Sky, used for light as well
const sun = new T.Vector3(.55, .62, .56).normalize()
const sky = new T.Mesh(new T.SphereGeometry(200, 32, 16), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { sun: { value: sun }, night: { value: 0 } },
  vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 d;uniform vec3 sun;uniform float night;void main(){vec3 v=normalize(d);float h=max(v.y,0.);vec3 c=mix(vec3(.62,.71,.78),vec3(.17,.31,.52),pow(h,.55));c=mix(c,vec3(.075,.09,.105),smoothstep(.0,-.05,v.y));float s=max(dot(v,sun),0.);c+=vec3(1.,.9,.72)*(pow(s,900.)*14.+pow(s,24.)*.22);c=mix(c,mix(vec3(.012,.018,.03),vec3(.004,.007,.014),h)+vec3(.8)*step(.9994,fract(sin(dot(floor(v*420.),vec3(12.9,78.2,37.7)))*43758.5))*step(.05,v.y)*.5,night);gl_FragColor=vec4(c,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }))
const pm = new T.PMREMGenerator(renderer), es = new T.Scene(); es.add(sky.clone()); scene.environment = pm.fromScene(es, 0, .1, 500).texture; scene.environmentIntensity = .75; scene.add(sky)
const light = new T.DirectionalLight(0xfff1dc, 3.1); light.position.copy(sun).multiplyScalar(30); light.castShadow = true; light.shadow.mapSize.set(2048, 2048); light.shadow.bias = -.0004; light.shadow.normalBias = .012; scene.add(light, light.target)
const flood = new T.SpotLight(0xffc98a, 0, 60, .9, .8, 1.6); flood.position.set(9, 11, 7); flood.target.position.set(0, 0, 0); scene.add(flood, flood.target)   // island floodlight at night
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

let clip = 'wait', jersey = 'yellow', count = 1, detail, time = 0
const TEAM = ['yellow', 'green', 'green', 'blue', 'red', 'white', 'brown', 'purple', 'yellow', 'green', 'blue', 'red'], PLAY = { yellow: ['come', 'turnL', 'arms', 'tension', 'wait'], green: ['kneel', 'wait', 'thumb', 'talk', 'walk', 'shift', 'hips'], blue: ['wait2', 'walk', 'kneel', 'shift', 'arms'], red: ['arms', 'wait', 'hips', 'talk'], white: ['thumb', 'walk', 'wait2'], brown: ['wait', 'hips', 'kneel', 'shift'], purple: ['kneel', 'talk', 'wait2'] }
const BACK = { yellow: ['1', '4', '2', '5'], blue: ['3', '6', 'TRACTOR', 'E'], green: ['CATAPULT', 'GEAR', ''], red: ['ORDNANCE', 'CRASH'], purple: ['FUELS'], white: ['SAFETY'], brown: ['LINE', ''], black: [''] }
const nth = (a, i) => a[i % a.length]
function fill() {
  crew.clear()
  if (count === 1) crew.add({ jersey, label: BACK[jersey][0], wands, seed: 3 })
  else for (let i = 0; i < count; i++) {
    const a = i * 2.39996, d = count === 12 ? 1.0 + Math.sqrt(i) * 1.05 : 1.2 + Math.sqrt(i) * 1.9, p = crew.add({ x: Math.sin(a) * d, z: Math.cos(a) * d - (count === 12 ? .5 : 5), heading: Math.sin(i * 7.3) * 1.4, jersey: TEAM[i % 12], label: nth(BACK[TEAM[i % 12]], i / 12 | 0 || i), wands: wands && TEAM[i % 12] === 'yellow', seed: i })
    p.clip = lit(p.base = nth(PLAY[TEAM[i % 12]], (i / 12 | 0) + (i % 12 > 7 ? 1 : i % 12 === 2 ? 1 : 0))); p.time = p.phase; p.home = p.at.clone(); p.h0 = p.heading
  }
  if (count === 1) { const p = crew.people[0]; if (clip === 'walk' || clip === 'jog') { p.base = 'walk'; p.clip = 'wait' } else p.clip = lit(clip) }
  const w = count === 1 ? 3 : count === 12 ? 8 : 22; Object.assign(light.shadow.camera, { left: -w, right: w, top: w, bottom: -w, near: 1, far: 80 }); light.shadow.camera.updateProjectionMatrix()
}
function play(p, c) { p.over = p.steps = null; if (p.clip === c && !p.clipB) return; if (p.clipB) { p.clip = p.clipB; p.time = p.timeB } p.clipB = c; p.timeB = 0; p.mix = 0; p.t = 0 }
const e = new T.Vector3()
// To and fro between two places: leave, walk, stop, turn. Everything follows from the time.
function stroll(p) {
  const d = count === 1 ? 3.6 : 3, a = count === 1 ? .35 : p.h0, home = p.home || p.at.clone(), size = { wide: p.wide, tall: p.tall, pace: p.pace }, stand = { clip: 'wait', time: 0 }
  const A = { x: home.x - Math.sin(a) * d / 2, z: home.z - Math.cos(a) * d / 2, heading: a + .5 }, B = { x: home.x + Math.sin(a) * d / 2, z: home.z + Math.cos(a) * d / 2, heading: a + 2.3 }, go = gait => (from, to) => planWalk(crew.rig, { from, to, size, before: stand, after: stand, gait })
  const plan = go(count === 1 ? clip : 'walk'); return { go: plan(A, B), back: plan(B, A), wait: 1.6 }
}
function step(dt) {
  time += dt
  for (const p of crew.people) {
    if (p.base === 'walk') { const o = (p.route ??= stroll(p)), all = o.go.T + o.back.T + 2 * o.wait, t = (time + p.phase) % all, first = t < o.wait + o.go.T; p.clipB = p.over = p.steps = null; (first ? o.go : o.back).pose(p, first ? t - o.wait : t - 2 * o.wait - o.go.T, time, time) }
    const v = dt * p.pace; if (p.base !== 'walk') p.time += v
    if (p.clipB && p.base !== 'walk') { p.timeB += v; p.t = Math.min(1, (p.t || 0) + dt / .7); p.mix = p.t * p.t * (3 - 2 * p.t); if (p.t >= 1) { p.clip = p.clipB; p.time = p.timeB; p.clipB = null; p.mix = 0 } }
    // Glance around, and at the camera now and then
    const s = time * .23 + p.phase, busy = !['wait', 'wait2', 'shift', 'idle', 'arms', 'hips', 'talk'].includes(p.clipB || p.clip), n = Math.sin(s * 2.1) * Math.sin(s * .83 + 1), k = T.MathUtils.smoothstep(Math.sin(s * 1.27 + 2), .1, .5)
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
on('#motion', v => { const was = clip; clip = v; const away = ['walk', 'jog']; if (count === 1) { if (away.includes(v) || away.includes(was)) fill(); else play(crew.people[0], lit(v)) } else crew.people.forEach(p => { p.base = v === 'walk' || v === 'jog' ? 'walk' : 0; p.route = p.over = p.steps = null; if (p.base) { p.clipB = null; p.clip = 'wait' } else play(p, lit(v)) }) })
on('#jersey', v => { jersey = v; if (count === 1) { crew.people[0].wear(v); crew.people[0].kind[3] = LABELS.indexOf(BACK[v][0]) + crew.people[0].kind[3] % 1 } })
on('#light', v => { night = v === 'n'; wands = night; dusk(); fill() })
on('#count', v => { count = +v; fill(); const d = { 1: [1.7, 1.5, 3.9], 12: [3, 2.4, 8.5], 60: [7, 4.5, 19] }[v]; camera.position.set(...d) })
on('#detail', v => (detail = v === '' ? undefined : +v))
$('#wind').oninput = ev => (crew.wind.value = +ev.target.value); crew.wind.value = .6
$('#hide').onclick = () => { const m = $('#p').classList.toggle('min'); $('#hide').textContent = m ? 'Controls' : 'Hide' }
function dusk() { sky.material.uniforms.night.value = night ? 1 : 0; crew.glow.value = night ? 1 : 0; light.intensity = night ? .22 : 3.1; light.color.set(night ? 0x9db7ee : 0xfff1dc); scene.environmentIntensity = night ? .05 : .75; flood.intensity = night ? 160 : 0; scene.fog.color.set(night ? 0x05080d : 0x9fb2bf) }
$('#l').remove()
renderer.info.autoReset = false
let last = performance.now(), n = 0, sum = 0
function tick(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now; step(dt); orbit.update(); draw(); n++; sum += dt
  if (sum > .5) { const t = crew.levels.reduce((a, l) => a + l.count * l.userData.tris, 0); $('#s').textContent = `${crew.people.length} ${crew.people.length === 1 ? 'person' : 'people'}, ${t.toLocaleString('en')} triangles, ${Math.round(n / sum)} frames per second`; n = sum = 0 }
  requestAnimationFrame(tick)
}
if (qa) Object.assign(window, { T, crew, camera, orbit, scene, step, draw, renderer, set: o => { if (o.count) { count = o.count; } if ('detail' in o) detail = o.detail; if (o.jersey) jersey = o.jersey; if (o.clip) clip = o.clip; if ('night' in o) { night = wands = o.night; dusk() } fill() } })
else requestAnimationFrame(tick)
window.ready = true
