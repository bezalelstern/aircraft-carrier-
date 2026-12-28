import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { cockpitCulling } from './cockpit-culling.mjs'

function fixture() {
  const camera = new T.PerspectiveCamera(60, 1, 0.085, 1000)
  const group = new T.Group()
  group.position.x = camera.position.x = 70
  const mesh = new T.InstancedMesh(new T.BoxGeometry(), new T.MeshBasicMaterial(), 4)
  const tags = new T.InstancedBufferAttribute(new Float32Array([0, 1, 2, 3]), 1)
  mesh.geometry.setAttribute('modex', tags)
  for (const [i, z] of [5, -4, 8, -12].entries()) mesh.setMatrixAt(i, new T.Matrix4().makeTranslation(0, 0, z))
  group.add(mesh)
  const cull = cockpitCulling([group])
  return { camera, mesh, tags, cull }
}

test('turning the head and leaving the seat keep the right paint and transforms', () => {
  const { camera, mesh, tags, cull } = fixture()
  const saved = mesh.instanceMatrix.array.slice()
  for (const turn of [0, Math.PI, 0]) {
    camera.rotation.y = turn
    const undo = cull.prepare(camera)
    assert.equal(mesh.count, 2)
    assert.deepEqual([...tags.array.slice(0, 2)], turn ? [0, 2] : [1, 3])
    assert.equal(mesh.instanceMatrix.array[14], turn ? 5 : -4)
    undo()
    assert.deepEqual(mesh.instanceMatrix.array, saved)
    assert.deepEqual([...tags.array], [0, 1, 2, 3])
    assert.equal(mesh.count, 4)
  }
})

test('keep shadow casters, including when only part of a batch is visible', () => {
  const { camera, mesh, cull } = fixture()
  mesh.castShadow = true
  const undo = cull.prepare(camera)
  assert.equal(mesh.count, 4)
  mesh.onBeforeRender(null, null, camera)
  assert.equal(mesh.count, 2)
  mesh.onAfterRender()
  assert.equal(mesh.count, 4)
  undo()
  camera.rotation.y = Math.PI / 2
  const restore = cull.prepare(camera)
  assert.equal(cull.stats.skipped, 4)
  assert.equal(mesh.visible, true)
  mesh.onBeforeRender(null, null, camera)
  assert.equal(mesh.count, 0)
  restore()
  assert.equal(mesh.count, 4)
})

test('a wing crossing the edge is retained even if its origin is out of frame', () => {
  const { camera, mesh, cull } = fixture()
  mesh.count = 1
  mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(3.1, 0, -5))
  cull.prepare(camera)()
  assert.equal(cull.stats.skipped, 0)
  mesh.setMatrixAt(0, new T.Matrix4().makeTranslation(9, 0, -5))
  const restore = cull.prepare(camera)
  assert.equal(mesh.visible, false)
  restore()
  assert.equal(mesh.visible, true)
})
