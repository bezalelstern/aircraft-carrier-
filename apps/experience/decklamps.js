// Lamps that the scene did not have: head and tail lamps of the tractors, and the beam of
// the searchlight. Places come from Source/D/tractor.py and the ship file. Color, reach
// and brightness are estimates. They add light to the picture, they do not light models.
import * as THREE from 'three'
import { DECK } from '../../Ocean/carrier.js'

const REACH = 130, // metres that the beam of the searchlight can be seen
  WHITE = [1, 0.86, 0.62],
  RED = [1, 0.05, 0.03]
// Adds light but leaves alpha alone: the water reads alpha as "ship here".
const glow = {
  transparent: true,
  depthWrite: false,
  blending: THREE.CustomBlending,
  blendSrc: THREE.OneFactor,
  blendDst: THREE.OneFactor,
  blendSrcAlpha: THREE.ZeroFactor,
  blendDstAlpha: THREE.OneFactor,
}

export function createDeckLamps({ model, tractors, searchlight }) {
  const list = tractors.list,
    count = list.length * 4 + 1,
    place = new Float32Array(count * 3),
    facing = new Float32Array(count * 3),
    tint = new Float32Array(count * 3),
    size = new Float32Array(count).fill(0.75),
    points = new THREE.BufferGeometry(),
    uniforms = { px: { value: 800 }, storm: { value: 0 } }
  for (const [name, data, n] of [['position', place, 3], ['facing', facing, 3], ['tint', tint, 3], ['size', size, 1]])
    points.setAttribute(name, new THREE.BufferAttribute(data, n))
  size[count - 1] = 2.6
  const lamps = new THREE.Points(
    points,
    new THREE.ShaderMaterial({
      ...glow,
      uniforms,
      vertexShader: `attribute vec3 facing,tint;attribute float size;uniform float px,storm;varying vec3 c;
      void main(){
       vec4 w=modelMatrix*vec4(position,1.),v=viewMatrix*w;
       float seen=smoothstep(-.05,.75,dot(normalize(cameraPosition-w.xyz),normalize(mat3(modelMatrix)*facing)));
       float s=size*px/-v.z,q=clamp(s,3.,150.);
       c=tint*(.12+.88*seen)*min(1.,s/q*1.4)*exp(-storm*length(v.xyz)*.0014);
       gl_PointSize=dot(c,c)<1e-5?0.:q;v.z+=.1;gl_Position=dot(c,c)<1e-5?vec4(2.,2.,2.,1.):projectionMatrix*v;
      }`,
      fragmentShader: `varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
       gl_FragColor=vec4(c*(exp(-r*r*26.)*1.8+exp(-r*4.)*.3)*(1.-r),1.);
       #include <colorspace_fragment>
      }`,
    }),
  )
  // The light of the head lamps on the deck, one soft patch for each tractor.
  const patch = new THREE.InstancedMesh(
    new THREE.PlaneGeometry(8, 5).rotateX(-Math.PI / 2).translate(5.4, 0.05, 0),
    new THREE.ShaderMaterial({
      ...glow,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      uniforms: { power: { value: 0 } },
      vertexShader: 'varying vec2 at;void main(){at=uv;gl_Position=projectionMatrix*viewMatrix*modelMatrix*instanceMatrix*vec4(position,1.);}',
      fragmentShader: `varying vec2 at;uniform float power;void main(){
       float side=abs(at.y-.5)*2.,spread=.22+.78*at.x,k=1.-smoothstep(spread*.35,spread,side);
       k*=smoothstep(0.,.12,at.x)*pow(1.-at.x,1.4);
       gl_FragColor=vec4(vec3(1.,.84,.58)*k*power,1.);
       #include <colorspace_fragment>
      }`,
    }),
    list.length,
  )
  // The beam starts at the glass, which faces aft at rest.
  const shaft = new THREE.CylinderGeometry(0.42, 5, REACH, 40, 1, true).rotateZ(-Math.PI / 2).translate(-REACH / 2, 0, 0)
  const beam = new THREE.Mesh(
    shaft,
    new THREE.ShaderMaterial({
      ...glow,
      side: THREE.DoubleSide,
      uniforms: { power: { value: 0 } },
      vertexShader: `varying float far,edge;void main(){far=-position.x/${REACH}.;
       vec4 v=modelViewMatrix*vec4(position,1.);edge=abs(dot(normalize(normalMatrix*normal),normalize(v.xyz)));gl_Position=projectionMatrix*v;}`,
      fragmentShader: `varying float far,edge;uniform float power;void main(){
       gl_FragColor=vec4(vec3(1.,.9,.72)*power*pow(edge,3.)*pow(1.-far,2.2)*.24,1.);
       #include <colorspace_fragment>
      }`,
    }),
  )
  beam.position.set(-0.65, 0.45, 0)
  beam.rotation.z = 0.05 // a little down
  searchlight.add(beam)
  for (const o of [lamps, patch, beam]) {
    o.isShade = true // no triangle edges, no rain on it
    o.frustumCulled = false
    o.renderOrder = 3
    o.visible = false
    o.layers.set(DECK)
  }
  model.add(lamps, patch)

  const M = new THREE.Matrix4(),
    at = new THREE.Vector3(),
    turn = new THREE.Quaternion(),
    none = new THREE.Matrix4().makeScale(0, 0, 0)
  function lamp(i, x, y, z, fx, fy, fz, color, k) {
    at.set(x, y, z).applyMatrix4(M).toArray(place, i * 3)
    at.set(fx, fy, fz).applyQuaternion(turn).toArray(facing, i * 3)
    for (let c = 0; c < 3; c++) tint[i * 3 + c] = color[c] * k
  }
  let lit = 0,
    search = 0
  // set: the settings of all models. dark: 0 by day, 1 at night. works(t): is it in use?
  function update(set, { dusk, night, storm, pixels }, fov, works) {
    const dark = Math.max(night, 0.55 * dusk, 0.5 * storm),
      { mode, level, circuits } = set.tractors
    lit = 0
    list.forEach((t, i) => {
      const k = mode === 'on' ? level : works(t) ? level : 0,
        head = circuits.head ? k * (0.45 + 0.55 * dark) : 0,
        tail = circuits.tail ? k * (0.4 + 0.6 * dark) * 0.7 : 0
      if (k > 0.02 && (head || tail)) lit++
      M.compose(at.set(t.x, t.home.y + t.dy, t.z), turn.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, t.heading), new THREE.Vector3(1, 1, 1))
      for (const s of [0, 1]) {
        const z = s ? 1 : -1,
          long = t.back < -1.6
        lamp(i * 4 + s, 1.6, 0.865, z * 0.72, 0.94, 0, z * 0.34, WHITE, head)
        lamp(i * 4 + 2 + s, long ? -2.3 : -1.45, long ? 0.4 : 0.78, z * (long ? 0.62 : 0.67), -1, 0, 0, RED, tail)
      }
      patch.setMatrixAt(i, head > 0.02 ? M : none)
    })
    patch.material.uniforms.power.value = 0.05 + 0.2 * dark
    patch.visible = lit > 0 && circuits.head
    if (patch.visible) patch.instanceMatrix.needsUpdate = true

    // The searchlight is on when its circuit is, whatever the hour. Off turns it off too.
    search = set.ship.circuits.searchlight && set.ship.mode !== 'off' ? 1 : 0
    beam.visible = search > 0
    beam.material.uniforms.power.value = 0.12 + 0.88 * Math.max(dark, 0.7 * storm)
    M.makeRotationFromQuaternion(turn.copy(searchlight.quaternion)).setPosition(searchlight.position)
    lamp(count - 1, -0.68, 0.45, 0, -1, 0, 0, WHITE, search * 1.6)

    lamps.visible = lit > 0 || search > 0
    if (lamps.visible) for (const k of ['position', 'facing', 'tint']) points.attributes[k].needsUpdate = true
    uniforms.px.value = pixels / (2 * Math.tan((fov * Math.PI) / 360))
    uniforms.storm.value = storm
  }
  return { update, state: () => ({ tractors: lit, searchlight: search }) }
}
