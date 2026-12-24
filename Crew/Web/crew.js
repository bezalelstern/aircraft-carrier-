// Deck crew. Everyone at one level of detail is drawn in one call: the graphics card reads
// the pose of each person from a texture that holds all motions.
// Model space: metres, +Y up, the person faces +Z, the deck is at y 0.
import * as T from 'three'

export const JERSEY = { yellow: 0xe0a800, green: 0x1e7a3c, blue: 0x1c3f9e, red: 0xb3161b, purple: 0x5a2a86, brown: 0x5d3a20, white: 0xd9d9d2, black: 0x1a1a1c }
const SKIN = [0xc49c88, 0x9f7a66, 0xd2ab98, 0x74523f, 0x50372c, 0xb08a76]
const COLORS = [...Object.values(JERSEY), ...SKIN].map(c => new T.Color(c)), KEYS = Object.keys(JERSEY)
// Lettering on the back of the coat. Handling crews carry their crew number; the words are plausible, not copied from a photo.
export const LABELS = ['', '1', '2', '3', '4', '5', '6', 'TRACTOR', 'CRASH', 'SAFETY', 'FUELS', 'ORDNANCE', 'CATAPULT', 'E', 'GEAR', 'LINE']
function lettering() {
  const c = document.createElement('canvas'); c.width = 256; c.height = 1024; const x = c.getContext('2d'); x.fillStyle = '#000'; x.fillRect(0, 0, 256, 1024); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'
  LABELS.forEach((t, i) => { x.font = `700 ${t.length > 2 ? 46 : 62}px "Arial Narrow", Arial, sans-serif`; x.fillText(t, 128, i * 64 + 34, 236) })
  const t = new T.CanvasTexture(c); t.flipY = false; t.anisotropy = 8; return t
}
const clamp = T.MathUtils.clamp

const HEAD = /* glsl */ `
attribute vec4 poseA; attribute vec4 poseB; attribute vec4 look; attribute vec4 wear; attribute vec4 kind;
attribute vec4 joint; attribute vec4 share;
uniform highp sampler2D motion; uniform float headBone, time, wind; uniform vec3 neck;
varying vec4 vWear, vKind; varying vec3 vRest; varying float vDirt;
// Build: broader or narrower shoulders, more or less around the waist
vec3 build(vec3 p) { float a = abs(p.x), s = sign(p.x), t = smoothstep(1.5, 1.42, p.y) * max(smoothstep(1., 1.3, p.y), smoothstep(.2, .26, a));
  p.x += s * min(a, .17) * .085 * kind.x * t;
  float b = exp(-pow((p.y - 1.03) / .13, 2.)) * smoothstep(.25, .2, a); p.x += s * min(a, .15) * .16 * kind.y * b; p.z += (smoothstep(.0, .1, p.z) * .060) * kind.y * b; return p; }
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
const NORMAL = /* glsl */ `mat4 poseM = pose(); vec3 objectNormal = mat3(poseM) * normal; if (headShare > 0.) objectNormal = turn * objectNormal; vWear = wear; vKind = kind; vRest = position; vDirt = look.z;`
const POSITION = /* glsl */ `vec3 transformed = (poseM * vec4(build(position) + flutter(position, normal), 1.)).xyz; if (headShare > 0.) transformed = pivot + turn * (transformed - pivot);`

/** files: { model: glTF object, motion: ArrayBuffer, info: motion JSON, color, normal, surface, tint: images } */
export function createCrew(files, max = 64) {
  const { info } = files, W = info.bones.length * 3, uniforms = { time: { value: 0 }, wind: { value: .5 }, glow: { value: 0 } }
  const src = new Uint16Array(files.motion), motion = new T.DataTexture(src, W, info.frames, T.RGBAFormat, T.HalfFloatType); motion.needsUpdate = true
  const tex = (img, srgb) => { const t = new T.Texture(img); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t }
  const maps = { map: tex(files.color, true), normalMap: tex(files.normal), surface: tex(files.surface), tint: tex(files.tint) }
  const shared = { motion: { value: motion }, headBone: { value: info.bones.indexOf('head') }, neck: { value: new T.Vector3(...info.neck) }, ...uniforms }
  const head = { name: 'crew', palette: { value: COLORS }, surfaceMap: { value: maps.surface }, tintMap: { value: maps.tint }, labelMap: { value: lettering() } }
  const paint = relief => {
  const material = new T.MeshStandardMaterial({ map: maps.map, normalMap: relief ? maps.normalMap : null, side: T.DoubleSide, roughness: 1, metalness: 0 })
  material.name = relief ? 'Crew' : 'Crew_Far'
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { palette: head.palette, surfaceMap: head.surfaceMap, tintMap: head.tintMap, labelMap: head.labelMap })
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', POSITION)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform vec3 palette[${COLORS.length}]; uniform sampler2D surfaceMap, tintMap, labelMap; varying vec4 vWear, vKind; varying vec3 vRest; varying float vDirt; bool has(float bit) { return mod(floor((vKind.z + .02) / bit), 2.) > .5; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 part = texture2D(tintMap, vMapUv).rgb; float bare = min(part.r, min(part.g, part.b)); part -= bare;
      diffuseColor.rgb *= max(0., 1. - part.r - part.g - part.b - bare) + part.r * palette[int(vWear.x + .5)] + part.g * palette[int(vWear.y + .5)] * .62 + part.b * palette[int(vWear.z + .5)] + bare * palette[int(vWear.w + .5)];
      vec3 rest = vRest; float side = abs(rest.x), plain = 1. - clamp(part.r + part.g + part.b + bare, 0., 1.);
      if (has(1.) && bare > .3 && rest.y < 1.572) diffuseColor.rgb = vec3(.020, .020, .023) * (.9 + .2 * sin(rest.y * 700.));   // knitted neck gaiter over the mouth
      if (has(2.) && side > .30) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.055))), plain);          // black gloves
      if (has(4.) && side < .30 && rest.y > .15 && rest.y < .925) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.95, 1.25, 2.3), plain);   // navy blue trousers
      if (vKind.w > .5 && rest.z < -.02 && part.g > .4) { vec2 q = vec2((.105 - rest.x) / .21, (1.268 - rest.y) / .068);
        if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float ink = texture2D(labelMap, vec2(q.x, (floor(vKind.w + .5) + q.y) / 16.)).r; vec3 base = palette[int(vWear.y + .5)]; diffuseColor.rgb = mix(diffuseColor.rgb, dot(base, vec3(.3, .6, .1)) > .3 ? vec3(.025) : vec3(.62), ink * .9); } }`)
      .replace('#include <roughnessmap_fragment>', `vec3 surf = texture2D(surfaceMap, vMapUv).rgb; float roughnessFactor = clamp(surf.g, .05, 1.); diffuseColor.rgb *= mix(1., smoothstep(.0, 1., surf.r), .15 + .75 * vDirt);`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= surf.r; reflectedLight.indirectSpecular *= surf.r; reflectedLight.directDiffuse *= mix(1., surf.r, .35);`)
  }
  return material }
  const material = paint(true), plain = paint(false)       // the far level has one colour per triangle and no relief
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  depth.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', '').replace('#include <begin_vertex>', 'mat4 poseM = pose(); vWear = wear; vKind = kind; vRest = position;\n' + POSITION)
  }
  const group = new T.Group(); group.name = 'Crew'
  const levels = ['Near', 'Mid', 'Far'].map(k => {
    let mesh; files.model.traverse(o => { if (o.isMesh && o.name.startsWith('Crew_' + k)) mesh = o })
    const g = mesh.geometry.clone(), a = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    g.setAttribute('joint', new T.Float32BufferAttribute(Float32Array.from(g.attributes.skinIndex.array), 4)); g.setAttribute('share', g.attributes.skinWeight); g.deleteAttribute('skinIndex'); g.deleteAttribute('skinWeight')
    const m = new T.InstancedMesh(g, k === 'Far' ? plain : material, max); m.name = 'Crew_' + k; m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    Object.assign(m.userData, { poseA: a('poseA'), poseB: a('poseB'), look: a('look'), wear: a('wear'), kind: a('kind'), tris: g.index.count / 3 }); group.add(m); return m
  })
  const wand = (() => {
    const parts = ['l', 'r'].map(k => { const [at, up] = info.grip[k], g = new T.CapsuleGeometry(.021, .30, 4, 10).translate(0, .19, 0), h = new T.CylinderGeometry(.017, .017, .13, 10).translate(0, -.01, 0), out = []
      for (const [q, lit] of [[g, 1], [h, 0]]) { const n = q.toNonIndexed().applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...up).normalize())).translate(...at), c = n.attributes.position.count; out.push([n, new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : info.bones.indexOf('hand_' + k))), new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : 1)), new Float32Array(c).fill(lit)]) } return out }).flat()
    const g = new T.BufferGeometry(), join = (f, n) => { const a = new Float32Array(parts.reduce((s, p) => s + f(p).length, 0)); let o = 0; for (const p of parts) { a.set(f(p), o); o += f(p).length } return new T.BufferAttribute(a, n) }
    g.setAttribute('position', join(p => p[0].attributes.position.array, 3)); g.setAttribute('normal', join(p => p[0].attributes.normal.array, 3)); g.setAttribute('joint', join(p => p[1], 4)); g.setAttribute('share', join(p => p[2], 4)); g.setAttribute('lit', join(p => p[3], 1))
    const attr = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    const m = new T.MeshBasicMaterial(); m.onBeforeCompile = s => { Object.assign(s.uniforms, shared, { glow: uniforms.glow }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit;\n' + HEAD).replace('#include <begin_vertex>', 'mat4 poseM = pose(); vLit = lit; vec3 transformed = (poseM * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit; uniform float glow;').replace('#include <color_fragment>', 'diffuseColor.rgb = vLit > .5 ? mix(vec3(.75, .42, .10), vec3(2.6, .82, .07), glow) : vec3(.02);') }
    const w = new T.InstancedMesh(g, m, max); w.name = 'Crew_Wands'; w.frustumCulled = false; w.count = 0; w.instanceMatrix.setUsage(T.DynamicDrawUsage); Object.assign(w.userData, { poseA: attr('poseA'), poseB: attr('poseB'), look: attr('look'), wear: attr('wear'), kind: attr('kind') }); group.add(w); return w
  })()
  // Shadows of people, laid flat on the deck along the sun. One draw call. The shadow map of a
  // whole ship is too coarse for a person and would have to be drawn again in every frame.
  const ground = { sunDir: { value: new T.Vector3(0, 1, 0) }, plane: { value: new T.Vector3() } }, LIFT = .014
  const shade = (() => {
    const g = levels[2].geometry.clone(), m = new T.ShadowMaterial({ opacity: .5, side: T.DoubleSide, transparent: true, depthWrite: true, depthFunc: T.LessDepth }), attr = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    m.onBeforeCompile = s => { Object.assign(s.uniforms, shared, ground)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 sunDir;\n' + HEAD).replace('#include <beginnormal_vertex>', 'mat4 poseM = pose(); vWear = wear; vKind = kind; vRest = position; vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', POSITION)
        .replace('#include <project_vertex>', `vec4 flatP = instanceMatrix * vec4(transformed, 1.); flatP.xyz -= sunDir * ((flatP.y - ${LIFT}) / sunDir.y); vec4 mvPosition = modelViewMatrix * flatP; gl_Position = projectionMatrix * mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * flatP;')
      // Every triangle gets the same depth in a pixel, so overlaps are not darkened twice.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 plane;').replace('void main() {', 'void main() {\n gl_FragDepth = dot(plane, vec3(gl_FragCoord.xy, 1.));').replace('( 1.0 - getShadowMask() )', 'getShadowMask()') }
    const o = new T.InstancedMesh(g, m, max); o.name = 'Crew_Shade'; o.frustumCulled = false; o.count = 0; o.receiveShadow = true; o.renderOrder = 1; o.visible = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); Object.assign(o.userData, { poseA: attr('poseA'), poseB: attr('poseB'), look: attr('look'), wear: attr('wear'), kind: attr('kind') }); group.add(o); return o
  })()
  const nv = new T.Vector3(), pv = new T.Vector3(), vp = new T.Vector4(), vp2 = new T.Vector2()
  /** sun: direction to the light in the frame of the group. Call after the camera has its final place. */
  function cast(renderer, camera, sun, opacity) {
    shade.visible = opacity > .01 && shade.count > 0; if (!shade.visible) return
    shade.material.opacity = opacity; ground.sunDir.value.copy(sun); ground.sunDir.value.y = Math.max(.14, sun.y)
    nv.set(0, 1, 0).transformDirection(group.matrixWorld).transformDirection(camera.matrixWorldInverse); pv.set(0, LIFT, 0).applyMatrix4(group.matrixWorld).applyMatrix4(camera.matrixWorldInverse)
    const P = camera.projectionMatrix.elements, d = -nv.dot(pv); renderer.getDrawingBufferSize(vp2); vp.set(0, 0, vp2.x, vp2.y)
    // Depth of the deck plane as a linear function of the pixel: a x + b y + c
    const ax = nv.x / P[0], ay = nv.y / P[5], a = -P[14] * ax / d / 2, b = -P[14] * ay / d / 2, c = (-P[10] - P[14] * (ax * P[8] + ay * P[9] - nv.z) / d) / 2 + .5
    ground.plane.value.set(a * 2 / vp.z, b * 2 / vp.w, c - a * (1 + 2 * vp.x / vp.z) - b * (1 + 2 * vp.y / vp.w))
  }
  const people = [], M = new T.Matrix4(), Q = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), S = new T.Vector3(), eye = new T.Vector3()
  const frame = (clip, t) => { const c = info.clips[clip], f = ((t * info.fps) % c.frames + c.frames) % c.frames, i = Math.floor(f); return [c.start + i, c.start + (i + 1) % c.frames, f - i] }
  /** Add a person. Everything that varies between people comes from the seed. */
  function add({ x = 0, y = 0, z = 0, heading = 0, jersey = 'yellow', coat = jersey, helmet = jersey, label = '', wands = false, seed = people.length }) {
    const r = n => { const s = Math.sin((seed + 1) * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s) }
    const p = { at: new T.Vector3(x, y, z), heading, seed, clip: 'idle', clipB: null, mix: 0, time: 0, timeB: 0, yaw: 0, pitch: 0, tall: .95 + .1 * r(1), wide: .96 + .1 * r(2), pace: .92 + .16 * r(3), phase: r(4) * 20, skin: Math.floor(r(5) * SKIN.length), level: null, r }
    p.wear = (a, b = a, c = a) => { p.colors = [KEYS.indexOf(a), KEYS.indexOf(b), KEYS.indexOf(c), KEYS.length + p.skin]; return p }
    p.kind = [r(7) * 2 - 1, r(8) * r(8) * 1.2 - .25, (r(9) < .34 ? 1 : 0) + (r(10) < .5 ? 2 : 0) + (r(11) < .3 ? 4 : 0), Math.max(0, LABELS.indexOf(label))]; p.dirt = r(12); p.wands = wands
    p.wear(jersey, coat, helmet); people.push(p); return p
  }
  /** Fill the draw lists. pixels is the drawn height of the picture. */
  function update(time, camera, pixels, force) {
    uniforms.time.value = time; levels.forEach(l => (l.count = 0)); wand.count = shade.count = 0; group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
    const k = pixels / (2 * Math.tan(T.MathUtils.degToRad(camera.fov) / 2))
    for (const p of people) {
      const size = 1.8 * k / Math.max(.4, eye.distanceTo(p.at)), n = force ?? (size > 260 ? 0 : size > 95 ? 1 : 2), l = levels[n], i = l.count++, u = l.userData; p.level = n; p.slot = i
      l.setMatrixAt(i, M.compose(p.at, Q.setFromAxisAngle(UP, p.heading), S.set(p.wide, p.tall, p.wide)))
      const a = frame(p.clip, p.time), b = p.clipB && p.mix > 0 ? frame(p.clipB, p.timeB) : a
      u.poseA.setXYZW(i, ...a, p.clipB ? p.mix : 0); u.poseB.setXYZW(i, ...b, p.r(6)); u.look.setXYZW(i, clamp(p.yaw, -1.25, 1.25), clamp(p.pitch, -.6, .6), p.dirt, 0); u.wear.setXYZW(i, ...p.colors); u.kind.setXYZW(i, p.kind[0], p.kind[1], p.kind[2], p.kind[3])
    }
    for (const p of people) if (p.wands) { const l = levels[p.level], i = p.slot, j = wand.count++; l.getMatrixAt(i, M); wand.setMatrixAt(j, M); for (const a of ['poseA', 'poseB']) wand.userData[a].array.set(l.userData[a].array.subarray(i * 4, i * 4 + 4), j * 4) }
    for (const p of people) { const l = levels[p.level], i = p.slot, j = shade.count++; l.getMatrixAt(i, M); shade.setMatrixAt(j, M); for (const a of ['poseA', 'poseB', 'look', 'kind']) shade.userData[a].array.set(l.userData[a].array.subarray(i * 4, i * 4 + 4), j * 4) }
    shade.instanceMatrix.needsUpdate = true; for (const a of ['poseA', 'poseB', 'look', 'kind']) shade.userData[a].needsUpdate = true
    for (const l of [...levels, wand]) { l.visible = l.count > 0; if (!l.count) continue; l.instanceMatrix.needsUpdate = true; for (const a of ['poseA', 'poseB', 'look', 'wear', 'kind']) l.userData[a].needsUpdate = true }
  }
  return { group, people, add, clear: () => (people.length = 0), update, levels, info, wind: uniforms.wind, glow: uniforms.glow, cast, wand, shade, material }
}
