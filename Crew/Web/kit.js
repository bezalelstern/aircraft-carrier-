// Close-range additions to C01. Rest space in metres. Keep a single instanced
// draw by appending indexed triangles before the per-person attributes are set.
// gear.x retains the optional equipment bit, gear.y selects a finish (1 = atlas).
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { STRAPS, DROP, WIDTH, sewn } from './secondary.js'

// straps: the loose webbing of secondary.js. Seated people go without: nothing moves theirs.
export function fitKit(base, id, straps = false) {
  const pieces = [base]
  // bone: one joint, or { joints, weights } to follow the cloth at a seam.
  function attach(g, bone, finish, gear = 0) {
    const n = g.attributes.position.count
    const joints = new Float32Array(n * 4), weights = new Float32Array(n * 4), tag = new Float32Array(n * 2)
    for (let i = 0; i < n; i++) {
      joints.set(bone.joints ?? [bone, 0, 0, 0], i * 4)
      weights.set(bone.weights ?? [1, 0, 0, 0], i * 4)
      tag[i * 2] = gear
      tag[i * 2 + 1] = finish
    }
    g.setAttribute('joint', new T.BufferAttribute(joints, 4))
    g.setAttribute('share', new T.BufferAttribute(weights, 4))
    g.setAttribute('gear', new T.BufferAttribute(tag, 2))
    pieces.push(g)
  }
  const pad = (x,y,z,a,b,c,finish,gear) =>
    attach(new T.SphereGeometry(1,12,8).scale(a,b,c).translate(x,y,z),id.head,finish,gear)
  // Ribbed inner collar and soft folded top follow the base of the neck.
  attach(new T.CylinderGeometry(.08,.077,.105,24,3,true).scale(1,1,1.02).translate(0,1.453,.014),id.neck_01,2)
  for (const y of [1.469,1.488])
    attach(new T.TorusGeometry(.079,.006,6,24).rotateX(Math.PI/2).translate(0,y,.014),id.neck_01,2)
  // Hearing protection with an outer shell, rubber seal and recessed pivot.
  for(const sign of [-1,1]) {
    pad(.112*sign,1.583,.031,.024,.061,.054,3)
    pad(.118*sign,1.583,.031,.022,.054,.047,4)
    pad(.138*sign,1.587,.032,.005,.017,.017,3)
    pad(.142*sign,1.587,.032,.003,.008,.008,5)
    const path=new T.CatmullRomCurve3([[.14,1.589,.031],[.136,1.63,.032],[.098,1.661,.028],[.055,1.66,.031]].map(([x,y,z])=>new T.Vector3(x*sign,y,z)))
    attach(new T.TubeGeometry(path,9,.004,6,false),id.head,3)
  }
  pad(.032,1.511,.175,.023,.013,.014,3,2)
  const boom = new T.CatmullRomCurve3([[.128,1.562,.049],[.112,1.526,.116],[.077,1.514,.162],[.034,1.511,.175]].map(v=>new T.Vector3(...v)))
  attach(new T.TubeGeometry(boom,10,.003,6,false),id.head,3,2)
  // Reinforced gauntlets follow the forearms. Keep the thumb joints free.
  for (const side of [-1,1]) {
    const joint = id[side > 0 ? 'lowerarm_l' : 'lowerarm_r']
    const axis = new T.Vector3(.128*side,-.123,.181).normalize()
    const rotate = new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),axis)
    const wrist = new T.Vector3(.474*side,1.043,.199)
    const band = (r1,r2,len,offset,finish) => {
      const p = wrist.clone().addScaledVector(axis,offset)
      attach(new T.CylinderGeometry(r1,r2,len,16,1).applyQuaternion(rotate).translate(p.x,p.y,p.z),joint,finish)
    }
    band(.035,.043,.073,-.019,6)
    band(.044,.044,.013,-.048,7)
    band(.041,.041,.005,-.018,7)
    band(.036,.036,.005,.013,7)
  }
  // Shoulder lead and radio controls, using the same optional radio bit.
  const cable = new T.CatmullRomCurve3([[.109,1.292,.164],[.102,1.313,.166],[.124,1.377,.15],[.124,1.429,.093],[.112,1.435,.04],[.088,1.404,.023]].map(p=>new T.Vector3(...p)))
  attach(new T.TubeGeometry(cable,20,.0036,6,false),id.spine_03,3,3)
  attach(new T.BoxGeometry(.041,.04,.014).translate(.137,1.257,.185),id.spine_03,3,3)
  for(let i=0;i<6;i++)
    attach(new T.BoxGeometry(.037,.003,.005).translate(.137,1.242+i*.006,.193),id.spine_03,3,3)
  attach(new T.CylinderGeometry(.009,.009,.017,10).translate(.135,1.299,.168),id.spine_03,3,3)
  // Tails of the side adjusters. Finish 8 is on the left hip, 9 on the right. The shader turns them
  // about the sewn end. Flat ribbons, seen from both sides.
  if (straps) STRAPS.forEach((s, k) => {
    const g = new T.PlaneGeometry(1, 1, 1, DROP.length - 1), p = g.attributes.position, n = g.attributes.normal, sew = sewn(base.attributes, s.at), turned = k ? 1 : -1
    for (let i = 0; i < p.count; i++) {
      const [down, away] = DROP[i >> 1], u = (i % 2 ? .5 : -.5) * turned * WIDTH
      p.setXYZ(i, ...[0, 1, 2].map(j => s.at[j] + away * s.out[j] + u * s.along[j] - (j === 1 ? down : 0)))
      n.setXYZ(i, ...s.out)
    }
    attach(g, sew, 8 + k)
    // The seam that holds the tail, folded over the edge.
    const seam = new T.BoxGeometry(WIDTH + .006, .022, .007).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), new T.Vector3(...s.out)))
    attach(seam.translate(...s.at), sew, 8 + k)
  })
  return mergeGeometries(pieces)
}
