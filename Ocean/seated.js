// C01 in vehicle seats. Model space faces +Z with the left hand at +X.
// Pose the skeleton there first, then turn into ship space (+X forward).
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { crewGeometry, crewPaint, GEAR, JERSEY, LABELS } from '../Crew/Web/crew.js'
import body from '../Crew/Web/Crew-C01-web.glb'
import info from '../Crew/Web/Crew-Motion.json'
import color from '../Crew/Web/Crew-C01-Color.webp'
import normal from '../Crew/Web/Crew-C01-Normal.webp'
import surface from '../Crew/Web/Crew-C01-Surface.webp'
import tint from '../Crew/Web/Crew-C01-Tint.webp'

const V = (...a) => new T.Vector3(...a),
  Q = () => new T.Quaternion()
const X = V(1, 0, 0),
  Y = V(0, 1, 0),
  RIGHT = Q().setFromAxisAngle(Y, Math.PI / 2)
const id = Object.fromEntries(info.bones.map((b, i) => [b, i]))
const rest = info.rest.map((p) => V(...p)),
  scale = V(1, 1, 1)
const seats = { driver: V(-0.3, 0.605, -0.48), pilot: V(6.46, 2.295, 0), rear: V(4.952, 2.445, 0) }
export const seatedTime = { value: 0 }
let files, ready, models

// The same decoded model, images and surface textures serve walking and seated crew.
export function crewFiles(parse) {
  return (files ??= Promise.all([
    parse(body),
    ...[color, normal, surface, tint].map(async (src) => {
      const image = new Image()
      image.src = src
      await image.decode()
      return image
    }),
  ]).then(([model, color, normal, surface, tint]) => ({ model, info, color, normal, surface, tint })))
}

export function prepareSeats(parse) {
  return (ready ??= crewFiles(parse).then((data) => {
    const time = seatedTime,
      paint = crewPaint(data),
      blue = Object.keys(JERSEY).indexOf('blue')
    const driver = paint(true, {
      name: 'C01 Driver',
      time,
      wear: [blue, blue, blue, 9],
      label: LABELS.indexOf('TRACTOR') + 0.19,
    })
    const flight = paint(true, {
      name: 'C01 Flight suit',
      time,
      wear: [0, 1, 6, 8],
      label: 0.72,
      colors: [0x687055, 0x767954],
      trim: `
        if (vFinish > 7.5) {
          diffuseColor.rgb = rest;
          surf.r = .95;
          lens = 0.;
          roughnessFactor = .61;
          rest = vec3(0.);
        } else if (part.b > .35 && rest.y > 1.647 && vFinish < 1.5) {
          float stripe = 1.-smoothstep(.008,.009+fwidth(rest.x),abs(abs(rest.x)-.034));
          diffuseColor.rgb = mix(diffuseColor.rgb,(vKind.y < 0. ? vec3(.38,.035,.014) : vec3(.027,.072,.14)),stripe);
        }`,
    })
    const high = crewGeometry(data.model, 'Near', id),
      low = crewGeometry(data.model, 'Far', id)
    const pair = (source, detail) =>
      mergeGeometries(
        ['pilot', 'rear'].map((role) => {
          const g = bind(source, role).geometry
          return detail ? mergeGeometries([g, ...flightGear(role)]) : g
        }),
      )
    models = {
      driver,
      flight,
      high,
      driverBody: bind(high, 'driver').geometry,
      pair: pair(high, true),
      distant: pair(low, false),
    }
  }))
}

// A rigid transform from the bind joint to its new position.
function pose(role, lift = 0, thumb = 0, yaw = 0, nod = 0) {
  const driving = role === 'driver',
    back = role === 'rear'
  const transforms = [],
    root = V(0, 0.118, 0),
    lean = Q().setFromAxisAngle(X, driving ? 0.065 : -0.225)
  const torso = (p) => p.clone().sub(rest[id.pelvis]).applyQuaternion(lean).add(root)
  function place(j, p, q) {
    const shift = p.clone().sub(rest[j].clone().applyQuaternion(q))
    transforms[j] = new T.Matrix4().compose(shift, q, scale)
  }
  place(id.pelvis, root, lean)
  const neck = torso(rest[id.neck_01])
  const head = Q().setFromEuler(new T.Euler(nod, (back ? 0.24 : 0) + yaw, 0, 'YXZ'))
  place(id.head, rest[id.head].clone().sub(rest[id.neck_01]).applyQuaternion(head).add(neck), head)

  // Preserve limb length at the elbow. The elbow pole keeps the joint outside
  // the vest as the arm comes forward. Match the hand's grip axis to the rim.
  function align(j, k, from, to) {
    const a = rest[k].clone().sub(rest[j]),
      b = to.clone().sub(from)
    const q = Q().setFromUnitVectors(a.clone().normalize(), b.clone().normalize())
    place(j, from, q)
    return a.applyQuaternion(q).add(from)
  }
  for (const side of ['l', 'r']) {
    const left = side === 'l',
      sign = left ? 1 : -1
    const bone = (k) => id[k + '_' + side]
    const hip = V(sign * 0.102, 0.116, 0)
    const knee = align(bone('thigh'), bone('calf'), hip, V(sign * 0.13, driving ? 0.161 : 0.123, 0.41))
    const foot = align(
      bone('calf'),
      bone('foot'),
      knee,
      V(sign * 0.134, driving ? -0.23 : -0.18, driving ? 0.391 : 0.454),
    )
    place(bone('foot'), foot, Q())
    const arm = bone('upperarm'),
      fore = bone('lowerarm'),
      hand = bone('hand')
    const shoulder = torso(rest[arm])
    const raised = left ? lift : 0
    const grip = driving
      ? V(sign * 0.185, 0.358, 0.35)
      : left
        ? V(0.265, 0.305, 0.275)
        : V(0, back ? 0.109 : 0.21, 0.376)
    grip.lerp(V(0.229, 0.749, 0.292), raised)
    grip.z += 0.084 * Math.sin(Math.PI * raised)
    const [centre, axis] = info.grip[side].map((p) => V(...p))
    const direction = driving ? V(0, 0.56, 0.83) : Y.clone()
    const grab = gripRotation(side, direction)
    if (raised) grab.slerp(approval, raised)
    const wrist = rest[hand].clone().sub(centre).applyQuaternion(grab).add(grip)
    const d = wrist.clone().sub(shoulder),
      length = d.length()
    d.normalize()
    const a = rest[arm].distanceTo(rest[fore]),
      b = rest[fore].distanceTo(rest[hand])
    const along = Math.min(a, (length * length + a * a - b * b) / (2 * length))
    const pole = V(sign * 0.26, -1, -0.28)
    pole.addScaledVector(d, -pole.dot(d)).normalize()
    const elbow = shoulder
      .clone()
      .addScaledVector(d, along)
      .addScaledVector(pole, Math.sqrt(Math.max(0, a * a - along * along)))
    align(arm, fore, shoulder, elbow)
    align(fore, hand, elbow, wrist)
    place(hand, wrist, grab)
    // Close the articulated glove around the rim or stick. For approval the
    // four fingers close into the palm while the thumb points skyward.
    const up = axis.clone().applyQuaternion(grab).normalize()
    const forward = V(0, -up.z, up.y)
    for (const finger of ['thumb', 'index', 'middle', 'ring', 'pinky']) {
      const first = bone(finger + '_01')
      let point = rest[first].clone().applyMatrix4(transforms[hand])
      for (let j = first; j < first + 3; j++) {
        const delta = j === first + 2 ? rest[j].clone().sub(rest[j - 1]) : rest[j + 1].clone().sub(rest[j])
        const thumbUp = left && finger === 'thumb' ? thumb : 0
        const angle = [1.16, 2.39, 3.48][j - first]
        const dir =
          finger === 'thumb'
            ? forward
                .clone()
                .multiplyScalar(0.87)
                .addScaledVector(up, 0.32)
                .addScaledVector(X, -sign * 0.28)
                .lerp(V(0.02, 1, 0.14), thumbUp)
            : forward
                .clone()
                .multiplyScalar(Math.cos(angle))
                .addScaledVector(X, -sign * Math.sin(angle))
        const q = Q()
          .setFromUnitVectors(delta.clone().applyQuaternion(grab).normalize(), dir.normalize())
          .multiply(grab)
        place(j, point, q)
        point.add(delta.applyQuaternion(q))
      }
    }
  }
  const world = new T.Matrix4().compose(seats[role], RIGHT, scale)
  return rest.map((_, i) => {
    const m = (transforms[i] ??= transforms[info.above[i]] || transforms[id.pelvis])
    return new T.Matrix4().multiplyMatrices(world, m)
  })
}

// Orient the fist with the thumb at the top, knuckles towards the bow.
function gripRotation(side, target) {
  function frame(up, forward) {
    const y = up.clone().normalize(),
      x = y.clone().cross(forward).normalize()
    return Q().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, x.clone().cross(y)))
  }
  const along = rest[id['middle_01_' + side]].clone().sub(rest[id['hand_' + side]])
  const bind = frame(V(...info.grip[side][1]), along)
  return frame(target, V(0, -target.z, target.y)).multiply(bind.invert())
}
const approval = gripRotation('l', V(0, 0.826, -0.564))

// Retain only worn pieces, and compact the vertices. No GPU bone texture or
// per-frame rig evaluation is needed for parked crews, drivers or the WSO.
function bind(source, role, part = 'all') {
  const { position, normal, uv, gear, joint, share } = source.attributes
  const worn = role === 'driver' ? GEAR.radio | GEAR.mic : GEAR.gaiter
  const map = new Map(),
    indices = [],
    verts = [],
    coords = [],
    saved = []
  const triangles = source.index.array
  for (let i = 0; i < triangles.length; i += 3) {
    const k = triangles[i],
      bit = gear.getX(k)
    if (bit && !(worn & (1 << (bit - 1)))) continue
    const head = position.getY(k) > 1.493
    if (part !== 'all' && head !== (part === 'head')) continue
    for (let j = i; j < i + 3; j++) {
      const v = triangles[j]
      if (!map.has(v)) {
        map.set(v, verts.length)
        verts.push(v)
        coords.push(uv.getX(v), uv.getY(v))
        // The finish sign distinguishes rear helmet markings within a single batch.
        saved.push(position.getX(v), position.getY(v), position.getZ(v), gear.getY(v) * (role === 'rear' ? -1 : 1))
      }
      indices.push(map.get(v))
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('uv', new T.Float32BufferAttribute(coords, 2))
  geometry.setAttribute('seatedRest', new T.Float32BufferAttribute(saved, 4))
  const p = new T.BufferAttribute(new Float32Array(verts.length * 3), 3),
    n = p.clone()
  geometry.setAttribute('position', p)
  geometry.setAttribute('normal', n)
  const pos = V(),
    dir = V(),
    mix = new T.Matrix4()
  const bindPosition = new Float32Array(verts.length * 3),
    moving = []
  for (let j = 0; j < verts.length; j++) {
    const i = verts[j]
    // Only vertices influenced by the left arm or glove can change.
    for (let k = 0; k < 4; k++) {
      const b = joint.getComponent(i, k)
      if (share.getComponent(i, k) > 0 && ((b >= id.upperarm_l && b < id.clavicle_r) || (role === 'driver' && b === id.head))) {
        moving.push(j)
        break
      }
    }
    pos.fromBufferAttribute(position, i)
    // Match the walking model's tapered glove. Keep the base of the thumb full.
    if (pos.z > 0.235 && Math.abs(pos.x) > 0.386 && Math.abs(pos.x) < 0.486) {
      const s = Math.sign(pos.x),
        axis = V(-0.014 * s, -0.016, 0.034).normalize()
      const radial = pos.clone().sub(V(0.454 * s, 1.028, 0.268))
      const along = radial.dot(axis)
      radial.addScaledVector(axis, -along)
      const fade =
        T.MathUtils.smoothstep(along, -0.016, 0.033) * (1 - T.MathUtils.smoothstep(radial.length(), 0.032, 0.054))
      pos.addScaledVector(radial, -0.39 * fade)
    }
    pos.toArray(bindPosition, j * 3)
  }
  function update(lift = 0, thumb = 0, subset = moving, yaw = 0, nod = 0) {
    const bones = pose(role, lift, thumb, yaw, nod)
    for (const j of subset) {
      const i = verts[j]
      mix.elements.fill(0)
      for (let a = 0; a < 4; a++) {
        const w = share.getComponent(i, a)
        if (!w) continue
        const b = bones[joint.getComponent(i, a)].elements
        for (let u = 0; u < 16; u++) mix.elements[u] += w * b[u]
      }
      pos.fromArray(bindPosition, j * 3)
      pos.applyMatrix4(mix)
      dir.fromBufferAttribute(normal, i).transformDirection(mix)
      p.setXYZ(j, pos.x, pos.y, pos.z)
      n.setXYZ(j, dir.x, dir.y, dir.z)
    }
    p.needsUpdate = n.needsUpdate = true
  }
  update(0, 0, verts.keys())
  return { geometry, update }
}

// Add a breathing mask, bayonets, corrugated hose and webbing to the C01 helmet and vest.
// Work in C01 bind space for the mask so it fits the chin and both ear cups.
function flightGear(role, section = 'all') {
  const m = pose(role),
    parts = []
  const put = (g, c, bone = id.head) => {
    if ((section === 'body' && bone === id.head) || (section === 'head' && bone !== id.head)) return
    const a = new T.Color(c),
      data = new Float32Array(g.attributes.position.count * 4)
    for (let i = 0; i < data.length; i += 4) data.set([a.r, a.g, a.b, 8], i)
    g.setAttribute('seatedRest', new T.BufferAttribute(data, 4))
    parts.push(g.applyMatrix4(m[bone]))
  }
  const pad = (p, x, y, z, c) => put(new T.SphereGeometry(1, 16, 10).scale(x, y, z).translate(...p), c)
  const tube = (points, r, c, bone) =>
    put(new T.TubeGeometry(new T.CatmullRomCurve3(points.map((p) => V(...p))), 12, r, 8), c, bone)
  const dark = 0x242827,
    web = 0x464b3e,
    rim = 0x979b91
  pad([0, 1.532, 0.149], 0.069, 0.061, 0.061, dark)
  pad([0, 1.536, 0.159], 0.062, 0.055, 0.058, 0x555a4d)
  for (const s of [-1, 1]) {
    tube(
      [
        [s * 0.098, 1.58, 0.073],
        [s * 0.08, 1.548, 0.132],
        [s * 0.051, 1.532, 0.19],
      ],
      0.011,
      dark,
    )
    pad([s * 0.06, 1.538, 0.179], 0.011, 0.014, 0.012, rim)
    tube(
      [
        [s * 0.11, 1.403, 0.062],
        [s * 0.093, 1.373, 0.144],
        [s * 0.081, 1.245, 0.171],
        [s * 0.08, 1.058, 0.155],
      ],
      0.021,
      web,
      id.spine_03,
    )
    put(new T.BoxGeometry(0.052, 0.06, 0.018).translate(s * 0.081, 1.25, 0.192), rim, id.spine_03)
    put(new T.BoxGeometry(0.034, 0.036, 0.019).translate(s * 0.081, 1.25, 0.197), dark, id.spine_03)
  }
  const path = new T.CatmullRomCurve3(
    [
      [0, 1.528, 0.211],
      [0, 1.51, 0.243],
      [-0.025, 1.43, 0.258],
      [-0.124, 1.32, 0.221],
      [-0.16, 1.241, 0.133],
    ].map((p) => V(...p)),
  )
  put(new T.TubeGeometry(path, 28, 0.017, 10), dark)
  for (let i = 0; i < 24; i++) {
    const t = i / 24,
      axis = path.getTangentAt(t)
    put(
      new T.CylinderGeometry(0.02, 0.02, 0.006, 10)
        .applyQuaternion(Q().setFromUnitVectors(Y, axis))
        .translate(...path.getPointAt(t)),
      0x53574c,
    )
  }
  put(new T.CylinderGeometry(0.03, 0.033, 0.031, 16).rotateX(Math.PI / 2).translate(0, 1.531, 0.21), dark)
  return parts
}

export function driver() {
  const mesh = new T.Mesh(models.driverBody, models.driver)
  mesh.name = 'TractorDriver'
  return mesh
}

// The driver of one tractor that takes part in a scene of the film: he turns his head, nods and
// lifts the left hand with the thumb up. All other tractors keep the shared body. Returns what
// gives this tractor the shared body back.
let acting = null, last = ''
export function driverPose(tractor, { yaw = 0, nod = 0, lift = 0, thumb = 0 }) {
  const mesh = tractor?.children.find((o) => o.name === 'TractorDriver')
  if (!mesh) return null
  acting ??= bind(models.high, 'driver')
  const key = [yaw, nod, lift, thumb].map((x) => x.toFixed(4)).join()
  if (key !== last) acting.update(lift, thumb, undefined, yaw, nod)
  last = key
  const shared = models.driverBody
  mesh.geometry = acting.geometry
  mesh.frustumCulled = false
  return () => { mesh.geometry = shared }
}

export function parkedCrew(count, distant) {
  const mesh = new T.InstancedMesh(distant ? models.distant : models.pair, models.flight, count)
  mesh.name = distant ? 'DistantAircrew' : 'ParkedAircrew'
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}

export function board(root, active = true) {
  function add(name, g) {
    const obj = new T.Mesh(g, models.flight)
    obj.name = name
    obj.receiveShadow = true
    root.add(obj)
    return obj
  }
  if (!active) {
    add('SeatedAircrew', models.pair)
    return
  }
  add('WeaponsOfficer', mergeGeometries([bind(models.high, 'rear').geometry, ...flightGear('rear')]))
  const pilot = bind(models.high, 'pilot', 'body')
  add('Harness', mergeGeometries(flightGear('pilot', 'body')))
  add('PilotBody', pilot.geometry).frustumCulled = false
  const pivot = rest[id.neck_01].clone().applyMatrix4(pose('pilot')[id.head])
  const head = mergeGeometries([bind(models.high, 'pilot', 'head').geometry, ...flightGear('pilot', 'head')])
  const helmet = add('PilotHelmet', head.translate(...pivot.clone().negate()))
  helmet.position.copy(pivot)
  const eye = V(),
    seat = V(6.42, 3.05, 0)
  let lastLift = 0,
    lastThumb = 0
  // Seconds relative to the approval cue. Derive every joint from this time,
  // including on reverse seeks, so no state leaks into another flight.
  function signal(t) {
    const ease = T.MathUtils.smootherstep
    const rise = (a, b, c, d) => ease(t, a, b) - ease(t, c, d)
    const lift = rise(-0.85, -0.13, 0.81, 1.52)
    const thumb = rise(-0.44, -0.04, 0.78, 1.14)
    helmet.rotation.set(0, 0.34 * rise(-1.12, -0.36, 0.94, 1.65), -0.255 * rise(-0.13, 0.16, 0.21, 0.55), 'YXZ')
    if (lift === lastLift && thumb === lastThumb) return
    lastLift = lift
    lastThumb = thumb
    pilot.update(lift, thumb)
  }
  return {
    signal,
    view(camera) {
      helmet.visible = root.worldToLocal(camera.getWorldPosition(eye)).distanceToSquared(seat) > 0.24 ** 2
    },
  }
}
