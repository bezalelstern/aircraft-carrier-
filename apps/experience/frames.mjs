// The model carries the original GLB offset. Its parent carries the ship motion.
// Keep one jet rig and blend its pose without reparenting its camera or lights.
export function airborne(t, { td, off }) {
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)
  const arriving = td == null ? 0 : 1 - ease((t - td + 4) / 3.9)
  const departing = off == null ? 0 : ease((t - off) / 3)
  return Math.max(arriving, departing)
}

export function worldBlend(model, root, weight) {
  if (!weight) return
  const world = root.position.clone().add(model.position)
  root.position.lerp(model.worldToLocal(world), weight)
  const inverse = model.getWorldQuaternion(root.quaternion.clone()).invert()
  const correction = inverse.clone().identity().slerp(inverse, weight)
  root.quaternion.premultiply(correction)
}
