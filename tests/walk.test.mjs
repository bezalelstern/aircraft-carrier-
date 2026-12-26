import { test } from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { box, outline } from '../apps/experience/shapes.js'
import { createWalker, penetration, obstacleDepth, WALK } from '../apps/experience/walk-motion.js'

const walk = (options = {}) => createWalker({
  supported: () => true, obstacles: () => [], anchor: [150, 0], ...options,
})
const drive = (w, seconds, input, dt = 1 / 60) => {
  for (let i = 0; i < Math.round(seconds / dt); i++) w.step(dt, input)
}

test('walk, sprint and crouch are measured in metres/second, not frame count', () => {
  for (const [input, speed] of [[{}, WALK.speed], [{ run: true }, WALK.run], [{ crouch: true }, WALK.crouch]]) {
    const slow = walk(), fast = walk()
    assert(slow.respawn()); assert(fast.respawn())
    drive(slow, 2, { forward: 1, ...input }, 1 / 30)
    drive(fast, 2, { forward: 1, ...input }, 1 / 120)
    const a = slow.state.x - 150, b = fast.state.x - 150
    assert(Math.abs(a - b) < 0.03)
    assert(a > speed * 1.85 && a < speed * 2.05)
    assert(Math.abs(slow.state.eye - (input.crouch ? WALK.crouchEye : WALK.eye)) < 0.01)
  }
})
test('diagonal controls are normalized and yaw rotates movement in ship coordinates', () => {
  const a = walk(), b = walk()
  a.respawn(); b.respawn(); b.look(Math.PI / 2, 100)
  drive(a, 1, { forward: 1, side: 1 })
  drive(b, 1, { forward: 1 })
  assert(Math.abs(Math.hypot(a.state.x - 150, a.state.z) - b.state.z) < 0.01)
  assert(Math.abs(b.state.x - 150) < 1e-6)
  assert(b.state.pitch < Math.PI / 2)
})
test('circle respects rotated rectangles and can slide along a wall', () => {
  const wall = box(154, 0, 0, -0.15, 0.15, 100)
  const w = walk({ obstacles: () => [{ label: 'wall', box: wall }] })
  w.respawn()
  drive(w, 3, { forward: 1, side: 0.3, run: true }, 1 / 15)
  assert(w.state.x < 154 - WALK.radius)
  assert(w.state.z > 2)
  assert.equal(w.state.block, 'wall')
  const diagonal = box(160, 0, Math.PI / 4, -4, 4, 0.2)
  assert(penetration(160, 0, diagonal) > 0.2)
  assert(penetration(160, 4, diagonal) < 0)
})
test('a moving obstacle can be escaped after overlapping the standing player', () => {
  let boxes = []
  const w = walk({ obstacles: () => boxes })
  w.respawn()
  boxes = [{ label: 'tractor', box: box(149.8, 0, 0, -1, 1, 1) }]
  drive(w, 2, { forward: 1 })
  assert(w.state.x > 151.5)
})
test('crew circles block new contact and allow escape when a moving crowd overlaps the player', () => {
  let boxes = []
  const w = walk({ obstacles: () => boxes })
  w.respawn()
  const person = (x, z) => ({ label: 'crew member', kind: 'person', circle: { x, z, radius: WALK.personRadius } })
  boxes = [person(152, 0)]
  drive(w, 3, { forward: 1 })
  assert.equal(w.state.block, 'crew member')
  assert(obstacleDepth(w.state.x, w.state.z, boxes[0]) <= 1e-5)
  assert(w.state.x <= 152 - WALK.personRadius - WALK.radius + 1e-5)
  // Two people overlap from opposite sides: escaping one initially deepens
  // the other. The player must not get wedged between them.
  boxes = [person(w.state.x - 0.2, w.state.z), person(w.state.x + 0.2, w.state.z)]
  drive(w, 1.5, { forward: -1 })
  assert(boxes.every((o) => obstacleDepth(w.state.x, w.state.z, o) <= 0))
  const x = w.state.x
  drive(w, 2, { forward: 1 })
  assert(w.state.x > x && w.state.x < boxes[0].circle.x)
  assert.equal(w.state.block, 'crew member')
})
test('spawn and reset keep crew and aircraft clearance and face an aircraft', () => {
  const aircraft = { label: 'aircraft', kind: 'aircraft', box: box(155, 6, 0, -3, 3, 2) }
  const person = (x, z) => ({ label: 'crew member', kind: 'person', circle: { x, z, radius: WALK.personRadius } })
  let boxes = [aircraft, person(150, 0)]
  const w = walk({ obstacles: () => boxes })
  const check = () => {
    for (const o of boxes) {
      const margin = o.kind === 'aircraft' ? WALK.aircraftClearance : WALK.personClearance
      assert(obstacleDepth(w.state.x, w.state.z, o, WALK.radius + margin) <= 0)
    }
    const { x, z, yaw, pitch } = w.state
    assert(Math.abs(yaw - Math.atan2(aircraft.box.z - z, aircraft.box.x - x)) < 1e-9)
    assert.equal(pitch, 0)
  }
  assert(w.respawn()); check()
  const { x, z } = w.state
  boxes.push(person(x, z))
  w.look(1, .5)
  assert(w.respawn()); check()
  assert(Math.hypot(w.state.x - x, w.state.z - z) >= WALK.personClearance)
})
test('jump is one impulse per press, returns to the deck and does not auto-repeat', () => {
  const w = walk()
  w.respawn()
  w.step(0.1, { jump: true })
  assert(w.state.y > WALK.deckY)
  drive(w, 1.5, { jump: true })
  assert.equal(w.state.y, WALK.deckY)
  assert(w.state.grounded)
  w.step(0.05, {})
  w.step(0.05, { jump: true })
  assert(w.state.y > WALK.deckY)
})
test('falling off the edge respawns at a clear deck position', () => {
  const w = walk({ supported: (x, z) => x > 140 && x < 153 && Math.abs(z) < 7 })
  assert(w.respawn())
  drive(w, 2.5, { forward: 1, run: true })
  assert(w.state.respawns >= 2)
  assert(w.state.y === WALK.deckY)
  assert(w.state.x < 153)
})
test('reset finds an alternate clear spot instead of spawning in an aircraft', () => {
  const aircraft = outline('F18F_spread', 'high', 150, 0, 0).map((box) => ({ label: 'aircraft', kind: 'aircraft', box }))
  const w = walk({ obstacles: () => aircraft })
  assert(w.respawn())
  assert(aircraft.every(({ box }) => penetration(w.state.x, w.state.z, box, WALK.radius + WALK.aircraftClearance) <= 0))
  const none = walk({ supported: () => false })
  assert.equal(none.respawn(), false)
})
test('the published F04 deck map has a valid central spawn and outlines', () => {
  const { ground, fixed } = JSON.parse(fs.readFileSync(new URL('../apps/deck/Map.json', import.meta.url)))
  const cells = new Uint8Array(ground.nx * ground.nz)
  let offset = 0
  ground.runs.forEach((count, i) => { if (i % 2) cells.fill(1, offset, offset + count); offset += count })
  assert.equal(offset, cells.length)
  const supported = (x, z) => {
    const n = Math.floor((x - ground.x0) / ground.cell), j = Math.floor((z - ground.z0) / ground.cell)
    return n >= 0 && n < ground.nx && j >= 0 && j < ground.nz && cells[j * ground.nx + n] === 1
  }
  const w = walk({ supported, obstacles: () => [{ label: 'island', box: fixed.island }] })
  assert(w.respawn())
  assert(supported(w.state.x, w.state.z))
  assert(penetration(w.state.x, w.state.z, fixed.island, 0.97) <= 0)
})
test('reduced-motion disables head bob and large frame durations are capped', () => {
  const w = walk()
  w.respawn()
  drive(w, 1, { forward: 1, reducedMotion: true })
  assert.equal(w.state.bob, 0)
  const x = w.state.x
  w.step(10, { forward: 1, run: true })
  assert(w.state.x - x < WALK.run * 0.25)
})
