// Deck crew. Everyone at one level of detail is drawn in one call: the graphics card reads
// the pose of each person from a texture that holds all motions.
// Model space: metres, +Y up, the person faces +Z, the deck is at y 0.
import * as T from 'three'

export const JERSEY = { yellow: 0xe0a800, green: 0x1e7a3c, blue: 0x1c3f9e, red: 0xb3161b, purple: 0x5a2a86, brown: 0x5d3a20, white: 0xd9d9d2, black: 0x1a1a1c }
const SKIN = [0xc49c88, 0x9f7a66, 0xd2ab98, 0x74523f, 0x50372c, 0xb08a76]
const COLORS = [...Object.values(JERSEY), ...SKIN].map(c => new T.Color(c)), KEYS = Object.keys(JERSEY)
const clamp = T.MathUtils.clamp

const HEAD = /* glsl */ `
attribute vec4 poseA; attribute vec4 poseB; attribute vec4 look; attribute vec4 wear;
attribute vec4 joint; attribute vec4 share;
uniform highp sampler2D motion; uniform float headBone, time, wind; uniform vec3 neck;
varying vec4 vWear;
mat4 bone(float b, float f) { int x = int(b) * 3, y = int(f);
  vec4 p = texelFetch(motion, ivec2(x, y), 0), q = texelFetch(motion, ivec2(x + 1, y), 0), r = texelFetch(motion, ivec2(x + 2, y), 0);
  return mat4(p.x, q.x, r.x, 0., p.y, q.y, r.y, 0., p.z, q.z, r.z, 0., p.w, q.w, r.w, 1.); }
mat4 blend(vec3 f) { mat4 m = mat4(0.);
  for (int i = 0; i < 4; i++) if (share[i] > 0.) m += share[i] * (bone(joint[i], f.x) * (1. - f.z) + bone(joint[i], f.y) * f.z);
  return m; }
mat3 turn; vec3 pivot; float headShare;
mat4 pose() { mat4 m = blend(poseA.xyz); if (poseA.w > 0.) m = m * (1. - poseA.w) + blend(poseB.xyz) * poseA.w;
  headShare = 0.; for (int i = 0; i < 4; i++) if (joint[i] == headBone) headShare += share[i];
  if (headShare > 0. && (look.x != 0. || look.y != 0.)) {
    mat4 h = bone(headBone, poseA.x); if (poseA.w > .5) h = bone(headBone, poseB.x); pivot = (h * vec4(neck, 1.)).xyz;
    float a = look.x * headShare, b = look.y * headShare, c = cos(a), s = sin(a), d = cos(b), e = sin(b);
    turn = mat3(c, 0., -s, 0., 1., 0., s, 0., c) * mat3(1., 0., 0., 0., d, e, 0., -e, d);
  } else { headShare = 0.; }
  return m; }
// Loose fabric: trouser legs and the hem of the coat
vec3 flutter(vec3 p, vec3 n) { float leg = smoothstep(.17, .32, p.y) * smoothstep(.98, .70, p.y), hem = smoothstep(1.06, .95, p.y) * smoothstep(.92, .95, p.y), sleeve = smoothstep(.22, .3, abs(p.x)) * smoothstep(.47, .40, abs(p.x));
  float t = time * (9. + 5. * wind) + poseB.w * 40., k = (leg + .7 * hem + .55 * sleeve * step(1., p.y)) * wind;
  return n * k * .007 * (sin(t + p.y * 23. + p.x * 31.) + .6 * sin(t * 1.7 + p.y * 41. - p.z * 37.)); }
`
const NORMAL = /* glsl */ `mat4 poseM = pose(); vec3 objectNormal = mat3(poseM) * normal; if (headShare > 0.) objectNormal = turn * objectNormal; vWear = wear;`
const POSITION = /* glsl */ `vec3 transformed = (poseM * vec4(position + flutter(position, normal), 1.)).xyz; if (headShare > 0.) transformed = pivot + turn * (transformed - pivot);`

/** files: { model: glTF object, motion: ArrayBuffer, info: motion JSON, color, normal, surface, tint: images } */
export function createCrew(files, max = 64) {
  const { info } = files, W = info.bones.length * 3, uniforms = { time: { value: 0 }, wind: { value: .5 } }
  const src = new Uint16Array(files.motion), motion = new T.DataTexture(src, W, info.frames, T.RGBAFormat, T.HalfFloatType); motion.needsUpdate = true
  const tex = (img, srgb) => { const t = new T.Texture(img); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t }
  const maps = { map: tex(files.color, true), normalMap: tex(files.normal), surface: tex(files.surface), tint: tex(files.tint) }
  const shared = { motion: { value: motion }, headBone: { value: info.bones.indexOf('head') }, neck: { value: new T.Vector3(...info.neck) }, ...uniforms }
  const head = { name: 'crew', palette: { value: COLORS }, surfaceMap: { value: maps.surface }, tintMap: { value: maps.tint } }
  const paint = relief => {
  const material = new T.MeshStandardMaterial({ map: maps.map, normalMap: relief ? maps.normalMap : null, side: T.DoubleSide, roughness: 1, metalness: 0 })
  material.name = relief ? 'Crew' : 'Crew_Far'
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { palette: head.palette, surfaceMap: head.surfaceMap, tintMap: head.tintMap })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', POSITION)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 palette[${COLORS.length}]; uniform sampler2D surfaceMap, tintMap; varying vec4 vWear;`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 part = texture2D(tintMap, vMapUv).rgb; float bare = min(part.r, min(part.g, part.b)); part -= bare;
      diffuseColor.rgb *= max(0., 1. - part.r - part.g - part.b - bare) + part.r * palette[int(vWear.x + .5)] + part.g * palette[int(vWear.y + .5)] * .62 + part.b * palette[int(vWear.z + .5)] + bare * palette[int(vWear.w + .5)];`)
      .replace('#include <roughnessmap_fragment>', `vec3 surf = texture2D(surfaceMap, vMapUv).rgb; float roughnessFactor = clamp(surf.g, .05, 1.);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= surf.r; reflectedLight.indirectSpecular *= surf.r; reflectedLight.directDiffuse *= mix(1., surf.r, .35);`)
  }
  return material }
  const material = paint(true), plain = paint(false)       // the far level has one colour per triangle and no relief
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  depth.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', '').replace('#include <begin_vertex>', 'mat4 poseM = pose(); vWear = wear;\n' + POSITION)
  }
  const group = new T.Group(); group.name = 'Crew'
  const levels = ['Near', 'Mid', 'Far'].map(k => {
    let mesh; files.model.traverse(o => { if (o.isMesh && o.name.startsWith('Crew_' + k)) mesh = o })
    const g = mesh.geometry.clone(), a = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    g.setAttribute('joint', new T.Float32BufferAttribute(Float32Array.from(g.attributes.skinIndex.array), 4)); g.setAttribute('share', g.attributes.skinWeight); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight')
    const m = new T.InstancedMesh(g, k === 'Far' ? plain : material, max); m.name = 'Crew_' + k; m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    Object.assign(m.userData, { poseA: a('poseA'), poseB: a('poseB'), look: a('look'), wear: a('wear'), tris: g.index.count / 3 }); group.add(m); return m
  })
  const people = [], M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), S = new T.Vector3(), eye = new T.Vector3()
  const frame = (clip, t) => { const c = info.clips[clip], f = ((t * info.fps) % c.frames + c.frames) % c.frames, i = Math.floor(f); return [c.start + i, c.start + (i + 1) % c.frames, f - i] }
  /** Add a person. Everything that varies between people comes from the seed. */
  function add({ x = 0, y = 0, z = 0, heading = 0, jersey = 'yellow', coat = jersey, helmet = jersey, seed = people.length }) {
    const r = n => { const s = Math.sin((seed + 1) * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s) }
    const p = { at: new T.Vector3(x, y, z), heading, seed, clip: 'idle', clipB: null, mix: 0, time: 0, timeB: 0, yaw: 0, pitch: 0, tall: .95 + .1 * r(1), wide: .96 + .1 * r(2), pace: .92 + .16 * r(3), phase: r(4) * 20, skin: Math.floor(r(5) * SKIN.length), level: null, r }
    p.wear = (a, b = a, c = a) => { p.colors = [KEYS.indexOf(a), KEYS.indexOf(b), KEYS.indexOf(c), KEYS.length + p.skin]; return p }
    p.wear(jersey, coat, helmet); people.push(p); return p
  }
  /** Fill the draw lists. pixels is the drawn height of the picture. */
  function update(time, camera, pixels, force) {
    uniforms.time.value = time; levels.forEach(l => (l.count = 0)); group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
    const k = pixels / (2 * Math.tan(T.MathUtils.degToRad(camera.fov) / 2))
    for (const p of people) {
      const size = 1.8 * k / Math.max(.4, eye.distanceTo(p.at)), n = force ?? (size > 260 ? 0 : size > 95 ? 1 : 2), l = levels[n], i = l.count++, u = l.userData; p.level = n
      l.setMatrixAt(i, M.compose(p.at, Q.setFromAxisAngle(UP, p.heading), S.set(p.wide, p.tall, p.wide)))
      const a = frame(p.clip, p.time), b = p.clipB && p.mix > 0 ? frame(p.clipB, p.timeB) : a
      u.poseA.setXYZW(i, ...a, p.clipB ? p.mix : 0); u.poseB.setXYZW(i, ...b, p.r(6)); u.look.setXYZW(i, clamp(p.yaw, -1.25, 1.25), clamp(p.pitch, -.6, .6), 0, 0); u.wear.setXYZW(i, ...p.colors)
    }
    for (const l of levels) { l.visible = l.count > 0; if (!l.count) continue; l.instanceMatrix.needsUpdate = true; for (const a of ['poseA', 'poseB', 'look', 'wear']) l.userData[a].needsUpdate = true }
  }
  return { group, people, add, clear: () => (people.length = 0), update, levels, info, wind: uniforms.wind, material }
}
