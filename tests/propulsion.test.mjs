import test from 'node:test'
import assert from 'node:assert/strict'
import { collectPropulsion, createPropulsion, propulsionState, selectPropulsion, PROPULSION_LIMITS, STARTERS } from '../apps/experience/sound/propulsion.js'

const cam = { x: 0, y: 21, z: 0 }
const row = (spot, x, active = true, y = 20) => ({ spot, active, at: { x, y, z: 0 }, heading: 0 })
const guest = (id, type, state, x = 10, hot = true) => ({ id, type, hot, craft: { root: { visible: true } }, p: { x, y: 0, z: 0, heading: 0, state } })
const local = (id, type, spool = 1, x = 0) => ({ id, type, x, y: 20, z: 0, heading: 0, spool })
const live = { at: id => ({ state: id === 'taxi' ? 'taxi' : id === 'start' ? 'starting' : 'ready' }) }

test('living deck: second jet, Hawkeye and rescue helicopter have individual sources', () => {
  const rows = collectPropulsion({
    rows: [row('taxi', 8), row('start', 18), row('hero', 5), row('cold', 2, false), row('hangar', 8, true, 9)],
    flightId: 'hero', live, guests: [guest('600', 'E2D', 'taxi'), guest('613', 'MH60S', 'hover'), guest('614', 'MH60R', 'parked', 2, false)],
  })
  assert.deepEqual(rows.map(r => [r.id, r.kind]), [['taxi','jet'],['start','jet'],['600','propeller'],['613','rotor']])
  assert.ok(rows[1].spool < rows[0].spool)
  assert.ok(rows[3].load > rows[2].load)
})

test('flight ownership excludes guest and jet, parked manual aircraft play together', () => {
  let rows = collectPropulsion({ rows: [row('hero', 5)], live, flightId: '600', guests: [guest('600','E2D','power')] })
  assert.deepEqual(rows.map(r => r.id), ['hero'])
  rows = collectPropulsion({
    rows: [row('static', 8), row('hidden', 2)], hidden: id => id === 'hidden',
    parked: [local('p1','E2D',0.7), local('h1','MH60R',0.9), local('h2','MH60S',0)],
  })
  assert.deepEqual(rows.map(r=>r.id), ['static','p1','h1'])
  assert.equal(rows[1].spool, 0.7)
})

test('active state estimates do not make powered-off, towing or folded parking sounds', () => {
  for (const kind of ['jet','propeller','rotor']) for (const state of ['parked','tow','hangar','lift','pushed']) assert.equal(propulsionState(kind,state), null)
  assert.ok(propulsionState('jet','power').load > propulsionState('jet','taxi').load)
  assert.ok(propulsionState('jet','stopping').spool < propulsionState('jet','ready').spool)
})

test('distance-based budget respects nearest sources, stable ids and hearing range', () => {
  const rows = collectPropulsion({ rows: Array.from({length:12},(_,i)=>row(String(i),5+10*i)).concat(row('far',800)).reverse() })
  assert.deepEqual(selectPropulsion(rows,cam,'jet').map(q=>q.j.id), ['0','1','2','3','4','5','6','7'])
  assert.equal(selectPropulsion(rows,cam,'jet',20).length, 12)
})

test('voice assignment remains stable when nearest order changes; pause and removal hush', () => {
  const made = []
  const mixer = createPropulsion((layers, opts) => {
    const v = { layers, opts, set(loud,w,values) { this.want=loud;this.w=w;this.values=values } }
    made.push(v)
    return v
  })
  const rows = collectPropulsion({ rows: [row('one', 10), row('two', 20)], parked: [local('hawkeye','E2D',1), local('helo','MH60S',1)] })
  const s = { jets: rows, cam, paused: false, cut: false }
  const spot = (s,p,cut) => ({ dist: Math.hypot(p.x-s.cam.x,p.y-s.cam.y,p.z-s.cam.z),pan:0,muffle:1,cut })
  const tick = () => mixer.frame(s, spot, () => 1, {dist:0}, 0)
  tick()
  assert.equal(made.length, Object.values(PROPULSION_LIMITS).reduce((a,b)=>a+b,0) + STARTERS)
  assert.equal(mixer.state().length,4)
  assert.ok(mixer.pool.propeller[0].values.left[1] > 1)
  const first = mixer.pool.jet.find(v=>v.id==='one')
  assert.ok(first.want>0 && first.w.cut)
  s.cam={...cam,x:30}; tick()
  assert.equal(mixer.pool.jet.find(v=>v.id==='one'), first)
  assert.ok(!first.w.cut)
  s.jets=rows.filter(r=>r.id!=='one'); tick()
  assert.equal(first.want,0)
  s.paused=true;tick()
  assert.equal(mixer.state().length,0)
  assert.ok(made.every(v=>v.want===0))
})
