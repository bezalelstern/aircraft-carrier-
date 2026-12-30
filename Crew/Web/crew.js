// Deck crew. Everyone at one level of detail is drawn in one call. rig.js poses each person,
// the graphics card reads the bones from one small texture that is filled in every frame.
// Model space: metres, +Y up, the person faces +Z, the deck is at y 0.
import * as T from 'three'
import { fitKit } from './kit.js'
import { createRig } from './rig.js'
import { createStraps, hem, sewn, STRAPS, LENGTH } from './secondary.js'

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
// Things that only some people carry. The mesh holds all of them, the bits of a person hide the rest.
export const GEAR = { gaiter: 1, mic: 2, radio: 4, chain: 8, pouch: 16, torch: 32 }
// Woven cloth, 16 threads each way: relief in red and green, shade in blue
function weave() {
  const n = 128, h = new Float32Array(n * n), d = new Uint8Array(n * n * 4), at = (x, y) => h[((y + n) % n) * n + ((x + n) % n)]
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, thick = Array.from({ length: 32 }, () => .75 + .5 * r())
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const i = x >> 3, j = y >> 3, over = (i + j) % 3 !== 0, a = Math.sin(((x & 7) + .5) / 8 * Math.PI) * thick[i], b = Math.sin(((y & 7) + .5) / 8 * Math.PI) * thick[16 + j]; h[y * n + x] = (over ? a + .25 * b : b + .25 * a) + .22 * r() }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const o = (y * n + x) * 4; d[o] = clamp(128 - (at(x + 1, y) - at(x - 1, y)) * 95, 0, 255); d[o + 1] = clamp(128 - (at(x, y + 1) - at(x, y - 1)) * 95, 0, 255); d[o + 2] = clamp(at(x, y) * 190, 0, 255); d[o + 3] = 255 }
  const t = new T.DataTexture(d, n, n); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t
}
const clamp = T.MathUtils.clamp

const HEAD = /* glsl */ `
attribute vec4 look; attribute vec4 wear; attribute vec4 kind;
attribute vec4 joint; attribute vec4 share; attribute vec2 gear;
bool hidden() { return gear.x > .5 && mod(floor(look.w / exp2(floor(gear.x + .5) - 1.) + .01), 2.) < .5; }
uniform highp sampler2D motion, air; uniform float time, wind, straps;
varying vec4 vWear, vKind; varying vec3 vRest; varying float vDirt, vFinish;
// Build: broader or narrower shoulders, more or less around the waist
vec3 build(vec3 p) { float a = abs(p.x), s = sign(p.x), t = (1. - smoothstep(.32,.435,a)) * (1. - smoothstep(1.42,1.5,p.y)) * max(smoothstep(1., 1.3, p.y), smoothstep(.2, .26, a));
  // Slim the end of the glove along the local thumb axis. Keep the
  // knuckle blend continuous and leave neighbouring fingers alone.
  if (a > .386 && a < .486 && p.z > .235) {
    vec3 axis=normalize(vec3(-.014*s,-.016,.034));
    vec3 d=p-vec3(.454*s,1.028,.268);
    float u=dot(d,axis);
    vec3 radial=d-u*axis;
    float w=smoothstep(-.016,.033,u)*(1.-smoothstep(.032,.054,length(radial)));
    p-=radial*w*.39;
  }
  p.x += s * min(a, .17) * .085 * kind.x * t;
  float b = exp(-pow(abs(p.y - 1.03) / .13, 2.)) * smoothstep(.25, .2, a); p.x += s * min(a, .15) * .16 * kind.y * b; p.z += (smoothstep(.0, .1, p.z) * .060) * kind.y * b; return p; }
mat4 bone(float b) { int x = int(b) * 3, y = int(look.x);
  vec4 p = texelFetch(motion, ivec2(x, y), 0), q = texelFetch(motion, ivec2(x + 1, y), 0), r = texelFetch(motion, ivec2(x + 2, y), 0);
  return mat4(p.x, q.x, r.x, 0., p.y, q.y, r.y, 0., p.z, q.z, r.z, 0., p.w, q.w, r.w, 1.); }
mat4 pose() { mat4 m = mat4(0.); for (int i = 0; i < 4; i++) if (share[i] > 0.) m += share[i] * bone(joint[i]); return m; }
// Loose fabric: trouser legs and the hem of the coat
vec3 flutter(vec3 p, vec3 n) { float leg = smoothstep(.17, .32, p.y) * smoothstep(.98, .70, p.y), hem = smoothstep(1.06, .95, p.y) * smoothstep(.92, .95, p.y), sleeve = smoothstep(.22, .3, abs(p.x)) * smoothstep(.47, .40, abs(p.x));
  float t = time * (9. + 5. * wind) + look.y * 40., k = (leg + .7 * hem + .55 * sleeve * step(1., p.y)) * wind;
  // Keep the rigid accessories and boots out of the wind displacement.
  if (gear.y > 1.5 || gear.x > 1.5) return vec3(0.);
  return n * k * .004 * (sin(t + p.y * 23. + p.x * 31.) + .6 * sin(t * 1.7 + p.y * 41. - p.z * 37.)); }
// The wind that this person feels, in their own axes: x to their left, y ahead, z how much it shakes.
vec4 gust() { return texelFetch(air, ivec2(0, int(look.x)), 0); }
// Cloth away from the wind fills and moves out from the body, never into it. The loose edge of the
// vest moves most, the trousers less, the sleeves least, and what lies under the vest not at all.
vec3 billow(vec3 p, vec3 n, mat4 m, float edge) {
  vec4 g = gust(); float force = length(g.xy); if (force < .001) return vec3(0.);
  vec3 to = vec3(g.x, 0., g.y) / force, from; float loose;
  float shin = clamp((p.y - .07) / .835, 0., 1.), side = abs(p.x);
  if (edge > 0.) { loose = .042 * edge; from = vec3(p.x, 0., p.z - .02); }
  else if (gear.y > 1.05 || side > .27 || p.y > 1.02) {
    loose = .012 * smoothstep(.22, .3, side) * smoothstep(.47, .40, side) * step(1., p.y) * step(gear.y, 1.05); from = n; }
  else { loose = .040 * smoothstep(.17, .33, p.y) * smoothstep(.90, .60, p.y); from = vec3(p.x - sign(p.x) * mix(.191, .105, shin), 0., p.z - .015); }
  if (loose < .0001) return vec3(0.);
  vec3 way = normalize(mat3(m) * from + 1e-5);
  float lee = smoothstep(-.1, .8, dot(way, to)), t = time * 12. + look.y * 40.;
  // Waves run with the wind along the cloth. A stronger wind makes them larger and not faster: a pace
  // that follows the gusts would race after an hour on deck.
  float wave = .60 + (.22 + .08 * g.z) * sin(t - dot(p, vec3(9., 15., 9.))) + .12 * sin(t * 2.3 - p.y * 31. + p.x * 13.);
  return (way + .35 * to) * loose * lee * (1. - exp(-force)) * wave; }
// A strap turns about its sewn end. Its tip is turned the most, and a ripple runs down it.
vec3 strap(vec3 p, mat4 m, out vec3 at) {
  bool left = gear.y < 8.5; float s = left ? 1. : -1.;
  at = vec3(STRAP_AT); at.x *= s; vec3 o = vec3(STRAP_OUT); o.x *= s; vec3 a = vec3(-o.z * s, 0., o.x * s);
  vec4 h = texelFetch(air, ivec2(1, int(look.x)), 0), g = gust(); vec2 turn = left ? h.xy : h.zw;
  vec3 v = p - at; float u = length(v) / STRAP_LONG, force = min(length(g.xy), 2.4), t = time * 18. + look.y * 40. + s;
  turn.x += u * (.05 + .09 * force) * g.z * sin(t - 5. * u);
  turn.y += u * (.09 * force) * g.z * (.6 + .6 * sin(t * .83 - 6. * u + 1.));
  float l = length(turn); vec3 r = v;
  if (l > .0001) { vec3 x = (-turn.x * s * o + turn.y * s * a) / l; float w = l * (.3 + .7 * u), c = cos(w); r = v * c + cross(x, v) * sin(w) + x * dot(x, v) * (1. - c); }
  return r + at; }
// Where a point of the clothes is, in the space of the person.
vec3 dress(vec3 p, vec3 n, mat4 m) {
  if (gear.y > 7.5) { if (straps < .5) return vec3(0., -.5, 0.); vec3 at; vec3 q = strap(p, m, at);
    return (m * vec4(q + build(at) - at, 1.)).xyz + billow(at, n, m, STRAP_HEM); }
  float edge = gear.y < 1.5 ? max(0., gear.y - 1.) / .4 : 0.;
  vec3 q = (m * vec4(build(p) + flutter(p, n), 1.)).xyz;
  return gear.y > 1.5 || gear.x > 1.5 ? q : q + billow(p, mat3(m) * n, m, edge); }
`.replace('STRAP_AT', STRAPS[0].at.map(x => x.toFixed(5)).join()).replace('STRAP_OUT', STRAPS[0].out.map(x => x.toFixed(5)).join()).replace('STRAP_LONG', LENGTH.toFixed(4)).replace('STRAP_HEM', hem(STRAPS[0].at[1]).toFixed(4))
const NORMAL = /* glsl */ `mat4 poseM = pose(); vec3 objectNormal = mat3(poseM) * normal; vWear = wear; vKind = kind; vRest = position; vDirt = look.z; vFinish = gear.y;`
const POSITION = /* glsl */ `vec3 transformed = dress(position, normal, poseM); if (hidden()) transformed = vec3(0., -.5, 0.);`

const surfaces = new WeakMap()
function loadSurface(files) {
  const tex = (img, srgb) => { const t = new T.Texture(img); t.flipY = false; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.needsUpdate = true; return t }
  const maps = { map: tex(files.color, true), normalMap: tex(files.normal), surface: tex(files.surface), tint: tex(files.tint) }
  const head = { name: 'crew', palette: { value: COLORS }, surfaceMap: { value: maps.surface }, tintMap: { value: maps.tint }, labelMap: { value: lettering() }, weaveMap: { value: weave() } }
  return { maps, head }
}

export function crewPaint(files, uniforms) {
  if (!surfaces.has(files.color)) surfaces.set(files.color, loadSurface(files))
  const { maps, head } = surfaces.get(files.color)
  const paint = (relief, seat) => {
  const shared = seat ? { time: seat.time } : uniforms
  const palette = seat?.colors
    ? { value: COLORS.map((color, i) => seat.colors[i] == null ? color : new T.Color(seat.colors[i])) }
    : head.palette
  const material = new T.MeshStandardMaterial({ map: maps.map, normalMap: relief ? maps.normalMap : null, side: T.DoubleSide, roughness: 1, metalness: 0 })
  material.name = relief ? 'Crew' : 'Crew_Far'
  if (seat) {
    material.name = seat.name
    material.userData.dry = true
    material.customProgramCacheKey = () => seat.name
  }
  material.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared, { palette, surfaceMap: head.surfaceMap, tintMap: head.tintMap, labelMap: head.labelMap, weaveMap: head.weaveMap })
    if (seat) {
      // Vehicle geometry is posed on the CPU. Keep the original bind coordinates
      // for seams, glove grain, goggles and the common C01 material below.
      s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
        attribute vec4 seatedRest; varying vec4 vWear, vKind;
        varying vec3 vRest; varying float vDirt, vFinish;`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          vWear = vec4(${seat.wear}); vKind = vec4(0.,sign(seatedRest.w),2.,${seat.label});
          vFinish = abs(seatedRest.w); vRest = seatedRest.xyz; vDirt = .52;`)
    } else s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', NORMAL).replace('#include <begin_vertex>', POSITION)
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform float time; uniform vec3 palette[${COLORS.length}]; uniform sampler2D surfaceMap, tintMap, labelMap, weaveMap; varying vec4 vWear, vKind; varying vec3 vRest; varying float vDirt, vFinish; bool has(float bit) { return mod(floor((vKind.z + .02) / bit), 2.) > .5; }`)
      .replace('#include <map_fragment>', `#include <map_fragment>
      vec3 part = texture2D(tintMap, vMapUv).rgb; float bare = min(part.r, min(part.g, part.b)); part -= bare;
      diffuseColor.rgb *= max(0., 1. - part.r - part.g - part.b - bare) + part.r * palette[int(vWear.x + .5)] + part.g * palette[int(vWear.y + .5)] * .62 + part.b * palette[int(vWear.z + .5)] + bare * palette[int(vWear.w + .5)];
      vec3 rest = vRest; float side = abs(rest.x), plain = 1. - clamp(part.r + part.g + part.b + bare, 0., 1.);
      if (has(2.) && side > .30) diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.036))), plain);          // black gloves
      if (has(4.) && side < .30 && rest.y > .15 && rest.y < .925) diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.95, 1.25, 2.3), plain);   // navy blue trousers
      if (vKind.w > .5 && rest.z < -.02 && part.g > .4) { vec2 q = vec2((.105 - rest.x) / .21, (1.268 - rest.y) / .068);
        if (q.x > 0. && q.x < 1. && q.y > 0. && q.y < 1.) { float ink = texture2D(labelMap, vec2(q.x, (floor(vKind.w) + q.y) / 16.)).r; vec3 base = palette[int(vWear.y + .5)]; diffuseColor.rgb = mix(diffuseColor.rgb, dot(base, vec3(.3, .6, .1)) > .3 ? vec3(.025) : vec3(.62), ink * .9); } }`)
      .replace('#include <roughnessmap_fragment>', `vec3 surf = texture2D(surfaceMap, vMapUv).rgb; float roughnessFactor = clamp(surf.g, .05, 1.); diffuseColor.rgb *= mix(1., smoothstep(.0, 1., surf.r), .15 + .75 * vDirt);
      float lens = (1. - smoothstep(.10, .16, surf.g)) * step(1.55, rest.y) * step(.094, rest.z) * (1. - step(1.5, vFinish)), cloth = smoothstep(.66, .84, surf.g); vec3 thread = ${relief ? 'texture2D(weaveMap, vMapUv * 150.).rgb' : 'vec3(.5)'};
      diffuseColor.rgb *= 1. + cloth * (thread.b - .52) * .42;
      // Vest edging and double rows of contrasting topstitch in bind space.
      if (part.g > .35 && rest.y > .92 && rest.y < 1.45) {
        float at = side - .132 + .048 * smoothstep(1.23,1.44,rest.y);
        float aa = max(fwidth(at), .00025);
        float seam = 1. - smoothstep(.006, .006 + aa, abs(at));
        float stitch = (1. - smoothstep(.00045,.00045+aa,abs(abs(at)-.0036))) * step(.28,fract(rest.y*195.));
        diffuseColor.rgb *= 1. + part.g * (stitch * .68 - seam * .42) * (1. - smoothstep(.001,.004,aa));
      }
      if (vFinish > 1.5) {
        diffuseColor.rgb = vFinish < 2.5 ? vec3(.021,.023,.026) * (.9 + .12*sin(rest.y*1850.)) :
          vFinish < 3.5 ? vec3(.012,.014,.017) : vFinish < 4.5 ? mix(vec3(.26,.25,.22),palette[int(vWear.z+.5)],.56) : vec3(.28);
        roughnessFactor = vFinish < 2.5 ? .85 : .42;
        surf.r = .91;
      }
      if (vFinish > 7.5) {
        // Black webbing with a woven edge.
        diffuseColor.rgb = vec3(.030,.031,.033) * (.86 + .22*sin(rest.y*2100.));
        roughnessFactor = .78;
      } else if (vFinish > 5.5) {
        vec3 leather = has(2.) ? vec3(.024,.022,.020) : vec3(.235,.162,.095);
        diffuseColor.rgb = vFinish > 6.5 ? leather*.44 : leather;
        roughnessFactor = .73;
      }
      ${seat?.trim || ''}
      // Grain follows the rest pose. Mipmapped texture filtering keeps it
      // stable when pulled back. Dampen finger highlights at the joints.
      float glove=smoothstep(.397,.463,side)*plain*(1.-step(1.5,vFinish));
      if (side > .39 && vFinish < 1.5 && rest.z > .20) {
        float end=smoothstep(.218,.251,rest.z);
        vec3 hideColor=has(2.) ? vec3(.021,.018,.016) : vec3(.26,.184,.115);
        diffuseColor.rgb=mix(diffuseColor.rgb,hideColor*mix(.65,1.22,surf.r),end*.86);
        glove=max(glove,end);
      }
      float boot=(1.-smoothstep(.11,.18,rest.y))*plain;
      vec2 grainUv=vec2(rest.z+rest.x*.69,rest.y-rest.x*.51);
      vec3 grain=texture2D(weaveMap,grainUv*18.).rgb-.5;
      float leather=max(glove,boot);
      diffuseColor.rgb *= 1.+leather*(grain.b*.49+.14);
      roughnessFactor = mix(roughnessFactor,.67+grain.r*.15,leather);
      if(vFinish > 5.5 && vFinish < 7.5){
        float stitch=abs(fract(rest.z*188.)-.5);
        diffuseColor.rgb*=1.+.32*grain.b+.18*(1.-smoothstep(.04,.22,stitch));
      }
      // Matte, lightly abraded shell and retroreflective tape. The tape
      // reacts to the incident light rather than glowing in the dark.
      float shell = part.b*smoothstep(1.59,1.65,rest.y)*(1.-step(1.5,vFinish));
      float tape = smoothstep(.57,.76,dot(diffuseColor.rgb,vec3(.25,.63,.12))) *
         (1.-step(1.5,vFinish))*plain*step(1.14,rest.y);
      roughnessFactor = mix(roughnessFactor,.48+.13*grain.r,shell);
      roughnessFactor = mix(roughnessFactor,.31+.09*thread.g,tape);
      diffuseColor.rgb *= 1. + shell*.11*grain.b + tape*.18*thread.b;
      if (lens > .5) { float k = fract(vKind.w), ex = side - .0315, ey = rest.y - 1.601; vec3 skin = palette[int(vWear.w + .5)];
        if (k < .36) {
          // Painted face behind transparent goggles. Correlated lids with
          // person-specific blink cadence and short, held eye movements.
          float t=time+vDirt*51.+k*8.;
          float beat=mod(t,3.3+2.*k);
          float blink=smoothstep(.01,.085,beat)*(1.-smoothstep(.09,.215,beat));
          float glance=sin(floor(t*.61)*13.31+k*4.);
          glance=mix(sin((floor(t*.61)-1.)*13.31+k*4.),glance,smoothstep(0.,.052,fract(t*.61)));
          vec2 e=vec2(ex,ey-.0012+ex*.082);
          vec2 pupil=e-vec2(.0023*glance*sign(rest.x),.0008);
          float orbit=length(e/vec2(.022,.014));
          vec3 c=skin*(.76-.43*exp(-orbit*orbit));
          float brow=abs(e.y-.014+e.x*e.x*10.);
          c*=1.-.69*(1.-smoothstep(.0015,.004,brow))*(1.-smoothstep(.016,.024,abs(e.x)));
          float curve=max(0.,1.-e.x*e.x*5800.);
          float top=.0049*curve*(1.-blink)-.0028*blink;
          float bottom=-.0029*curve;
          float lid=smoothstep(bottom-.00055,bottom+.00032,e.y)*(1.-smoothstep(top-.00032,top+.00055,e.y))*(1.-blink);
          lid*=smoothstep(0.,.17,curve);
          float r=length(pupil);
          vec3 iris=mix(vec3(.021,.014,.01),vec3(.17,.083,.038),smoothstep(.002,.004,r));
          iris*=1.-.78*smoothstep(.0037,.005,r);
          iris+=vec3(.6)*(1.-smoothstep(.00025,.00085,length(pupil-vec2(.0014*sign(rest.x),.0018))));
          vec3 eye=mix(iris,vec3(.40,.35,.30),smoothstep(.0045,.0052,r));
          c=mix(c,eye,lid);
          c*=1.-.7*(1.-smoothstep(.0004,.0014,abs(e.y-top)))*smoothstep(.0,.32,curve);
          diffuseColor.rgb=c*(.93-.31*smoothstep(.052,.086,side)); }
        else if (k < .50) diffuseColor.rgb = mix(vec3(.20, .085, .012), vec3(.08, .03, .008), smoothstep(1.575, 1.63, rest.y)); }`)
      .replace('#include <normal_fragment_maps>', relief ? `vec3 mapN = texture2D(normalMap, vNormalMapUv).xyz * 2. - 1.; mapN.xy *= normalScale; mapN.xy += (thread.xy * 2. - 1.) * .34 * cloth; mapN.xy += grain.xy * (.29 * leather + .065*shell); if (vFinish < 1.5) normal = normalize(tbn * mapN);
      // Folds in bind space. Derive the perturbed surface from neighbouring
      // fragments so that the ridges follow the leg and sleeve during posing.
      float sleeve = smoothstep(.23,.34,side)*(1.-smoothstep(.39,.44,side))*part.r;
      float trouser = (1.-smoothstep(.23,.29,side))*smoothstep(.18,.29,rest.y)*(1.-smoothstep(.67,.84,rest.y));
      float phase = 104.*rest.y + 24.*rest.z + 2.3*sin(41.*rest.x+rest.y*9.);
      float fold = sin(phase) + .31*sin(phase*2.21+rest.z*27.);
      float fade = 1. - smoothstep(.45,2.1,fwidth(phase));
      float height = fold * .0019 * (trouser+sleeve);
      vec3 dx = dFdx(-vViewPosition), dy = dFdy(-vViewPosition);
      vec3 rx = cross(dy,normal), ry = cross(normal,dx);
      float det = dot(dx,rx);
      vec3 grad = dFdx(height)*rx + dFdy(height)*ry;
      normal = normalize(normal - fade*sign(det)*grad/max(abs(det),1e-10));
      diffuseColor.rgb *= 1. + fade*(trouser+sleeve)*fold*.09;` : '#include <normal_fragment_maps>')
      .replace('#include <opaque_fragment>', `
      // A curved visor reflects a moving sky/deck boundary. Use incident
      // lighting for brightness so a night watch never carries a luminous visor.
      if (lens > .01) {
        vec3 V = normalize(vViewPosition);
        vec3 R = inverseTransformDirection(reflect(-V,normal),viewMatrix);
        float h = R.y + (rest.y - 1.602) * 8. - .085;
        float edge = pow(1. - clamp(dot(V,normal),0.,1.),3.);
        float lightLevel = clamp(dot(irradiance,vec3(.10,.20,.05)),0.,1.);
        vec3 horizon = mix(vec3(.012,.016,.021),vec3(.12,.21,.3),smoothstep(-.07,.11,h));
        horizon += vec3(.5,.36,.21)*exp(-abs(h)*11.);
        outgoingLight += horizon * lens * mix(.23,1.,step(.36,fract(vKind.w))) * lightLevel * (.35 + edge + .18*step(.5,fract(vKind.w)));
      }
      outgoingLight += tape * .22 * reflectedLight.directDiffuse;
      #include <opaque_fragment>`)
      .replace('#include <aomap_fragment>', `reflectedLight.indirectDiffuse *= surf.r; reflectedLight.indirectSpecular *= surf.r; reflectedLight.directDiffuse *= mix(1., surf.r, .35);`)
  }
  return material }
  return paint
}

// How loose the edge of the vest is, for the wind in the shader, as a fraction above the finish 1.
// The vest is one piece of its own in the two finer levels.
function loosen({ attributes: { position: p, gear }, index }) {
  const up = Int32Array.from({ length: p.count }, (_, i) => i), first = new Map(), root = i => { while (up[i] !== i) i = up[i] = up[up[i]]; return i }
  for (let i = 0; i < p.count; i++) { const k = [p.getX(i), p.getY(i), p.getZ(i)].map(x => Math.round(x * 2e4)).join(); if (first.has(k)) up[i] = first.get(k); else first.set(k, i) }
  for (let i = 0; i < index.count; i += 3) for (const j of [1, 2]) up[root(index.getX(i + j))] = root(index.getX(i))
  const parts = new Map()
  for (let i = 0; i < p.count; i++) { const r = root(i), q = parts.get(r) ?? parts.set(r, { list: [], low: 9, high: 0, wide: 0 }).get(r), y = p.getY(i); q.list.push(i); q.low = Math.min(q.low, y); q.high = Math.max(q.high, y); q.wide = Math.max(q.wide, Math.abs(p.getX(i))) }
  const vest = [...parts.values()].filter(q => gear.getX(q.list[0]) < .5 && q.low > .88 && q.low < .94 && q.high > 1.44 && q.wide > .18 && q.wide < .22)
  if (vest.length !== 1) return
  for (const i of vest[0].list) gear.setY(i, 1 + .4 * hem(p.getY(i)))
}

export function crewGeometry(model, k, id, straps = false) {
  let mesh; model.traverse(o => { if (o.isMesh && o.name.startsWith('Crew_' + k)) mesh = o })
  let g = mesh.geometry.clone()
  g.setAttribute('joint', new T.Float32BufferAttribute(Float32Array.from(g.attributes.skinIndex.array), 4)); g.setAttribute('share', g.attributes.skinWeight); g.setAttribute('gear', g.attributes.uv1.clone()); for (const k of ['skinIndex', 'skinWeight', 'uv1']) g.deleteAttribute(k)
  if (k !== 'Far') loosen(g)
  if (k === 'Near') g = fitKit(g, id, straps)
  return g
}

/** files: { model: glTF object, motion: ArrayBuffer, info: motion JSON, color, normal, surface, tint: images }
 *  straps: ArrayBuffer of Crew-Straps.bin, or nothing for people without them. */
export function createCrew(files, max = 64) {
  const { info } = files, rig = createRig(info, files.motion, max), uniforms = { time: { value: 0 }, wind: { value: .5 }, glow: { value: 0 } }
  const motion = new T.DataTexture(rig.out, rig.bones * 3, max, T.RGBAFormat, T.FloatType); motion.needsUpdate = true
  // Two texels for a person: the wind they feel, and how far their straps are turned.
  const air = new Float32Array(max * 8), breath = new T.DataTexture(air, 2, max, T.RGBAFormat, T.FloatType); breath.needsUpdate = true
  const shared = { motion: { value: motion }, air: { value: breath }, straps: { value: files.straps ? 1 : 0 }, ...uniforms }
  const paint = crewPaint(files, shared)
  const material = paint(true), plain = paint(false)       // the far level has one colour per triangle and no relief
  const depth = new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking, side: T.DoubleSide })
  depth.onBeforeCompile = s => {
    Object.assign(s.uniforms, shared)
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + HEAD).replace('#include <beginnormal_vertex>', '').replace('#include <begin_vertex>', 'mat4 poseM = pose(); vWear = wear; vKind = kind; vRest = position;\n' + POSITION)
  }
  const group = new T.Group(); group.name = 'Crew'
  const levels = ['Near', 'Mid', 'Far'].map(k => {
    const g = crewGeometry(files.model, k, rig.id, true)
    const a = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    const m = new T.InstancedMesh(g, k === 'Far' ? plain : material, max); m.name = 'Crew_' + k; m.frustumCulled = false; m.count = 0; m.castShadow = m.receiveShadow = true; m.customDepthMaterial = depth; m.instanceMatrix.setUsage(T.DynamicDrawUsage)
    Object.assign(m.userData, { look: a('look'), wear: a('wear'), kind: a('kind'), tris: g.index.count / 3 }); group.add(m); return m
  })
  rig.bindSoles(levels[0].geometry)
  const hang = files.straps && createStraps(info, files.straps, STRAPS.map(s => sewn(levels[0].geometry.attributes, s.at)))
  const wand = (() => {
    const parts = ['l', 'r'].map(k => { const [at, up] = info.grip[k], g = new T.CapsuleGeometry(.021, .30, 4, 10).translate(0, .19, 0), h = new T.CylinderGeometry(.017, .017, .13, 10).translate(0, -.01, 0), out = []
      const collar = new T.CylinderGeometry(.023,.022,.018,16).translate(0,.052,0)
      const cap = new T.CylinderGeometry(.02,.02,.012,16).translate(0,-.075,0)
      const rings = Array.from({length:7},(_,i)=>[new T.CylinderGeometry(.0185,.0185,.003,12).translate(0,-.06+i*.015,0),-1])
      for (const [q, lit] of [[g, 1], [h, 0],[cap,-1],[collar,-1],...rings]) { const n = q.toNonIndexed().applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(...up).normalize())).translate(...at), c = n.attributes.position.count; out.push([n, new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : info.bones.indexOf('hand_' + k))), new Float32Array(c * 4).map((_, i) => (i % 4 ? 0 : 1)), new Float32Array(c).fill(lit)]) } return out }).flat()
    const g = new T.BufferGeometry(), join = (f, n) => { const a = new Float32Array(parts.reduce((s, p) => s + f(p).length, 0)); let o = 0; for (const p of parts) { a.set(f(p), o); o += f(p).length } return new T.BufferAttribute(a, n) }
    g.setAttribute('position', join(p => p[0].attributes.position.array, 3)); g.setAttribute('normal', join(p => p[0].attributes.normal.array, 3)); g.setAttribute('joint', join(p => p[1], 4)); g.setAttribute('share', join(p => p[2], 4)); g.setAttribute('lit', join(p => p[3], 1))
    const attr = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    const m = new T.MeshBasicMaterial(); m.onBeforeCompile = s => { Object.assign(s.uniforms, shared, { glow: uniforms.glow }); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lit; varying float vLit;\n' + HEAD).replace('#include <begin_vertex>', 'mat4 poseM = pose(); vLit = lit; vec3 transformed = (poseM * vec4(position, 1.)).xyz;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit; uniform float glow;').replace('#include <color_fragment>', 'diffuseColor.rgb = vLit > .5 ? mix(vec3(.75, .42, .10), vec3(2.6, .82, .07), glow) : vLit < -.5 ? vec3(.12,.11,.09) : vec3(.02);') }
    const w = new T.InstancedMesh(g, m, max); w.name = 'Crew_Wands'; w.frustumCulled = false; w.count = 0; w.instanceMatrix.setUsage(T.DynamicDrawUsage); Object.assign(w.userData, { look: attr('look'), wear: attr('wear'), kind: attr('kind') }); group.add(w); return w
  })()
  // Shadows of people, laid flat on the deck along the sun. One draw call. The shadow map of a
  // whole ship is too coarse for a person and would have to be drawn again in every frame.
  const ground = { sunDir: { value: new T.Vector3(0, 1, 0) }, plane: { value: new T.Vector3() } }, LIFT = .002
  const shade = (() => {
    const g = levels[2].geometry.clone(), m = new T.ShadowMaterial({ opacity: .5, side: T.DoubleSide, transparent: true, depthWrite: true, depthFunc: T.LessDepth }), attr = n => { const b = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); b.setUsage(T.DynamicDrawUsage); g.setAttribute(n, b); return b }
    m.onBeforeCompile = s => { Object.assign(s.uniforms, shared, ground)
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec3 sunDir;\n' + HEAD).replace('#include <beginnormal_vertex>', 'mat4 poseM = pose(); vWear = wear; vKind = kind; vRest = position; vec3 objectNormal = vec3(0., 1., 0.);').replace('#include <begin_vertex>', POSITION)
        .replace('#include <project_vertex>', `vec4 flatP = instanceMatrix * vec4(transformed, 1.); flatP.xyz -= sunDir * ((flatP.y - ${LIFT}) / sunDir.y); vec4 mvPosition = modelViewMatrix * flatP; gl_Position = projectionMatrix * mvPosition;`).replace('#include <worldpos_vertex>', 'vec4 worldPosition = modelMatrix * flatP;')
      // Every triangle gets the same depth in a pixel, so overlaps are not darkened twice.
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 plane;').replace('void main() {', 'void main() {\n gl_FragDepth = dot(plane, vec3(gl_FragCoord.xy, 1.));').replace('( 1.0 - getShadowMask() )', 'getShadowMask()') }
    const o = new T.InstancedMesh(g, m, max); o.name = 'Crew_Shade'; o.frustumCulled = false; o.count = 0; o.receiveShadow = true; o.renderOrder = 1; o.visible = false; o.instanceMatrix.setUsage(T.DynamicDrawUsage); Object.assign(o.userData, { look: attr('look'), wear: attr('wear'), kind: attr('kind') }); group.add(o); return o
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
  /** Add a person. Everything that varies between people comes from the seed. */
  function add({ x = 0, y = 0, z = 0, heading = 0, jersey = 'yellow', coat = jersey, helmet = jersey, label = '', wands = false, seed = people.length, gear }) {
    const r = n => { const s = Math.sin((seed + 1) * 12.9898 + n * 78.233) * 43758.5453; return s - Math.floor(s) }
    const p = { at: new T.Vector3(x, y, z), heading, seed, clip: 'idle', clipB: null, mix: 0, time: 0, timeB: 0, over: null, steps: null, yaw: 0, pitch: 0, tall: .95 + .1 * r(1), wide: .96 + .1 * r(2), pace: .92 + .16 * r(3), phase: r(4) * 20, skin: Math.floor(r(5) * SKIN.length), level: null, r }
    p.wear = (a, b = a, c = a) => { p.colors = [KEYS.indexOf(a), KEYS.indexOf(b), KEYS.indexOf(c), KEYS.length + p.skin]; return p }
    p.kind = [r(7) * 2 - 1, r(8) * r(8) * 1.2 - .25, (r(10) < .5 ? 2 : 0) + (r(11) < .3 ? 4 : 0), Math.max(0, LABELS.indexOf(label)) + .02 + .96 * r(14)]; p.dirt = r(12); p.wands = wands
    // Who carries what, by job
    const some = { gaiter: .42, mic: jersey === 'yellow' ? 1 : jersey === 'white' ? .4 : .08, chain: { blue: .55, brown: .5 }[jersey] || 0, pouch: { green: .5, brown: .35, red: .3 }[jersey] || 0, torch: .4 }
    p.gear = gear ?? Object.keys(GEAR).reduce((a, k, i) => a + (r(20 + (k === 'radio' ? 1 : i)) < (some[k] ?? some.mic) ? GEAR[k] : 0), 0)
    p.wear(r(13) < .16 && jersey !== 'yellow' ? 'black' : jersey, coat, helmet); people.push(p); return p   // some wear a dark jacket under the coat
  }
  /** Fill the draw lists. pixels is the drawn height of the picture. */
  function update(time, camera, pixels, force, coverage) {
    uniforms.time.value = time; levels.forEach(l => (l.count = 0)); wand.count = shade.count = 0; group.worldToLocal(eye.setFromMatrixPosition(camera.matrixWorld))
    const k = pixels / (2 * Math.tan(T.MathUtils.degToRad(camera.fov) / 2))
    people.forEach((p, row) => {
      const size = 1.8 * k / Math.max(.4, eye.distanceTo(p.at)), n = force ?? (size > 260 || coverage?.includes(group, p.at, 2, 1) ? 0 : size > 95 ? 1 : 2), l = levels[n], i = l.count++, u = l.userData; p.level = n; p.slot = i
      l.setMatrixAt(i, M.compose(p.at, Q.setFromAxisAngle(UP, p.heading), S.set(p.wide, p.tall, p.wide)))
      rig.solve(row, p)
      // Nothing of this can be seen on the far level.
      const o = row * 8, w = n < 2 && p.air
      air[o] = air[o + 1] = air[o + 2] = 0
      if (w) { const c = Math.cos(p.heading), s = Math.sin(p.heading); air[o] = w.x * c - w.z * s; air[o + 1] = w.x * s + w.z * c; air[o + 2] = w.shake }
      if (hang && !n && shared.straps.value) hang(rig, row, p, air[o], air[o + 1], air, o + 4)
      u.look.setXYZW(i, row, p.r(6), p.dirt, p.gear); u.wear.setXYZW(i, ...p.colors); u.kind.setXYZW(i, p.kind[0], p.kind[1], p.kind[2], p.kind[3])
    })
    motion.needsUpdate = breath.needsUpdate = true
    for (const p of people) if (p.wands) { const l = levels[p.level], i = p.slot, j = wand.count++; l.getMatrixAt(i, M); wand.setMatrixAt(j, M); for (const a of ['look']) wand.userData[a].array.set(l.userData[a].array.subarray(i * 4, i * 4 + 4), j * 4) }
    for (const p of people) { const l = levels[p.level], i = p.slot, j = shade.count++; l.getMatrixAt(i, M); shade.setMatrixAt(j, M); for (const a of ['look', 'kind']) shade.userData[a].array.set(l.userData[a].array.subarray(i * 4, i * 4 + 4), j * 4) }
    shade.instanceMatrix.needsUpdate = true; for (const a of ['look', 'kind']) shade.userData[a].needsUpdate = true
    for (const l of [...levels, wand]) { l.visible = l.count > 0; if (!l.count) continue; l.instanceMatrix.needsUpdate = true; for (const a of ['look', 'wear', 'kind']) l.userData[a].needsUpdate = true }
  }
  return { group, people, add, clear: () => (people.length = 0), update, levels, info, rig, wind: uniforms.wind, straps: shared.straps, air, glow: uniforms.glow, cast, wand, shade, material }
}
