import * as T from 'three'
import { DECK } from '../../Ocean/carrier.js'
import { DECK_Y, WHEELS, SINK, footprint, shade, shadeMaterial, stands } from '../../Ocean/tires.js'

// Keep the tires on the non-skid. A tire has its full radius when it touches and is
// pressed to its standing height as the strut takes the load. The rubber itself is
// shaped by the material, see Ocean/tires.js.
export const deckY = DECK_Y

// The dark contact below each wheel. nodes: one node per wheel, or null for a wheel that
// shares its node with the one before, in the order of WHEELS.
export function wheelShades(model, type, nodes) {
  const group = new T.Group()
  group.visible = false
  model.add(group)
  const wheels = WHEELS[type].map((size, i) => {
    const mesh = new T.Mesh(shade().plane, shadeMaterial()),
      [l, b] = footprint(size)
    mesh.isShade = true // Exclude the contact plane from mesh inspection.
    mesh.scale.set(l, 1, b)
    group.add(mesh)
    const node = nodes[i] || nodes[i - 1],
      twin = nodes[i] === null || nodes[i + 1] === null
    return { node, mesh, offset: twin ? size[2] : 0, full: size[3], stands: stands(type, i), radius: size[3], nose: size[0] > 2, l, b, center: new T.Vector3(), gap: 1, loaded: false }
  })
  group.traverse((o) => o.layers.set(DECK))
  function measure(w, level = deckY) {
    const v = w.center.set(0, 0, w.offset)
    for (let obj = w.node; obj !== model; obj = obj.parent)
      v.multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position)
    return (w.gap = v.y - w.radius - level)
  }
  function draw(w, heading, level = deckY) {
    const { mesh, center: v } = w
    mesh.visible = w.gap < 1.2 && w.gap > -0.15
    if (!mesh.visible) return
    mesh.position.set(v.x, level + 0.007, v.z)
    mesh.rotation.y = heading
    // Close to the deck it is small and dark, higher up wide and faint.
    const up = Math.max(0, w.gap)
    // Strength and area follow actual compression. Keep the contact
    // core narrow and let its penumbra spread as the wheel lifts.
    const load = T.MathUtils.clamp((w.full - w.radius) / Math.max(.001, w.full - w.stands), 0, 1)
    mesh.material.opacity = (.72 + .20 * load) * (1 - T.MathUtils.smoothstep(up, 0, 1.2)) / (1 + 2.5 * up)
    mesh.scale.set(w.l * (.83 + .27*load + up), 1, w.b * (.92 + .13*load + up))
  }
  // An aircraft that stands, on the flight deck or on a lift.
  function stand(heading, level = deckY) {
    group.visible = true
    for (const w of wheels) {
      w.radius = w.stands
      measure(w, level)
      draw(w, heading, level)
    }
  }
  return { group, wheels, measure, draw, stand, hide: () => (group.visible = false), remove: () => model.remove(group) }
}

// The E-2D and MH-60 in flight and landing. free: 0 aboard, 1 clear of the ship.
export function guestContact({ shades, press }, supported) {
  return function update(heading, free) {
    shades.group.visible = free < 1
    press.aboard.value = free === 0 ? 1 : 0
    press.level.value = deckY
    for (const w of shades.wheels) {
      w.radius = w.full
      shades.measure(w)
      w.onDeck = supported(w.center.x, w.center.z)
      w.loaded = free === 0 && w.onDeck && w.gap < 0.004
      if (free === 0 && w.onDeck) shades.draw(w, heading)
      else w.mesh.visible = false
    }
    return shades.wheels
  }
}

export function wheelContact(model, jet, supported) {
  const shades = wheelShades(model, 'F18F', jet.wheels),
    { wheels, measure } = shades,
    root = jet.root
  // heading, strut compression, and how far the aircraft is on its own: 0 on deck, 1 away.
  function update(heading, main, nose, free) {
    shades.group.visible = true
    jet.press.level.value = deckY
    jet.press.aboard.value = free === 0 ? 1 : 0
    for (const w of wheels) {
      const compression = w.nose ? nose : main
      w.radius = T.MathUtils.lerp(w.full, w.stands, T.MathUtils.smoothstep(compression, 0, 0.6))
      measure(w)
      w.onDeck = supported(w.center.x, w.center.z)
      w.loaded = free === 0 && w.onDeck && compression > 0
      // Blend in before first contact, including the frame between solver samples.
      const proximity = 1 - T.MathUtils.smoothstep(w.gap, 0, 0.045)
      w.lift =
        w.onDeck && w.gap > -0.12 && free === 0
          ? T.MathUtils.clamp(-w.gap, -0.025, 0.075) *
            (w.loaded ? 1 : proximity)
          : 0
    }
    // In a gusty landing one main wheel touches first. The lower one decides, and the
    // aircraft comes level as the struts take its weight.
    const [port, starboard, front] = wheels,
      low = Math.max(port.lift, starboard.lift),
      level = T.MathUtils.smoothstep(main, 0, 0.25),
      half = (starboard.lift - port.lift) / 2
    root.rotation.x -= T.MathUtils.clamp((level * half) / 1.55, -0.02, 0.02)
    const lift = low - level * Math.abs(half)
    root.rotation.z += T.MathUtils.clamp((front.lift - lift) / 5.815, -0.012, 0.012)
    root.position.y += lift
    for (const w of wheels) {
      measure(w)
      if (free === 0 && w.onDeck) shades.draw(w, heading)
      else w.mesh.visible = false
    }
  }
  // Under manual control: on the flight deck or on a lift.
  function stand(heading, height) {
    jet.press.level.value = deckY + height
    jet.press.aboard.value = 1
    shades.stand(heading, deckY + height)
  }
  return { wheels, update, stand, hide: shades.hide }
}
