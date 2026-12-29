# Flight Deck

![Tire smoke of an E-2D at touchdown](../../Timelapse/Frames/I18.jpg)

One offline Three.js application shares the ocean, the ship, the deck equipment, an air wing with rigged E-2D and MH-60, and a rigged F/A-18F. [config/versions.json](../../config/versions.json) names the version of each. The original flight viewer remains available for comparing D18 and G05. The original sea viewer can still be built separately.

[Open improvements and verification steps](I03-Follow-up.md)

## Build and run

From the repository root, with Node 22 or later and npm installed, run

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
```

Open Ocean/dist/Ford-Experience.html in a WebGL 2 browser. The bundle includes textures, models and audio. Ocean/dist/experience.json lists the versions, size and SHA-256 digest. The standalone ocean viewer still uses node build.mjs inside Ocean after preparation.

The rail on the right has one button for each subject and opens a drawer with its controls. Press the button again, or **Close**, to see the whole picture. While something flies, a player at the bottom holds time, speed and cameras. On an upright phone the rail is a bar at the bottom, and the drawer and the player take turns. H hides everything. The rail also shows the frames a second, measured every half second. Press the number for the quality settings.

| Tab | Controls |
| --- | --- |
| Fly | [The living deck](LIVING-DECK.md), which runs from the start: a handler launches, lands, parks and tows whole waves by the rules. Follow one aircraft, or run another flight plan. [Play the deck story](DECK-STORY.md): one aircraft is towed, launched, flies a circuit, lands and parks, in a loop. Choose the aircraft: F/A-18F, E-2D, MH-60R or MH-60S. Launch from catapult 1 to 4 with gross weight and wind over the deck. An MH-60 takes off and lands vertically. Arrested landing of the F/A-18F or the E-2D with weight, wind, touchdown point, line-up and gusts, which decide the wire, a bolter or a wave-off. **Wave off** sends the aircraft around, **Next pass** gives new gusts. The small picture shows the landing aid as the pilot sees it. Replay, 0.1× to 4×, Director, 27 manual camera choices, airspeed, height, g and pitch |
| Aircraft | Takes one parked F/A-18F and swaps in the rigged model: wings, canopy, hook, launch bar, gear, control surfaces, nose wheel, struts, throttle, afterburner, exterior lights by circuit, taxi light and approach light, with four presets. Every E-2D and MH-60 folds and spreads, starts its engines and has exterior and landing lights. The E-2D also has flaps, ailerons, rudders, elevators, tail hook, launch bar and gear, the MH-60 its tailplane |
| Ship | Three lifts, which carry what stands on them. Four blast deflectors and a shot without an aircraft on each catapult. The barricade, the three arresting wires and the red wave-off lights by hand. Both navigation radars turn, two tall antennas fold outward, the searchlight turns |
| Tractors | [Tow an F/A-18F](TOWING.md): a tractor drives to it by itself and takes the tow bar. Drive any of the nine tractors with the on-screen pad or W A S D / arrow keys |
| Lights | [Lights of every model](LIGHTS.md): ship, F/A-18F, E-2D, MH-60R, MH-60S, tractors and deck crew, each automatic, on or off, and each circuit by itself |
| Scene | [Cinematic mode](../film/README.md): play the film, or put the film look on any camera. [People on deck](#people-on-deck): 60, 25 or none. Ship views, favorite view, photo, lens quality, speed, light, sea, deck layout and rendering comparisons |

Sound starts muted and requires a user gesture. What is heard, and what it is based on: [Deck sound](SOUND.md). Pause stops playback. Performance measurements and the plan are in [Optimization](OPTIMIZATION.md).

## E-2D and MH-60

- **E-2D launch:** from any catapult, with the launch crew of the F/A-18F. At 23.5 t it leaves with 135 kn airspeed and a peak of 1.8 g, and settles 0.3 m below deck level before it climbs. The gear folds from 2.2 s after the edge, the flaps from 13 s. The blast deflector stays down.
- **MH-60 take-off:** from the two spots of the overhead photograph. It unfolds, turns up its rotor, hovers at 4.8 m, slides over the port edge and climbs away. Unfolding and rotor start are much shorter than in service.
- **E-2D landing:** the [recovery model](../../Landing/Docs/Mechanics.md) of the F/A-18F with the numbers of the E-2D: pilot in gusts, landing officer, hook, wire, bolter and wave-off. At 20 t the approach is flown at 104 kn, and the wire stops it in 100 m with about 1.1 g. Published approach speeds of the E-2C are 103 and 115 kn. Then the hook goes up and the wings fold. The propellers keep turning.
- **MH-60 landing:** at 80 kn from astern along the port side, slower beside the spot, over the deck edge, hover at 4.2 m, touchdown at about 0.6 m/s. Then the rotor stops and folds, much faster than in service. Gusts move the hover. An MH-60 lands on the spot it takes off from.
- **Antennas:** the two tall antennas on the port edge lie folded outward while an MH-60 flies, and go back to where they were.
- **Turning blades** are drawn as the share of time that a blade covers each point, taken from the outline and paint of the real blades. Slow motion brings single blades back. The main rotor is drawn stronger than a camera would see it.
- **On deck:** a rotor turns only when it is spread, and folds only when it stands. Without room between parked aircraft, the aircraft moves to the landing area.
- **Sound** of propellers and rotors is computed. It has been measured for level only, not compared with recordings.
- **Estimates:** thrust at low speed, drag, flap setting, hover path and pilot inputs. `takeoff.js` and `touchdown.js` mark them. The nose strut of the E-2D and the struts of the MH-60 do not move. The two types have no part in the deck story, and nobody guides the MH-60.

## Ship motion and wheels

The ship also surges, sways and turns a little. Wheels stand on the deck to the millimetre, throw up spray when it is wet and leave rubber marks at touchdown: see [Motion](MOTION.md).

## Camera and replay

Choose **Fly → Land** for the approach or **Launch** for departure. Both start in Director on first use. The camera menu also offers 27 manual views, including Free orbit. The active shot appears above the menu.

- **Director** follows event times from the flight solver. **Cut A** switches to a second edit. Portrait layouts use closer longitudinal framing at key points. The bolter and wave-off sequences follow the departing jet.
- **Cockpit** supports pointer drag to look around and double-click to center. On the F/A-18F, the front station follows the simulation and the light of the scene. Watch the glove during launch and the approach light beside the HUD during recovery. The camera lifts slightly for the approval gesture unless reduced motion or Mobile is active.
- The HUD reports knots and feet relative to the deck. AX uses the flight solver's acceleration channel. Attitude and heading follow the orientation of the active aircraft in the scene. The gauges derived from throttle, static mirror art, analog dials and keypad are visual approximations. Switches and screens do not control the aircraft.
- In pilot views, the main pass filters instanced aircraft, their occupants, deck crew and tractor batches against the final camera frustum. Shadow casters stay available to the sun. The application retains the full simulation and restores batch order after drawing. With `?qa`, `flightQA.app.cockpitStats` reports tested and skipped mesh instances, including multiple parts per vehicle. Run `node --test Ocean/cockpit-culling.test.mjs` to check head turns, frame edges and shadows.
- Drag the timeline to freeze the scene. The two outer buttons move by one frame on a 30 fps grid. Play resumes at the selected rate. Replay starts over.
- **Photo** downloads the current canvas as a PNG without controls. Fold the dock first for centered framing. **Scene → Save view** stores one camera selection or orbit pose. **Recall** restores it. Storage lasts for the session when the browser blocks local storage.
- **Scene → Mobile** bypasses the screen effects. **High** adds edge shading and storm droplets. **Cinema** adds highlight glow and grain. Mobile and reduced-motion preferences disable cockpit shake.
- With focus outside the controls use D for Director, C for Cockpit, P for Photo, Space for pause and the comma and period keys for frame steps.

## Integration boundaries

Ocean/main.js exposes one optional registration hook. Ocean/experience.mjs runs the existing preparation step, resolves the active aircraft from config/versions.json and bundles index.js with Ocean's dependencies.

| File | Contents |
| --- | --- |
| index.js | Puts the parts together, and one step of the scene |
| panels/ | One file per part of the panel: view (camera, photo), flight, story, jet, airwing (parked E-2D and MH-60), deck (lifts, catapults, wires), masts (radars, antennas, searchlight), crew, lights, tow (tractors), sound (who is heard), dock (rail, drawer, frame counter), qa (test hooks) and ui (small helpers). They share one `app` object: `app.name` is a value that changes, or a function of a panel that starts later |
| camera.js | Camera transforms, cockpit look and event-based cuts |
| cockpit.js and instruments.js | The G08 front seat and its display textures. Only the F/A-18F pilot camera uses the detailed interior. The first shot creates it, leaving restores the original meshes and a later shot reuses the same geometry. The frame uses millimetres relative to the fascia, then converts to metres at the aircraft root. Check the eye, glass and seat together when changing aircraft versions. |
| contact.js, runway.js | Wheels on the deck, spray, rubber marks |
| lens.js | Optional screen effects after rendering |
| ../../Landing/Web/wire.js | E04 flexible wire renderer shared with the landing viewer |
| flight.js | Launch and landing playback and sound events. The launch comes from Simulation/Web/sim.js, the landing from Landing/Web/recovery.js |
| aid.js | Drives the landing aid lamps of the ship lights: moving ball, red for a low approach, red wave-off flash |
| burner.js | Afterburner of the F/A-18F light viewer (`plume.js`, unchanged) in this scene: ray-marched jet, hot engine parts, light on the deck, heat shimmer |
| jet.js | The rigged F/A-18F: pose tables, engines, lights |
| takeoff.js | Launch of the E-2D and take-off of the MH-60, solved step by step |
| touchdown.js | Arrested landing of the E-2D, with the numbers for Landing/Web/recovery.js, and landing of the MH-60 |
| airwing.js | The rigged E-2D and MH-60: poses, turning blades, lights |
| parked.js | The same aircraft under control on deck |
| rotorsound.js | Computed sound of propellers and rotors |
| machinery.js | Lifts, deflectors and shuttles from the motion rows in the ship file |
| tractors.js, route.js, obstacles.js | Driving by hand or along a route, and what is in the way |
| tow.js | Tow bar and the towed aircraft |
| livedeck.js, panels/live.js | [The living deck](LIVING-DECK.md): plays in 3D what the handler of `apps/deck` decides |
| story.js, rules.js | The deck story: coordinator, states and safety rules |
| path.js, haul.js, circuit.js | Planned paths on deck, tractor and bar along them, flight between launch and approach |
| posts.js, follow.js, curve.js | Who works where, and the steps of the people of the living deck |
| crew.js | The people on deck: places, tasks, launch script, stepping aside. The figures come from [Crew](../../Crew/README.md) |
| ground.js | Half metre grid of the flight deck for tractors and catapult lengths |
| audio.js | Sound setup and playback of the existing approach, touchdown and cable clips from the offline landing mix |
| sound/ | The sounds of the deck itself: [Deck sound](SOUND.md) |
| actuators.js | Moving parts of aircraft, from their pose: [Mechanisms](ACTUATORS.md) |
| deck-pa.js | Loudspeaker calls near the island |

For these controls the shared renderer gained small additions: `override` on the parked aircraft groups (hide or lower one), `release` and `restore` for single tractors, and `stand` to hold a camera aboard. The standalone ocean viewer behaves as before.

## People on deck

60 people in jersey colors stand around the aircraft and equipment, looking around, talking, or walking to another place and back. **Scene → People on deck** has 60, 25 and none, and **Look** goes to the yellow shirt.

A launch has its own crew of 12 and starts 6.5 s earlier than before. The jet rolls the last 9 m to the catapult:

| Time, s | What happens |
| --- | --- |
| -6.5 | The aircraft director in yellow stands ahead of the jet and signals *come ahead* |
| 0 | *Stop*. The holdback man goes in under the wing, kneels at the nose gear and leaves again |
| 3.3 | *Tension*. The director passes the jet to the catapult officer, checkers crouch |
| 9.1 | The officer touches the deck and points down the track |
| 9.5 | The catapult fires |

Cameras: *Behind the yellow shirt*, *Yellow shirt* and *Launch officer*. The signals follow the wording of P-1211, listed in [Crew](../../Crew/README.md).

Nobody stands on a lift, a deflector, the catapult in use, the landing area or the way of the deck story. During the stroke nobody of the crew is closer than 8.5 m to the track, the wing tip is at 6.8 m. People step aside for a tractor or a towed aircraft and go back afterwards. Whoever walks sets one foot after the other: feet on the deck do not slide, and people turn in steps. Those who stand change their pose now and then.

- Places, numbers of people and times of the launch crew are estimates, not from a deck plan
- Launches from catapult 4 show 54 of 60 people, the others find no free place
- There is no landing officers' platform. Pilots and tractor drivers sit in their seats since round I28, see [Seated crew](SEATED.md). People hold nothing in their hands except wands at night
- Tractor collision checks ignore people, who step aside instead
- People are left out of the mesh view, and cast flat shadows on the deck only
- Checked in software WebGL only, not on a real graphics card or phone. Size of the page and cost of a picture: [Performance](OPTIMIZATION.md)

Limits:

- This is a visualization. Ocean weather and ship speed do not change the flight path.
- The jet sliders have no collision checks. The rigged model shows the number of the aircraft it stands in for.
- A launch from a catapult removes parked aircraft that stand on its track. On catapult 1 that is five.
- Tractors avoid the island, aircraft footprints and each other, and tow F/A-18F: see [Towing](TOWING.md). The footprints are boxes.
- Landings use the same [recovery model](../../Landing/Docs/Mechanics.md) as the dedicated landing page. Its deck motion is its own: the visible ship moves with the sea. After the stop the jet does not taxi clear. The barricade is lowered when a flight starts.
- The director uses timed cuts. There is no visibility scoring, depth-of-field simulation or motion blur. Manual viewpoints can intersect geometry.
- Replay tracks the flight, wires, cameras and ocean clock. Weather, light, independently driven tractors and manual deck actions have no recorded event history. Foam can differ after seeking.
- A Hawkeye that has no room for its wings stands in the landing area until they are folded. It jumps there, nobody tows it.
- The afterburner jet fades out at the raised blast deflector. It does not spread along it. Heat shimmer needs High or Cinema quality.
- The weapon mounts stay at rest in this viewer. What moves and sounds where: [Mechanics and sounds](../../Docs/Mechanics-and-Sounds.md).

## Checks

Install Python Playwright and its Chromium browser. Set CHROMIUM to an executable path to use an existing browser. Run from the root

```sh
node Ocean/experience.mjs
node --test tests/*.test.mjs
for f in Ocean/*.test.mjs; do node $f; done
for t in $(node tools/affected.mjs origin/main); do python3 tests/$t.py; done
```

The last line runs only the browser tests that your change needs. `--all` instead of `origin/main` runs them all. `TEST_RATIO=0.4` makes `tests/controls.py` draw fewer pixels, which halves its time. GitHub runs the same tests on every pull request and on main ([checks.yml](../../.github/workflows/checks.yml)). `tests/budget.py` compares draw calls, triangles, texture memory and page size with `tests/budget.json`. Raise a limit there only on purpose.

The Scene tab also has:

- **Night**: a moonlit sky with stars and a dark sea. The ship lights follow photos, a video and the navigation rules for CVN-78: see [Ship lights](../../Docs/Ford-Lights.md). **More** has buttons for ship lights, floodlights and landing lights.
- **Mesh** and **See-through**: draw only the triangle edges of the models, with hidden lines removed or shown. These are the triangles of the web exports, not the Blender quads. Sea, sky, particles and lamps are hidden.

Both are also in the standalone sea viewer. They have only been checked in software WebGL, not on a real GPU or phone.

`tests/controls.py` exercises every control group on a desktop, an upright phone and a landscape phone viewport and saves screenshots to Ocean/dist.

The crew test checks the number of people and free places in three deck layouts, all four launch scripts, the distance to the wing during the stroke, rewinding, a round of the deck story without contact, and stepping aside for a tractor.

The air wing test launches the E-2D from all four catapults, lands it with a wire, a bolter and a wave-off, takes off and lands with both MH-60 and works every control on deck.

The director test checks both edits, all camera selections, frame stepping, slow playback, view recall, a PNG export and rewind on each of the three wires and a bolter.

The smoke test samples both sequences in software WebGL, checks the audio context, rig, moving shuttle, replay and deck counts, and captures a phone-sized viewport. This does not establish performance on an actual phone. Capture a new integration checkpoint following Timelapse/README.md after a visual change.

## Credits

Non-commercial use only. The [airframe license](../../Aircraft/F18F/LICENSE.md) and [additional aircraft credits](../../Aircraft/AirWing/LICENSE.md) apply. See also [ocean assets](../../Ocean/LICENSES.txt) and [sound documentation](../../Simulation/Docs/Sound.md).

## New model versions

`node tools/promote.mjs` moves `config/versions.json` to the newest complete model exports (`--check` only reports). It never moves back.

The `Promote new models` workflow runs it when a model export reaches `main` or `integration/flight-deck-i01` together with this workflow. It builds the viewer, runs both tests and opens a pull request. Nothing is merged automatically. It needs the repository setting *Actions > General > Allow GitHub Actions to create and approve pull requests*.

A new moving part still needs its own code and controls. The tests expect the current deck layouts and lift travel, so a model that changes them fails until the tests are reviewed.
