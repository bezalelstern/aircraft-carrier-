// Local metres, +X forward. Bake each seated pose once. A seated crew member
// belongs to the vehicle, so never joins the deck walkers or their path planner.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = (...p) => new T.Vector3(...p)
const ink = 0x1a2126, web = 0x383c31, tape = 0xd8dcce, metal = 0x9b9f9d
const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: .69 })
cloth.userData.dry = true
const cache = new Map()
const sides = [-1, 1]

// The seat cushion is y=0. Sections are [height, fore/aft offset, depth radius, half width].
function figure({ driver = false, rear = false, distant = false, part = 'all' } = {}) {
  const suit = driver ? 0x215eb0 : 0x656c4c, vest = driver ? 0x174584 : 0x515740
  const pants = driver ? 0x544f48 : suit, helmet = driver ? 0x2160ac : 0xe4e1d3
  const parts = []
  function paint(g, tint) {
    g.deleteAttribute('uv')
    const a = g.attributes.position, colors = new Float32Array(a.count * 3)
    const color = new T.Color(tint)
    // A little ambient occlusion on the undersides of folds, straps and gear.
    for (let i = 0; i < a.count; i++) {
      const shade = .85 + .15*g.attributes.normal.getY(i)
      colors.set([color.r*shade, color.g*shade, color.b*shade], i*3)
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
    return g
  }
  function oval(c, p, x, y, z, n = 10) {
    return paint(new T.SphereGeometry(1, n, Math.ceil(n * .6)).scale(x, y, z).translate(...p), c)
  }
  function link(c, a, b, r, s = r, n = 8) {
    const d = V(...b).sub(V(...a)), mid = V(...a).lerp(V(...b), .5)
    const g = new T.CylinderGeometry(s, r, d.length(), n)
    return paint(g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.normalize())).translate(...mid), c)
  }
  function block(c, p, x, y, z, angle = 0) {
    paint(new T.BoxGeometry(x,y,z).rotateZ(angle).translate(...p), c)
  }
  function panels(c, rings, n = 12) {
    const vertices = [], indices = []
    for (const [y, x, depth, width] of rings) {
      const start = vertices.length / 3
      for (let i = 0; i < n; i++) {
        const a = 2 * Math.PI * i / n
        vertices.push(x + depth * Math.cos(a), y, width * Math.sin(a))
        if (start) {
          const j = start + i, k = start + (i + 1) % n
          indices.push(j - n, j, k, j - n, k, k - n)
        }
      }
    }
    const g = new T.BufferGeometry()
    g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
    g.setIndex(indices)
    g.computeVertexNormals()
    return paint(g, c)
  }

  const lean = driver ? .035 : -.097
  const head = driver ? .08 : -.115
  if (part !== 'head') {
    if (distant) {
      oval(vest, [lean, .48, 0], .147, .208, .216, 6)
    } else {
      panels(vest, [[.025, 0, .07, .13], [.12, 0, .134, .177], [.24, lean*.32, .122, .16],
        [.45, lean*.74, .152, .185], [.545, lean, .127, .195], [.61, lean, .085, .096], [.62, lean, 0, 0]])
      oval(pants, [0, .115, 0], .14, .124, .174)
      link(ink, [lean, .565, 0], [head, .72, 0], .088, .065)
      oval(web, [lean, .594, 0], .107, .046, .125)
      // The zip and belt follow the tilt of the chest.
      link(ink, [.138,.16,0], [.13+lean*.32,.25,0], .009)
      link(ink, [.13+lean*.32,.25,0], [.156+lean*.74,.45,0], .009)
      link(ink, [.156+lean*.74,.45,0], [.125+lean,.55,0], .009)
      block(metal, [.156+lean*.74,.455,0], .022,.031,.014)
      block(ink, [.12,.16,0], .049,.061,.28)
      block(metal, [.148,.16,0], .014,.048,.067)
      for (const s of sides) {
        const knee = [driver ? .357 : .42, driver ? .072 : .092, s*.119]
        const ankle = [driver ? .388 : .478, driver ? -.242 : -.19, s*.13]
        link(pants, [0, .116, s*.084], knee, .104, .079)
        oval(pants, knee, .083, .079, .079, 8)
        link(pants, knee, ankle, .078, .052)
        oval(ink, [ankle[0]+.046, ankle[1]-.031, s*.13], .117, .062, .057, 8)
        const shoulder = [lean, .521, s*.184], elbow = [.012, driver ? .334 : .276, s*.229]
        // Q01 rim is centred on (.05, .94, -.48). G08 has a centre stick and left throttle.
        const grip = driver ? [.341, .353, s*.18] : s === 1 ? [.38, rear ? .096 : .206, 0] : [.28, .302, -.27]
        const cuff = V(...elbow).lerp(V(...grip), .76).toArray()
        oval(suit, shoulder, .094, .091, .074)
        link(suit, shoulder, elbow, .077, .061)
        oval(suit, elbow, .066, .064, .062, 8)
        link(suit, elbow, cuff, .065, .043)
        link(ink, cuff, grip, .05, .033)
        oval(ink, grip, .049, .048, .038, 8)
        for (let i = -1; i <= 2; i++) {
          oval(0x353939, [grip[0]+.034, grip[1]+i*.016-.008, grip[2]], .019, .011, .032, 6)
        }
        oval(ink, [grip[0]-.01, grip[1]+.024, grip[2]-s*.028], .038, .02, .019, 6)
        // Shoulder webbing, flotation collar, reflective tabs and clasps.
        const buckle = [lean*.74+.145, .441, s*.079]
        link(web, [lean,.599,s*.111], [lean+.117,.539,s*.092], .036)
        link(driver ? tape : 0x898a70, [lean+.117,.539,s*.092], buckle, .032)
        link(driver ? 0x102c52 : web, buckle, [.117,.164,s*.072], .026)
        block(ink, buckle, .044,.065,.073)
        block(metal, [buckle[0]+.023,.441,buckle[2]], .013,.046,.056)
        block(web, [buckle[0]+.031,.441,buckle[2]], .009,.025,.041)
        oval(driver ? 0x224e94 : 0x777c61, [lean+.032,.553,s*.132], .124,.057,.046)
        // Upper sleeve patch and a seam at the glove.
        oval(ink, [lean+.013,.495,s*.254], .047,.049,.014)
        oval(driver ? tape : 0xc5984c, [lean+.013,.495,s*.264], .037,.039,.007)
        block(driver ? 0x224e94 : ink, [lean+.013,.495,s*.271], .059,.014,.004)
        link(vest, V(...elbow).lerp(V(...grip),.63).toArray(), cuff, .051,.05)
        if (driver) {
          const band = t => V(...shoulder).lerp(V(...elbow), t).toArray()
          link(tape, band(.52), band(.68), .073,.071)
        }
      }
      if (driver) {
        for (const s of sides) block(tape, [.157,.301,.058*s], .02,.033,.098)
      }
    }
  }
  if (part !== 'body') {
    const first = parts.length
    // Model around the helmet centre. Turn the back-seater slightly to port.
    oval(driver ? 0x302726 : ink, [0,-.025,0], .106,.126,.093, distant ? 6 : 12)
    oval(helmet, [-.012,.032,0], .14,.136,.127, distant ? 8 : 18)
    if (!distant) oval(ink, [.079,.016,0], .078,.076,.128, 16)
    const visor = oval(ink, [.09,.014,0], .071,.063,.124, distant ? 6 : 16)
    const { position, color } = visor.attributes
    for (let i=0; i<position.count; i++) {
      const y = position.getY(i)
      const tint = new T.Color(y > .035 ? 0x385364 : y > .009 ? 0x172635 : 0x060c15)
      color.setXYZ(i, tint.r, tint.g, tint.b)
    }
    if (!distant) {
      for (const s of sides) {
        oval(ink, [-.005,-.025,s*.113], .067,.083,.029)
        oval(driver ? 0x2a527d : 0xaaa99b, [-.009,-.023,s*.129], .051,.063,.024)
        link(ink, [.078,.02,s*.117], [-.041,.029,s*.123], .014)
        link(metal, [.043,.022,s*.124], [.043,.022,s*.14], .011)
        // Follow the curved shell with a strip of reflective tape.
        const stripe = new T.SphereGeometry(1, 18, 2, 0, Math.PI, Math.PI/2 + s*.25 - .086, .172)
        stripe.rotateX(-Math.PI/2).scale(.142,.138,.129).translate(-.012,.032,0)
        paint(stripe, driver ? tape : rear ? 0xad3121 : 0x1f3967)
        oval(ink, [-.009,-.024,s*.152], .032,.037,.005)
        oval(metal, [-.009,-.024,s*.157], .012,.012,.003, 6)
        link(web, [.009,-.064,s*.098], [.096,-.114,s*.042], .012)
      }
      // Lower face protection and the pilot's oxygen hose.
      oval(driver ? 0x292f36 : 0x4b5146, [.089,-.077,0], .066,.077,.074)
      link(ink, [.126,-.042,-.046], [.126,-.042,.046], .017)
      if (!driver) {
        link(ink, [.128,-.087,0], [.168,-.089,0], .043, .034)
        const path = new T.CatmullRomCurve3([[.165,-.09,0],[.203,-.144,.008],[.206,-.248,.064],[.171,-.365,.14],[.083,-.434,.163]].map(p=>V(...p)))
        paint(new T.TubeGeometry(path, 16, .019, 7), ink)
        for (let i=1;i<15;i++) link(0x454c43, path.getPointAt(i/15).toArray(), path.getPointAt(i/15+.019).toArray(), .021)
      } else {
        link(ink, [.018,-.045,-.135], [.146,-.075,-.055], .006)
        oval(ink, [.147,-.075,-.05], .018,.013,.027, 8)
      }
    }
    for (let i=first;i<parts.length;i++) parts[i].rotateY(rear ? .25 : 0).translate(head, .747, 0)
  }
  const g = mergeGeometries(parts)
  return driver ? g.translate(-.30, .605, -.48) : g.translate(rear ? 4.952 : 6.46, rear ? 2.445 : 2.295, 0)
}

function geometry(key, build) {
  if (!cache.has(key)) cache.set(key, build())
  return cache.get(key)
}

export function driver() {
  const mesh = new T.Mesh(geometry('driver', () => figure({ driver: true })), cloth)
  mesh.name = 'TractorDriver'
  return mesh
}

export function parkedCrew(count, distant) {
  const g = geometry(distant ? 'far' : 'near', () => mergeGeometries(
    [false,true].map(rear => figure({ rear, distant }))))
  const mesh = new T.InstancedMesh(g, cloth, count)
  mesh.name = distant ? 'DistantAircrew' : 'ParkedAircrew'
  mesh.count = 0
  mesh.frustumCulled = false
  mesh.receiveShadow = true
  return mesh
}

export function board(jet) {
  // Split off only the pilot's head so the instruments and hands remain in view.
  function add(name, make) {
    const mesh = new T.Mesh(geometry(name, make), cloth)
    mesh.name = name
    mesh.receiveShadow = true
    jet.add(mesh)
    return mesh
  }
  add('PilotBody', () => figure({ part: 'body' }))
  add('WeaponsOfficer', () => figure({ rear: true }))
  const helmet = add('PilotHelmet', () => figure({ part: 'head' }))
  const eye = V(), seat = V(6.42, 3.05, 0)
  return camera => {
    helmet.visible = jet.worldToLocal(camera.getWorldPosition(eye)).distanceToSquared(seat) > .24 ** 2
  }
}
