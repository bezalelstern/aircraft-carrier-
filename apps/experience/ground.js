// Where the flight deck can carry a wheel. The deck mesh has 54,000 triangles,
// too many to ray-test every frame, so it is drawn once into a grid of half metre
// cells. A lookup is then one array read.
import * as THREE from 'three'

const CELL = 0.5,
  X0 = -20,
  Z0 = -60,
  NX = 760,
  NZ = 240

export function createGround(model) {
  const cells = new Uint8Array(NX * NZ),
    deck = model.getObjectByName('FlightDeck'),
    p = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
  model.updateMatrixWorld(true)
  const inverse = model.matrixWorld.clone().invert(),
    local = new THREE.Matrix4()
  deck.traverse((o) => {
    if (!o.isMesh) return
    local.multiplyMatrices(inverse, o.matrixWorld)
    const position = o.geometry.attributes.position,
      index = o.geometry.index
    for (let i = 0; i < (index || position).count; i += 3) {
      p.forEach((v, k) =>
        v
          .fromBufferAttribute(position, index ? index.getX(i + k) : i + k)
          .applyMatrix4(local),
      )
      const [a, b, c] = p
      if (p.some((v) => v.y < 19 || v.y > 21)) continue
      const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)
      if (Math.abs(area) < 1e-6) continue
      const lo = (k, o) =>
          Math.max(0, Math.floor((Math.min(a[k], b[k], c[k]) - o) / CELL)),
        hi = (k, o, n) =>
          Math.min(n - 1, Math.ceil((Math.max(a[k], b[k], c[k]) - o) / CELL))
      for (let j = lo('z', Z0); j <= hi('z', Z0, NZ); j++)
        for (let n = lo('x', X0); n <= hi('x', X0, NX); n++) {
          const x = X0 + (n + 0.5) * CELL,
            z = Z0 + (j + 0.5) * CELL,
            u = ((b.x - x) * (c.z - z) - (c.x - x) * (b.z - z)) / area,
            v = ((c.x - x) * (a.z - z) - (a.x - x) * (c.z - z)) / area
          if (u >= -1e-4 && v >= -1e-4 && u + v <= 1.0001) cells[j * NX + n] = 1
        }
    }
  })
  return (x, z) =>
    cells[Math.floor((z - Z0) / CELL) * NX + Math.floor((x - X0) / CELL)] === 1
}
