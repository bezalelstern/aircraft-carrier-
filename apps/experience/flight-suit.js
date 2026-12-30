import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

// One atlas for the log sheet, woven straps and a flat white swatch.
function gearMap() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const c = canvas.getContext('2d')
  c.fillStyle = '#fff'
  c.fillRect(0, 0, 512, 512)
  c.fillStyle = '#cecbb5'
  c.fillRect(0, 0, 352, 512)
  c.fillStyle = '#364649'
  c.fillRect(14, 34, 324, 36)
  c.fillStyle = '#e1deca'
  c.font = 'bold 22px monospace'
  c.fillText('CVN 78    FLIGHT LOG', 27, 60)
  c.fillStyle = '#434e4e'
  c.font = 'bold 14px monospace'
  c.fillText('TIME    FLT    REMARKS', 20, 99)
  for (let x of [14, 74, 132, 336]) c.fillRect(x, 78, 2, 408)
  for (let y = 78; y <= 486; y += 34) c.fillRect(14, y, 324, 2)
  c.fillStyle = '#9b502b'
  c.fillRect(14, 110, 324, 4)
  c.font = 'italic 20px cursive'
  c.fillStyle = '#354769'
  for (const [i, line] of ['09:15   201     Check in', '09:32   202     Clear', '10:10   204     Overcast'].entries()) {
    c.fillText(line, 18, 138 + i*34, 310)
  }
  c.fillStyle = '#565941'
  c.fillRect(368, 0, 128, 512)
  for (let y = 0; y < 512; y += 4) {
    c.fillStyle = '#22281e36'
    c.fillRect(368, y, 128, 2)
    for (const x of [379, 483]) {
      c.fillStyle = '#1a1d18'
      c.fillRect(x-3, y, 7, 4)
      c.fillStyle = '#8f885d'
      if (y % 16) c.fillRect(x, y, 2, 4)
    }
  }
  for (let x = 369; x < 496; x += 3) {
    c.fillStyle = '#16191328'
    c.fillRect(x, 0, 1, 512)
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

// Local millimetres, with +Z out of the fabric. Only the seated pilot uses this fit.
function seatGear(body, harness) {
  const pieces = []
  function add(g, tint, uv) {
    if (g.index) g = g.toNonIndexed()
    const color = new T.Color(tint)
    const tex = g.attributes.uv
    const rgb = new Float32Array(tex.count * 3)
    for (let i = 0; i < tex.count; i++) {
      color.toArray(rgb, i*3)
      if (uv) tex.setXY(i, (uv[0] + tex.getX(i)*uv[1])/512, tex.getY(i))
      else tex.setXY(i, .984, .5)
    }
    g.setAttribute('color', new T.BufferAttribute(rgb, 3))
    pieces.push(g)
  }
  function box(x, y, z, w, h, depth, color, radius = 1) {
    add(new RoundedBoxGeometry(w, h, depth, 1, radius).translate(x, y, z), color)
  }
  function pin(x, y, z, radius, color) {
    add(new T.CylinderGeometry(radius, radius, 1, 12).rotateX(Math.PI/2).translate(x,y,z), color)
  }
  const web = 0x37392b, black = 0x1c201e, steel = 0x777a72
  // Kneeboard, paper stack, pencil and clip.
  box(0, 0, 0, 116, 164, 12, web, 5)
  box(0, 0, 6, 111, 158, 4, black, 2)
  box(5, -2, 8, 93, 137, 2, 0x918c77)
  add(new T.PlaneGeometry(92, 136).translate(5, -2, 9.2), 0xffffff, [2,347])
  box(5, 69, 10, 48, 14, 4, steel, 2)
  box(5, 63, 11, 49, 4, 3, black)
  for (const x of [-12,22]) pin(x, 71, 12, 2, black)
  box(-48, 0, 11, 7, 126, 7, 0xa47b38, 3)
  box(-48, 59, 11, 8, 10, 8, steel, 2)
  for (const y of [-38,38]) box(-48,y,14,14,18,5,web,2)
  for (const g of pieces) {
    g.rotateX(-Math.PI/2).rotateY(-Math.PI/2).rotateZ(-.104).rotateY(.13).translate(6718,2535,-96)
  }

  // Zipper slider with a folded pull tab.
  const slider = pieces.length
  box(0, 0, 0, 10, 13, 5, 0x6c6850, 2)
  box(0, -13, 3, 8, 22, 3, 0x383825)
  box(0, -2, 4, 4, 10, 4, steel)
  box(0, -22, 4, 9, 4, 3, 0x625d44)
  for (let i = slider; i < pieces.length; i++) {
    pieces[i].rotateZ(.24).rotateY(Math.PI/2).rotateZ(.45).translate(6563,2778,0)
  }

  // Follow the two C01 shoulder straps. Leave a gap behind the adjuster bar.
  if (harness) for (const side of [-1, 1]) {
    const strap = new T.BoxGeometry(46, 365, 10, 10, 48, 1)
    const { position, uv } = strap.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i), y = position.getY(i)
      const rise = Math.max(0, y+115)
      const shoulder = Math.max(0, y-32)
      const bend = .00108*rise*rise + .00225*shoulder*shoulder
      const roll = x*x*.009
      position.setXYZ(i, x, y, position.getZ(i) + 24 - bend - roll - .004*Math.max(0,-y-119)**2)
      uv.setXY(i, x/46+.5, y/365+.5)
    }
    strap.computeVertexNormals()
    add(strap.rotateY(Math.PI/2).translate(6575,2740,side*81), 0xffffff, [369,125])
    const start = pieces.length
    box(0, 0, 0, 52, 60, 7, black, 3)
    for (const sign of [-1,1]) {
      box(sign*23, 0, 5, 7, 56, 9, steel, 3)
      box(0, sign*25, 5, 47, 7, 9, steel, 3)
      pin(sign*22, -16, 10, 2.6, 0x444943)
    }
    box(0, 21, 10, 31, 3, 3, 0x282d27)
    box(0, 26, 10, 32, 5, 3, 0x43443e)
    for (const x of [-18,18]) pin(x, 25, 10, 2.2, black)
    for (const x of [-10,-5,0,5,10]) box(x, 27, 12, 1, 4, 1, 0x24241e, .3)
    box(0, 3, 7, 41, 12, 9, 0x52554e, 4)
    box(0, -28, 9, 35, 52, 6, web, 2)
    add(new T.PlaneGeometry(34,50).translate(0,-28,12.2),0xffffff,[369,125])
    box(0, -44, 13, 43, 12, 5, black, 2)
    for (let i = start; i < pieces.length; i++) {
      pieces[i].rotateY(Math.PI/2).rotateZ(.44).translate(6582,2774,side*81)
    }
  }
  const mesh = new T.Mesh(mergeGeometries(pieces), new T.MeshStandardMaterial({
    vertexColors: true, map: gearMap(), roughness: .71
  }))
  mesh.name = 'FrontSeatGear'
  mesh.scale.setScalar(.001)
  mesh.layers.mask = body.layers.mask
  mesh.visible = false
  body.add(mesh)
  return mesh
}

// Keep the C01 maps and lighting. Bind coordinates follow the posed hand.
export function flightSuit(root) {
  const body = root.getObjectByName('PilotBody')
  if (!body?.geometry.attributes.seatedRest) return () => {}
  const harness = root.getObjectByName('Harness')
  const gear = seatGear(body, harness)
  let wasVisible
  const original = body.material
  const suit = original.clone()
  suit.name = 'Front seat flight suit'
  // The floodlights are in it already, through the material of the body below. A second time breaks
  // the shader: the pilot's body disappeared and the picture stood still about a second after entering.
  suit.userData.adopted = true
  suit.customProgramCacheKey = () => original.customProgramCacheKey() + '-front-suit'
  suit.onBeforeCompile = (shader, renderer) => {
    original.onBeforeCompile(shader, renderer)
    shader.fragmentShader = shader.fragmentShader.replace('#include <lights_physical_fragment>', `
      float sx = abs(vRest.x), sy = vRest.y, sz = vRest.z;
      float along = sx + .39*sz;
      float pleat = 176.*along + 2.*sin(61.*sy);
      float clothFold = sin(pleat) * (1.-smoothstep(.6,2.5,fwidth(pleat)));
      float knee = max(abs(sx-.116)-.065,abs(sy-.615)-.105);
      float aaSuit = max(.0004,fwidth(knee));
      float edgeSuit = 1.-smoothstep(.001,.001+aaSuit,abs(knee));
      float grainSuit = texture2D(weaveMap,vec2(sz+sx*.6,sy-sx*.45)*15.).b-.5;
      float joint = sz + .004*sin(88.*sx);
      float jointWidth = max(.00035,fwidth(joint));
      float crease = min(abs(joint-.285),abs(joint-.318));
      float piping = 1.-smoothstep(.0006,.0006+jointWidth,abs(joint-.268));
      // Use the same rest coordinates for cloth relief and colour.
      float lap = smoothstep(.24,.39,sy)*(1.-smoothstep(.84,.93,sy));
      float armCloth = smoothstep(.24,.30,sx)*(1.-smoothstep(.16,.22,sz));
      float bendPhase = 118.*sy + 5.*sin(sx*29.+sy*14.) + 1.5*sin(67.*sz+26.*sy);
      float wrinkle = sin(bendPhase) + .32*sin(1.81*bendPhase + 3.*sx);
      float kneeFold = wrinkle*(.42+.58*smoothstep(.025,.075,abs(sx-.114)));
      float zip = abs(vRest.x + .0008*sin(77.*sy));
      float zipAA = max(.0003, fwidth(zip));
      float track = 1.-smoothstep(.002,.003+zipAA,zip);
      float teeth = smoothstep(-.3,.3,sin(sy*1800.+sign(vRest.x)*1.57));
      float arm = smoothstep(.368,.403,sx)*smoothstep(.182,.225,sz);
      float chest = smoothstep(.91,1.,sy)*(1.-smoothstep(1.37,1.42,sy))*(1.-smoothstep(.19,.24,sx));
      float fabric = lap*(1.-smoothstep(.206,.24,sx));
      float seam = 1.-smoothstep(.0004,.0035+aaSuit,abs(knee+.0025));
      float relief = fabric*(.0012*kneeFold+.0013*seam) + armCloth*.00145*clothFold;
      relief += chest*(.00084*wrinkle+.0014*track) - arm*.00085*(1.-smoothstep(.0,.004,crease));
      relief += .00012*grainSuit;
      // Screen space height gradient on the posed mesh.
      vec3 px = -dFdx(vViewPosition), py = -dFdy(vViewPosition);
      vec3 crossX = cross(py,normal), crossY = cross(normal,px);
      float area = dot(px,crossX);
      vec3 slope = crossX*dFdx(relief) + crossY*dFdy(relief);
      if (vFinish<1.5) normal = normalize(normal - slope*sign(area)/max(abs(area),1e-9));
      if (vFinish < 1.5 && chest>0.) {
        vec3 vest = vec3(.077,.085,.047)*(.76+.47*surf.r+.32*grainSuit+.12*wrinkle);
        vest *= .46+.54*smoothstep(.005,.011,zip);
        vest += vec3(.063,.060,.044)*track*(.55+.45*teeth);
        float binding = 1.-smoothstep(.001,.002+zipAA,abs(zip-.012));
        vest *= 1.-.44*binding;
        float shade = abs(sx-.081);
        vest *= .62+.38*smoothstep(.021,.036,shade);
        diffuseColor.rgb = mix(diffuseColor.rgb,vest,chest);
      }
      if (vFinish < 1.5 && sy>.22 && sy<.92 && sx<.24) {
        vec3 twill = vec3(.073,.093,.061) * (.74 + .52*surf.r + .37*grainSuit + .14*kneeFold);
        twill *= 1.-.23*(1.-smoothstep(-aaSuit,aaSuit,knee))-.49*edgeSuit;
        float topstitch = 1.-smoothstep(.00045,.00045+aaSuit,abs(knee+.004));
        twill += vec3(.085,.081,.052)*topstitch*step(.32,fract((sy+sx)*160.));
        float belt = abs(abs(sy-.65)-.049);
        if (vRest.x>0.) twill *= .32+.68*smoothstep(.011,.014,belt);
        diffuseColor.rgb = mix(diffuseColor.rgb,twill,.9);
      }
      if (sx>.24 && vFinish<1.5) {
        vec3 sage = vec3(.085,.107,.069) * (.78+.52*surf.r+.17*clothFold+.4*grainSuit);
        vec3 hide = vec3(.042,.038,.032)*(.56+.69*surf.r+.43*grainSuit);
        float pad = smoothstep(.219,.232,sz)*(1.-smoothstep(.265,.269,joint));
        hide = mix(hide,vec3(.082,.092,.061)*(.76+.4*surf.r+.38*grainSuit),pad);
        float welt = 1.-smoothstep(.0003,.0018+jointWidth,abs(joint-.263));
        hide *= 1.-.58*welt;
        hide *= .44+.56*smoothstep(.0004,.003+jointWidth,crease);
        hide += vec3(.094,.084,.052)*piping*step(.28,fract((sx+sy)*190.));
        diffuseColor.rgb = mix(mix(diffuseColor.rgb,sage,.79),hide,arm);
        roughnessFactor = mix(.92,.57+.19*pad+.18*grainSuit,arm);
      }
      if (vFinish>=5.5 && vFinish<7.5) {
        diffuseColor.rgb = vec3(.046,.049,.036)*(.84+.38*grainSuit);
        if (vFinish>6.5) diffuseColor.rgb *= .42;
      }
      #include <lights_physical_fragment>`)
  }
  return (inside) => {
    if (inside === gear.visible) return
    if (harness) {
      if (inside) wasVisible = harness.visible
      harness.visible = inside ? false : wasVisible
    }
    gear.visible = inside
    body.material = inside ? suit : original
  }
}
