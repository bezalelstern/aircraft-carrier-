import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import { landingRoll, noseTime, spin, dropHeight, seatWire } from '../apps/experience/impact.mjs'

const require = createRequire(new URL('../Ocean/package.json', import.meta.url))
const T = require('three')
const root = fileURLToPath(new URL('../', import.meta.url))
const { outputFiles } = require('esbuild').buildSync({
  stdin: { contents: "export * from './Landing/Web/recovery.js'; export * from './Landing/Web/wire.js'; export * from './apps/film/lens.js'", resolveDir: root },
  bundle: true, platform: 'node', format: 'cjs', external: ['three'], write: false,
})
const mod = { exports: {} }
const canvas = { getContext: () => ({ createImageData: () => ({ data: new Uint8Array(64*64*4) }), putImageData() {} }) }
new Function('require', 'module', 'document', outputFiles[0].text)(require, mod, { createElement: () => canvas })
const { recover, wire, uniforms, airOf } = mod.exports

test('independent rolling starts from rest at each contact and is seekable', () => {
  const run = recover({ rough: .3 })
  const first = run.sum.td, next = noseTime(run)
  assert.ok(first < next && next < run.sum.stop)
  function sample(key, time) {
    const x = time*60, i = Math.floor(x)
    return run[key][i] + (x-i)*(run[key][i+1]-run[key][i])
  }
  const roll = t => landingRoll(run, t, sample('x', t), sample)
  const end = roll(run.sum.stop)
  assert.deepEqual(roll(first), { roll_m: 0, roll_nose: 0 })
  assert.equal(roll(next).roll_nose, 0)
  assert.ok(roll(next).roll_m > 0 && roll(next+.01).roll_nose > 0)
  assert.ok(end.roll_m > end.roll_nose)
  assert.deepEqual(roll(run.sum.stop), end)
  assert.ok(spin(.001,2.8) < 1e-6 && spin(.001,2.8) > 0)
  assert.ok(Math.abs(spin(100,2.8)-spin(99,2.8)-1)<1e-9)
})

test('wave-off and no nose contact do not sample a nonexistent event', () => {
  const no = () => { throw Error('not on deck') }
  for (const td of [Infinity, null]) {
    const run = { sum: { td }, nc: [] }
    assert.equal(noseTime(run), Infinity)
    assert.deepEqual(landingRoll(run, 16, 12, no), { roll_m: 0, roll_nose: 0 })
  }
  const run = { sum: { td: 0 }, nc: [0,0,0] }
  assert.equal(landingRoll(run, 1, 23, (_,t) => t === 0 ? 0 : no()).roll_nose, 0)
})

test('wire responds to tension alone, stays pinned and rewinds through release', () => {
  const deck = new T.Group()
  for (const name of ['hook','a','b','a_End','b_End','a_Rope','b_Rope']) {
    const obj = new T.Group()
    obj.name = name
    if (name.endsWith('_End')) obj.add(new T.Group())
    deck.add(obj)
  }
  const w = wire(T,deck,{ node:'hook', port:'a', starboard:'b', half:16, pendant:2, axis:[1,0,0], ends:[[0,.13,-16],[0,.13,16]] })
  const attr = deck.children.find(o=>o.isMesh).geometry.attributes.position
  const step = q => { w.set(q); return attr.array.slice() }
  const q = { run:25, up:1, side:1.2, k:.6, tension:240000 }
  const tight = step(q)
  assert.notDeepEqual(step({...q,tension:12000}),tight)
  for(const t of [0,.03,.14,.4,1,2]) {
    const v = step({...q,loose:Math.exp(-t/2),k:9,t,tension:12000})
    assert.ok(v.every(Number.isFinite))
    for (let i=1;i<v.length;i+=3) assert.ok(v[i]>=0)
    assert.deepEqual(deck.getObjectByName('hook').position.toArray(),[25,1,-1.2])
  }
  step({})
  assert.deepEqual(step(q),tight)
})

test('film effects follow the launch on both timelines and clear on the next cut', () => {
  const u = uniforms(), cam = new T.PerspectiveCamera(), sun = new T.DirectionalLight()
  const set = (id,t,hot) => airOf(u, { shot:{id,mode:'launch',haze:[.1,.1,3,150],glow:[1,1,1]}, cam, sun,
    t,time:t, place:(_,v)=>new T.Vector3(...v), hot })
  set('fl_edge',11.5)
  assert.equal(u.mist.value,0)
  set('full_fl_edge',13,{from:[0,0],to:[1,1],depth:[10,16],amount:1,width:.1})
  assert.deepEqual(u.jetZ.value.toArray(),[10,16])
  assert.ok(u.mist.value>0 && u.tipA.value.z*u.tipB.value.z < 0)
  set('fl_wake',13)
  assert.ok(u.mist.value>0)
  set('fl_fire',13)
  assert.equal(u.mist.value,0)
  assert.equal(u.hot.value.x,0)
})

test('hook contact stays in ship space during heave and separates on release', () => {
  const model = new T.Group(), jet = new T.Group(), shoe = new T.Group()
  model.add(jet)
  jet.add(shoe)
  model.position.set(-168,1.8,2)
  model.rotation.set(.02,.1,-.03)
  jet.position.set(45,20.3,1.2)
  jet.rotation.z = .08
  shoe.position.set(-4.24,1.365,0)
  const w = { mid: new T.Vector3(20,20.13,0), U: new T.Vector3(1,0,0), port: new T.Vector3(0,0,-1) }
  const fallback = { run:19, side:-1.4, up:1.5 }
  const at = s => seatWire({...fallback},w,shoe,model,s)
  function point(p) { return w.mid.clone().addScaledVector(w.U,p.run).addScaledVector(w.port,p.side).setY(20+p.up) }
  const before = point(at(-.2))
  model.position.y += 1.1
  model.rotation.x = -.06
  assert.ok(before.distanceTo(point(at(0))) < 1e-10)
  jet.rotation.z += .021
  const contact = shoe.worldToLocal(model.localToWorld(point(at(-.2))))
  assert.ok(contact.distanceTo(new T.Vector3(-1.837,.293,0)) < 1e-10)
  assert.deepEqual(at(.16),fallback)
  assert.deepEqual(seatWire({...fallback},w,null,model,-1),fallback)
})

test('pendant drops under gravity and makes one small rebound without going through the deck', () => {
  const t = Math.sqrt(2*1.35/9.81)
  assert.equal(dropHeight(1.4,0),1.4)
  assert.ok(Math.abs(dropHeight(1.4,.1) - (1.4-.04905))<1e-10)
  assert.ok(Math.abs(dropHeight(1.4,t)-.05)<1e-10)
  const peak = dropHeight(1.4,1.17*t)
  assert.ok(peak>.05 && peak<.10)
  assert.equal(dropHeight(1.4,1.5*t),.05)
})
