// Renderer-independent player state, in ship/model metres. +X is the bow, +Z starboard.
// A small horizontal circle slides against the existing deck obstacle rectangles and crew circles.
// Keep feet and look direction independent of any camera, for a future third-person view.
export const WALK = Object.freeze({
  deckY: 20, radius: 0.32, personRadius: 0.35, personClearance: 3, aircraftClearance: 6, eye: 1.7, crouchEye: 1.15,
  speed: 1.55, run: 3.6, crouch: 0.85, gravity: 9.81, jump: 3.0,
})

const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x))
const approach = (v, target, time, rate) => v + (target - v) * (1 - Math.exp(-rate * time))

// Signed overlap with an oriented rectangle, expanded by the player's circle.
// The inside case matters when moving machinery overlaps a stationary player.
export function penetration(x, z, rectangle, radius = WALK.radius) {
  const dx = x - rectangle.x, dz = z - rectangle.z
  const u = Math.abs(dx * rectangle.c + dz * rectangle.s) - rectangle.a
  const v = Math.abs(dz * rectangle.c - dx * rectangle.s) - rectangle.b
  return radius - (Math.hypot(Math.max(0, u), Math.max(0, v)) + Math.min(0, Math.max(u, v)))
}

// Signed distance for either existing ship footprint rectangles or crew circles.
export function obstacleDepth(x, z, { box, circle }, radius = WALK.radius) {
  return circle ? radius + circle.radius - Math.hypot(x - circle.x, z - circle.z) : penetration(x, z, box, radius)
}

export function createWalker({ supported, obstacles, anchor = [150, 0] }) {
  const state = {
    x: 0, y: WALK.deckY, z: 0, yaw: 0, pitch: 0,
    vx: 0, vy: 0, vz: 0, grounded: true, falling: false,
    eye: WALK.eye, stride: 0, bob: 0, respawns: 0, block: '',
  }
  // Clearance is measured from the player's edge to the obstacle's edge, not
  // to the aircraft centre (which could put the spawn under a wing).
  const clear = (x, z, boxes) => boxes.every((o) => {
    const margin = o.kind === 'person' ? WALK.personClearance : o.kind === 'aircraft' ? WALK.aircraftClearance : 0.65
    return obstacleDepth(x, z, o, WALK.radius + margin) <= 0
  })
  const floor = (x, z) => supported(x, z)
  function findSpawn(boxes, origin) {
    // Require a modest clear area, not merely a free point in a half-metre cell.
    // Search the deck near a central reference, then the entire deck if needed.
    const suitable = (x, z) =>
      [[0, 0], [0.65, 0], [-0.65, 0], [0, 0.65], [0, -0.65]]
        .every(([dx, dz]) => floor(x + dx, z + dz)) && clear(x, z, boxes)
    for (let r = 0; r <= 45; r += 3) {
      const n = r ? Math.ceil(2 * Math.PI * r / 3) : 1
      for (let i = 0; i < n; i++) {
        const a = i * 2 * Math.PI / n
        const x = origin[0] + r * Math.cos(a), z = origin[1] + r * Math.sin(a)
        if (suitable(x, z)) return [x, z]
      }
    }
    for (let x = 5; x < 330; x += 4)
      for (let z = -35; z < 40; z += 4)
        if (suitable(x, z)) return [x, z]
    return null
  }
  let jumpHeld = false, ready = false
  function respawn(origin = anchor, count = true) {
    const boxes = obstacles(), spot = findSpawn(boxes, origin)
    if (!spot) return false
    // Face the nearest aircraft footprint, or the island if the deck is empty.
    // Keep the initial horizon level and face the bow if neither is present.
    const targets = boxes.filter((o) => o.kind === 'aircraft')
    if (!targets.length) targets.push(...boxes.filter((o) => o.label === 'the island'))
    const distance = (o) => Math.hypot(o.box.x - spot[0], o.box.z - spot[1])
    const target = targets.reduce((best, o) => !best || distance(o) < distance(best) ? o : best, null)
    Object.assign(state, {
      x: spot[0], y: WALK.deckY, z: spot[1],
      yaw: target ? Math.atan2(target.box.z - spot[1], target.box.x - spot[0]) : 0, pitch: 0,
      vx: 0, vy: 0, vz: 0,
      grounded: true, falling: false, stride: 0, bob: 0, eye: WALK.eye,
      block: '', respawns: state.respawns + Number(count),
    })
    jumpHeld = false
    ready = true
    return true
  }
  function look(dx, dy) {
    state.yaw = ((state.yaw + dx + Math.PI) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI) - Math.PI
    state.pitch = clamp(state.pitch + dy, -Math.PI * 0.47, Math.PI * 0.47)
  }
  // Crew can move onto the stationary player. Never block movement within an
  // already overlapping crew circle: this also allows escape from several
  // intersecting circles. Once outside, re-entry is blocked. Machinery keeps
  // its existing non-increasing-penetration rule.
  function blocked(x, z, boxes) {
    for (const o of boxes) {
      const after = obstacleDepth(x, z, o)
      if (after <= 1e-5) continue
      const before = obstacleDepth(state.x, state.z, o)
      if (o.circle ? before <= 1e-5 : after > Math.max(0, before) + 1e-5)
        return o.label
    }
    return ''
  }
  function step(dt, input = {}) {
    if (!ready || !(dt > 0)) return
    const boxes = obstacles()
    const forward = clamp(input.forward || 0, -1, 1), side = clamp(input.side || 0, -1, 1)
    const length = Math.max(1, Math.hypot(forward, side))
    const speed = input.crouch ? WALK.crouch : input.run ? WALK.run : WALK.speed
    const dx = (Math.cos(state.yaw) * forward - Math.sin(state.yaw) * side) * speed / length
    const dz = (Math.sin(state.yaw) * forward + Math.cos(state.yaw) * side) * speed / length
    const jump = !!input.jump && !jumpHeld
    jumpHeld = !!input.jump
    state.block = ''
    if (jump && state.grounded && !input.crouch) {
      state.vy = WALK.jump
      state.grounded = false
    }
    // Fixed maximum steps avoid tunnelling through narrow geometry on slow frames.
    const elapsed = Math.min(dt, 0.24), steps = Math.ceil(elapsed * 90), h = elapsed / steps
    for (let i = 0; i < steps; i++) {
      const ox = state.x, oz = state.z
      state.vx = approach(state.vx, state.falling ? 0 : dx, h, 12)
      state.vz = approach(state.vz, state.falling ? 0 : dz, h, 12)
      const x = state.x + state.vx * h
      const hitX = blocked(x, state.z, boxes)
      if (hitX) { state.vx = 0; state.block = hitX } else state.x = x
      const z = state.z + state.vz * h
      const hitZ = blocked(state.x, z, boxes)
      if (hitZ) { state.vz = 0; state.block = hitZ } else state.z = z
      // A lowered lift or the edge has no floor at flight-deck level.
      if (!floor(state.x, state.z)) state.grounded = false
      if (!state.grounded) {
        state.vy -= WALK.gravity * h
        state.y += state.vy * h
        if (!state.falling && state.vy <= 0 && state.y <= WALK.deckY && floor(state.x, state.z)) {
          state.y = WALK.deckY; state.vy = 0; state.grounded = true
        } else if (state.y < WALK.deckY - 0.05) state.falling = true
      }
      if (state.y < WALK.deckY - 5) {
        respawn(anchor)
        return
      }
      const travelled = Math.hypot(state.x - ox, state.z - oz)
      const moving = state.grounded && travelled > 1e-5
      if (moving) state.stride += travelled * (input.run ? 6.2 : 8)
      const amplitude = input.reducedMotion ? 0 : input.run ? 0.035 : 0.022
      state.bob = approach(state.bob, moving ? Math.sin(state.stride) * amplitude : 0, h, 15)
      state.eye = approach(state.eye, input.crouch ? WALK.crouchEye : WALK.eye, h, 14)
    }
  }
  return { state, respawn, look, step }
}
