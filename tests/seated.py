"""Occupants must follow their seats through batching, motion and view changes."""
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

dist = Path(__file__).resolve().parents[1] / 'Ocean/dist'
with sync_playwright() as play:
    browser = play.chromium.launch(executable_path=os.getenv('CHROMIUM'),
        args=['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--disable-dev-shm-usage'])
    page = browser.new_page(viewport={'width': 640, 'height': 360})
    page.set_default_timeout(int(os.getenv('TEST_TIMEOUT_MS', '240000')))
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)[:300]))
    page.on('console', lambda m: errors.append(m.text[:300]) if m.type == 'error' else None)
    page.goto((dist / 'Ford-Experience.html').as_uri() + '?qa')
    page.wait_for_function('!!window.flightQA')
    result = page.evaluate("""() => {
      const q = flightQA, { model, fleet, tractors, api, jet } = q.app
      const check = (ok, what) => { if (!ok) throw Error(what) }
      const parked = () => model.getObjectByName('ParkedDrivers')
      const n = tractors.list.length, t = tractors.list[0]
      const count = () => {
        const frame = shot(null, 4)
        const near = fleet.group.getObjectByName('ParkedAircrew')
        const far = fleet.group.getObjectByName('DistantAircrew')
        check(near.count + far.count === frame.jets.aircraft, 'missing or duplicate aircraft crew')
        check(near.count <= near.instanceMatrix.count && far.count <= far.instanceMatrix.count, 'overflow')
        return frame.jets.aircraft
      }
      const normal = count()
      check(parked().count === n, 'one driver per tractor')
      const geometry = parked().geometry
      check(tractors.copies(2).group.children.filter(o => o.geometry === geometry).length === 1, 'hangar copy')
      tractors.select(t.id)
      const free = api.gear.loose.get(t.id), seat = free.getObjectByName('TractorDriver')
      check(parked().count === n-1 && seat.geometry === geometry, 'release')
      tractors.put(t, { x:t.x+1, z:t.z-1, heading:t.heading+.2, dy:-.5 })
      free.updateWorldMatrix(true,true)
      check(seat.matrixWorld.equals(free.matrixWorld) && free.position.y === t.home.y-.5, 'moving driver')
      for (const other of tractors.list.slice(1,-1)) tractors.select(other.id)
      check(parked().count === 1 && parked().geometry.attributes.seatedRest, 'last parked driver')
      tractors.reset(true)
      check(parked().count === n && api.gear.loose.size === 0, 'reset')
      q.start('launch')
      const part = name => jet.root.getObjectByName(name)
      const signal = q.app.flight.solve('launch').sum.t0 - 4.0
      const body = part('PilotBody').geometry.attributes
      check(parked().material.map === part('PilotBody').material.map && body.seatedRest, 'C01 textures and bind data')
      function hands() {
        const h=[-Infinity,-Infinity]
        for (let i=0; i<body.position.count; i++) {
          const x=body.seatedRest.getX(i)
          if (Math.abs(x) > .445) {
            const side=x>0?0:1
            h[side]=Math.max(h[side],body.position.getY(i))
          }
        }
        return h
      }
      q.seek(signal-1.5)
      const idle=hands()
      q.seek(signal+.18)
      const raised=hands()
      check(raised[0]>3.08 && raised[0]-idle[0]>.35 && raised[1]===idle[1], 'left hand rises alone '+[idle,raised])
      check(part('PilotHelmet').rotation.z<-.22,'pilot nod')
      q.seek(signal+2)
      check(String(hands())===String(idle) && !part('PilotHelmet').rotation.z,'return to controls')
      q.seek(signal+.18)
      check(String(hands())===String(raised),'rewind')

      const exterior = ['PilotBody','F18F_Windshield','F18F_CanopyGlass'].map(part)
      const materials = exterior.map(o => o.material)
      const harness = part('Harness'), harnessVisible = harness.visible
      q.choose('pilot')
      check(count() === normal-1, 'replaced aircraft')
      check(!part('PilotHelmet').visible && part('PilotBody').visible && part('WeaponsOfficer').visible, 'cockpit view')
      const gear = part('FrontSeatGear')
      check(gear.visible && !harness.visible && gear.parent === exterior[0], 'front seat harness')
      check(gear.layers.mask === exterior[0].layers.mask, 'pilot gear layers')
      check(gear.geometry.attributes.position.count < 10000 * 3, 'pilot gear budget')
      const inside = exterior.map(o => o.material)
      check(inside.every((m,i) => m !== materials[i]), 'front seat materials')
      check(inside[0].map === materials[0].map, 'pilot map copied')
      check(inside[1] === inside[2] && !inside[1].depthWrite, 'shared glazing')
      const station = part('FrontStation'), hud = part('FlightHUD').material, screens = part('Avionics').material
      check(station.visible && !part('F18F_Cockpit').visible && !part('F18F_HUD').visible, 'double cockpit')
      check(!part('ApproachCue').visible && q.app.cam.near > .07, 'launch framing')
      // The pilot must see over the harness and under the centre mirror.
      const eye = station.worldToLocal(q.app.cam.getWorldPosition(q.app.cam.position.clone()))
      check(Math.abs(eye.x) < 1 && eye.z > 420 && eye.z < 490, 'pilot eye ahead of harness')
      const topAngle = (mesh, first, sign) => {
        const points = part(mesh).geometry.attributes.position
        let bound = -Infinity
        for (let i=first; i<points.count; i++) {
          const slope = (points.getY(i) - eye.y) / (eye.z - points.getZ(i))
          bound = Math.max(bound, sign * slope)
        }
        return sign * bound
      }
      check(part('BowMirrors').geometry.attributes.position.count === 12, 'three mirrors')
      check(topAngle('BowMirrors', 8, -1) > topAngle('FlightHUD', 0, 1), 'clear HUD sightline')
      const shell = part('Fascia').geometry
      check(shell.attributes.position.count < 60000 * 3, 'cockpit mesh budget')
      const stencils = part('Stencils').geometry.attributes.uv.array
      check(stencils.every(x => x >= 0 && x <= 1), 'stencil atlas overflow')
      const frame = () => hud.map.image.toDataURL()
      const approval = frame(), day = screens.color.r
      const version = hud.map.version
      q.seek(signal+.18)
      count()
      check(hud.map.version === version, 'paused display uploaded again')
      q.seek(signal+9)
      count()
      check(frame() !== approval && screens.map.version > 1, 'flight displays frozen')
      q.seek(signal+.18)
      count()
      check(frame() === approval, 'HUD rewind')
      q.choose('side')
      count()
      check(exterior.every((o,i) => o.material === materials[i]), 'exterior materials not restored')
      check(part('PilotHelmet').visible, 'helmet did not return')
      check(!gear.visible && harness.visible === harnessVisible, 'stock harness did not return')
      check(!station.visible && part('F18F_Cockpit').visible && part('F18F_HUD').visible, 'external view')
      q.start('landing')
      q.seek(8)
      q.choose('pilot')
      lightQA(2)
      count()
      check(part('FrontSeatGear') === gear && gear.visible && !harness.visible, 'pilot gear reuse')
      check(part('FrontStation') === station && station.visible && part('ApproachCue').visible, 'landing station')
      check(exterior.every((o,i) => o.material === inside[i]), 'front materials rebuilt')
      check(inside[1].uniforms.lightState.value.x === 1, 'glazing stayed bright')
      check(screens.color.r < day && part('Fascia').material.emissive.g > 0, 'night lighting')
      lightQA(0)
      q.start('hawk')
      q.choose('pilot')
      count()
      check(!station.visible && part('F18F_Cockpit').visible, 'guest cockpit')
      q.stop()
      q.story()
      for(let i=0; i<5000 && q.tell.state().state!=='launching'; i++) q.tell.step(.1)
      check(q.tell.state().state==='launching','story reached launch')
      for(let i=0; i<400 && q.app.flight.time()<signal+.16; i++) q.tell.step(.05)
      check(hands()[0]>3.08 && part('PilotHelmet').rotation.z<-.22,'story approval')
      q.stop()
      document.querySelector('[data-deck=parked]').click()
      check(count() === 34, 'full layout')
      document.querySelector('[data-deck=none]').click()
      check(count() === 0, 'empty layout')
      q.startLive()
      count()
      check(q.live.on, 'living deck')
      const launch=q.live.flights().find(f=>f.cat && f.jet!=='600')
      q.live.go(launch.fire-4.0+.18)
      check(q.live.flight()?.key==='launch' && hands()[0]>3.08 && part('PilotHelmet').rotation.z<-.22, 'live approval')
      q.live.go(launch.fire-.8)
      check(String(hands())===String(idle),'live return to controls')
      let doubles = 0
      model.traverse(o => { if (o.name === 'SeatedAircrew') doubles++ })
      check(doubles > 0, 'missing rear crew in doubles')
      return { drivers:n, doubles, normal }
    }""")
    assert not errors, errors
    print('PASS', result, flush=True)
    browser.close()
