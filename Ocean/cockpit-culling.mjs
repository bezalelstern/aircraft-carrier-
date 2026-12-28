// The deck batches opt out of Three's object-level frustum test. Keep the
// simulation arrays intact and submit the visible prefix to the pilot only.
import { Frustum, Matrix4, Sphere, Vector3 } from 'three'

function batch(mesh) {
  const attributes = [mesh.instanceMatrix]
  if (mesh.instanceColor) attributes.push(mesh.instanceColor)
  for (const a of Object.values(mesh.geometry.attributes)) if (a.isInstancedBufferAttribute) attributes.push(a)
  // No safe permutation for grouped attributes or morph rows.
  if (mesh.morphTexture || attributes.some((a) => a.meshPerAttribute !== 1 || a.isInterleavedBufferAttribute))
    return null

  // The rest mesh cannot bound posed arms or wands. Include their full reach.
  const person = mesh.isPerson || mesh.name === 'Crew_Wands'
  if (!person && !mesh.geometry.boundingSphere) mesh.geometry.computeBoundingSphere()
  const bound = person ? new Sphere(new Vector3(0, 1, 0), 2.6) : mesh.geometry.boundingSphere
  const swaps = new Uint32Array(mesh.instanceMatrix.count)
  let count, kept, changed, camera, before, after
  function exchange(i, j) {
    for (const { array, itemSize } of attributes) {
      let a = i * itemSize,
        b = j * itemSize
      for (let k = 0; k < itemSize; k++, a++, b++) {
        const value = array[a]
        array[a] = array[b]
        array[b] = value
      }
    }
  }
  // Shadow draws need all instances, including casters behind the eye.
  function begin(renderer, scene, cam, ...args) {
    if (cam === camera) mesh.count = kept
    before.call(mesh, renderer, scene, cam, ...args)
  }
  function end(...args) {
    mesh.count = count
    after.apply(mesh, args)
  }
  function restore() {
    mesh.visible = true
    mesh.count = count
    mesh.onBeforeRender = before
    mesh.onAfterRender = after
    for (let i = kept - 1; i >= 0; i--) if (swaps[i] !== i) exchange(i, swaps[i])
    if (changed) for (const a of attributes) a.needsUpdate = true
  }
  return function select(cam, frustum, matrix, sphere, pending) {
    count = mesh.count
    kept = 0
    changed = false
    for (let i = 0; i < count; i++) {
      mesh.getMatrixAt(i, matrix)
      sphere.copy(bound).applyMatrix4(matrix)
      if (!frustum.intersectsSphere(sphere)) continue
      swaps[kept] = i
      if (kept !== i) {
        changed = true
        exchange(kept, i)
      }
      kept++
    }
    if (kept === count) return 0
    camera = cam
    before = mesh.onBeforeRender
    after = mesh.onAfterRender
    pending.push(restore)
    if (changed) for (const a of attributes) a.needsUpdate = true
    if (!kept && !mesh.castShadow) mesh.visible = false
    else if (!mesh.castShadow) mesh.count = kept
    else {
      mesh.onBeforeRender = begin
      mesh.onAfterRender = end
    }
    return count - kept
  }
}

export function cockpitCulling(groups) {
  const batches = new WeakMap(),
    pending = []
  const clip = new Matrix4(),
    local = new Matrix4(),
    matrix = new Matrix4()
  const frustum = new Frustum(),
    sphere = new Sphere()
  const stats = { tested: 0, skipped: 0 }
  function restore() {
    while (pending.length) pending.pop()()
  }
  function prepare(camera) {
    stats.tested = stats.skipped = 0
    camera.updateWorldMatrix(true, false)
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
    function visit(mesh) {
      if (!mesh.isInstancedMesh || !mesh.count || (mesh.isShade && !mesh.isPerson && mesh.name !== 'Crew_Wands')) return
      if (!batches.has(mesh)) batches.set(mesh, batch(mesh))
      const select = batches.get(mesh)
      if (!select) return
      frustum.setFromProjectionMatrix(
        local.multiplyMatrices(clip, mesh.matrixWorld),
        camera.coordinateSystem,
        camera.reversedDepth,
      )
      stats.tested += mesh.count
      stats.skipped += select(camera, frustum, matrix, sphere, pending)
    }
    try {
      for (const group of groups) {
        if (!group.visible) continue
        group.updateWorldMatrix(true, true)
        group.traverseVisible(visit)
      }
    } catch (error) {
      restore()
      throw error
    }
    return restore
  }
  return { stats, prepare }
}
