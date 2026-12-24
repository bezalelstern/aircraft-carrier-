import * as T from 'three'

// The E04 non-skid mesh sits at 20.002 m. Resolve the final few centimetres
// against the G07 rig after suspension animation, in deck space only.
export const deckY = 20.002
export function wheelContact(model, jet, effects, supported, texture) {
  const wheels = jet.wheels.map((node) => {
    const nose = node.name.includes('NLG')
    const mesh = new T.Mesh(
      new T.PlaneGeometry(nose ? 1.1 : 1.55, nose ? 0.56 : 0.94),
      new T.MeshBasicMaterial({
        map: texture,
        transparent: true,
        color: 0x05070a,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1,
      }),
    )
    mesh.isShade = true // Exclude the contact plane from mesh inspection.
    mesh.rotation.x = -Math.PI / 2
    effects.add(mesh)
    return {
      node,
      mesh,
      nose,
      radius: nose ? 0.28 : 0.396,
      center: new T.Vector3(),
    }
  })
  const root = jet.root
  function measure(w) {
    const v = w.center.set(0, 0, 0)
    for (let obj = w.node; obj !== model; obj = obj.parent)
      v.multiply(obj.scale).applyQuaternion(obj.quaternion).add(obj.position)
    w.gap = v.y - w.radius - deckY
    w.onDeck = supported(v.x, v.z)
    return w.gap
  }
  function update(heading, main, nose, free) {
    for (const w of wheels) {
      measure(w)
      const compression = w.nose ? nose : main
      w.loaded = free === 0 && w.onDeck && compression > 0
      // Blend in before first contact, including the frame between solver samples.
      const proximity = 1 - T.MathUtils.smoothstep(w.gap, 0, 0.045)
      w.lift =
        w.onDeck && w.gap > -0.12 && free === 0
          ? T.MathUtils.clamp(-w.gap, -0.025, 0.075) *
            (w.loaded ? 1 : proximity)
          : 0
    }
    const a = wheels[0],
      b = wheels[2]
    const pitch = T.MathUtils.clamp((b.lift - a.lift) / 5.815, -0.012, 0.012)
    root.rotation.z += pitch
    root.position.y += a.lift
    for (const w of wheels) {
      measure(w)
      const { mesh, center: v } = w
      mesh.visible = free === 0 && w.onDeck && w.gap < 1.2 && w.gap > -0.12
      if (!mesh.visible) continue
      mesh.position.set(v.x, deckY + 0.006, v.z)
      mesh.rotation.order = 'YXZ'
      mesh.rotation.y = heading
      mesh.material.opacity = 0.85 * (1 - T.MathUtils.smoothstep(w.gap, 0, 1.2))
      mesh.scale.setScalar(1 + Math.max(0, w.gap) * 0.9)
    }
  }
  return { wheels, update }
}
