// One camera, one world-space volume. Padding is a fraction of the picture
// width/height on EACH edge. Keep the full clipping range, even on a long lens.
import * as T from 'three'

export function createCoverage() {
  const clip = new T.Matrix4(), frustum = new T.Frustum()
  const sphere = new T.Sphere(), world = new T.Box3(), local = new WeakMap()
  const inverse = new T.Matrix4(), instance = new T.Matrix4()
  const localFrustum = new T.Frustum(), prototypes = new WeakMap()
  const coverage = {
    update(camera, padding) {
      camera.updateMatrixWorld()
      clip.copy(camera.projectionMatrix)
      // Scale clip x and y, including the off-axis terms of offline samples.
      const k = 1 / (1 + 2 * padding)
      for (let i = 0; i < 16; i += 4) {
        clip.elements[i] *= k
        clip.elements[i + 1] *= k
      }
      frustum.setFromProjectionMatrix(clip.multiply(camera.matrixWorldInverse))
      return coverage
    },
    // Group matrices include the moving hull, its origin offset and deck height.
    // Test a conservative envelope so a hand or raised wand can enter first.
    includes(group, point, radius, lift) {
      sphere.center.copy(point)
      sphere.center.y += lift
      sphere.radius = radius
      return frustum.intersectsSphere(sphere.applyMatrix4(group.matrixWorld))
    },
    // The mesh base is the same transform used by the instancing fill pass.
    // Test in prototype space to keep the bounds tight even on a diagonal row.
    aircraft(group, matrix, detailed, light) {
      let box = prototypes.get(detailed)
      if (!box) {
        box = new T.Box3()
        for (const mesh of [...detailed, ...light]) {
          const g = mesh.geometry
          if (!g.boundingBox) g.computeBoundingBox()
          box.union(world.copy(g.boundingBox).applyMatrix4(mesh.userData.base))
        }
        prototypes.set(detailed, box)
      }
      instance.multiplyMatrices(clip, group.matrixWorld).multiply(matrix)
      return localFrustum.setFromProjectionMatrix(instance).intersectsBox(box)
    },
    // These are rigid batches. Cache a conservative local bound once per batch.
    fittings(group) {
      group.updateWorldMatrix(true, false)
      let box = local.get(group)
      if (!box) {
        box = new T.Box3().setFromObject(group).applyMatrix4(inverse.copy(group.matrixWorld).invert())
        local.set(group, box)
      }
      return frustum.intersectsBox(world.copy(box).applyMatrix4(group.matrixWorld))
    },
  }
  return coverage
}
