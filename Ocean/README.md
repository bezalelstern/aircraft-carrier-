# Ford F02 • Sea trials / S52

The current ship at sea: round F02 with the Q01 tow tractors, up to 34 F/A-18F, and 7 E-2D and MH-60. S36 to S52 are described at the end. Fetch the S52 snapshot with `python3 Timelapse/Scripts/assets.py fetch S52` and open Timelapse/Snapshots/S52.html in a browser to run it without a build.

![S35 and S40 in a storm](../Previews/S40/Ocean-S40-Storm.jpg)

## Run

From the repository root, build the self-contained viewer. Use Node 22+.

```sh
cd Ocean
npm ci
node prepare.mjs
node build.mjs
```

Open dist/Ford-Sea.html in a WebGL 2 browser. No network requests are required by the viewer. Select one of 17 camera presets, orbit by dragging, pinch or scroll to zoom and change speed between 0 and 32 knots. Pause freezes time while retaining orbit controls. H toggles controls and F hides or restores all UI. Resize resets framing.

## Model and water

`prepare.mjs` copies the ship and equipment exports and derives the waterline from them. In the viewer +X is forward, +Y is up and +Z is starboard. The water plane is Y=0.

On the GPU, two 128 × 128 inverse FFTs evolve directional bands on 173 m and 31 m tiles. The CPU fallback uses a 64 × 64 FFT on a 160 m tile. Mipmapped slope maps add the smaller scales. The camera sees a distorted planar reflection, procedural sky and a static shadow map. Contact foam samples the actual beam. The bow crests and spray react to speed and samples of the incident wave field. Heave, pitch and roll follow a plane fitted to 48 water samples, as damped springs since S38. The wake assumes straight travel and stores track energy for 2.5 km (1,024 m before S48). S32 and later use a moving waterline mask. This is a visual approximation.

## Validation

See measurements.csv for Chromium software WebGL captures at 768 × 432. Each rate covers two synchronous JPEG readbacks after warmup, including rendering and encoding. The JS heap figure is an estimate, excluding VRAM. Results depend on concurrent rendering. They do not predict GPU or phone frame rates. S16 captures preceded the final portrait and aerial framing adjustment. For deterministic capture open with ?qa, call window.shot('Hero',4.24) and read the canvas. The damping state depends on the prior frames.

Reference for wake width, color and stern perspective: [Quarterdeck, p. 11](https://media-cdn.dvidshub.net/pubs/pdf_51621.pdf#page=11). The photo shows a turn, while S16 models straight travel. Compare S12–S15 to see how the white line along the hull breaks into foam and spray. Some softness and repetition remain at close range. The bridge preset looks out from above the island. The model has no furnished bridge interior.

## Hull contact and wake • S16A–C

- **16A** keeps the ocean grid dense along the ship, samples the incident swell on each side, displaces the crest and drives spray from local impact strength. Inspect the Impact camera.
- **16B** combines warped cellular foam, small bubbles and a blue-green subsurface wash. Use Bow to see the shoulder wave disperse.
- **16C** adds a raised stern wave, four streaks of simulated screw wash, a turbulent center and two diverging wave systems. Wake looks forward and Trail looks aft. Change from 22 knots to 0 to observe the residual trail. The energy e-folding time is 39 seconds. Pause stops the decay. In QA mode seeking initializes the track at constant speed for reproducibility.

Run `node wake.test.mjs` to check acceleration, stopping, decay and restart at three step rates. The wake is an approximation of straight motion. Wind drift, a curved course and propeller CFD are outside this pass. The denser grid and second reflection pass together give 1,267,284 submitted triangles in the wide camera. Sprite counts include reflections.

S16C readback measurements preceded the last adjustment to stern foam distribution. S16A–C were captured during software rendering, so rates are diagnostic only.

## Weather • S17–S21

S21 opens in Storm. Choose Calm or Storm for a 1.4 second blend, drag Intensity for manual mixing, or use Clear / Storm for a 30-second transition. Stop holds the intermediate mix. The Lightning button disables flashes independently. Flashes start disabled with prefers-reduced-motion. Use ?weather=calm to open in daylight. Landscape is recommended on phones because portrait framing puts the camera farther into the haze.

S17 adds nine travelling components to the short-wave FFT field. CPU and shader share the same phases. The long-wave field alone has a significant height estimate of 9.4 m at full intensity, or 9.9 m since S38 (four times the standard deviation of 100,000 samples at 0.15-second intervals). The estimate excludes FFT detail, the hull and the wake. S18 adds compression-driven whitecaps, run-up and spray. S19 layers overcast sky, haze and a steel-grey sea. S20 adds wind-driven rain and atmospheric lightning with synchronized light pulses. S21 joins those channels to a single weather control. Rain is a camera-space effect. Sky layers and breaking waves are visual approximations. This is not a fluid solver.

The sea track keeps C08 for continuity with S16C. Later Blender models remain in the separate construction track. In QA mode, capture Hero at 4.24 seconds after warm-up at 4 and 4.12 seconds. S21 and S20 have similar Hero frames because the final controls are hidden in QA. Check ?qa&weather=calm as well. Run node weather.test.mjs and node wake.test.mjs for numerical checks.

## S22–S26 • D08 sea track

- S22 checks the Web export against the D08 Git object and derives 184 waterline stations after applying world transforms. The original 21 groups are still present in the GLB. The visible ship uses 463,178 triangles.
- S23 runs two complex transforms in RG and BA on WebGL2 with EXT_color_buffer_float. There are 17 small fullscreen passes per time step including slope derivation. The CPU samples the 96 strongest modes of the longer band for heave, pitch and roll without a GPU readback. The long storm waves are shared with the CPU. Use ?quality=lite to force the original CPU FFT. Lite also runs automatically without float render targets.
- S24 uses a curvature and elevation approximation for optical path length, spectral extinction, directional scatter and reflections. It simulates light through thin crests. It does not render submerged scenery.
- S25 adds one persistent, two-channel foam pass around the vessel. Fresh foam and trapped air have different lifetimes. A jump backwards in time or a gap of 0.5 seconds resets this history. Lite keeps the procedural whitecaps and the independent straight-course wake memory.
- S26 warps offshore coordinates, crossfades a rotated detail layer, filters gradients via mipmaps and narrows wave bandwidth at distance. The same horizon tint and flash direction drive the water and the sky. The shader buffers are periodic, so mathematical repetition is still possible.

### Validation

Run node weather.test.mjs and node wake.test.mjs. For a WebGL2 numerical test, bundle gpu-check.js using npx esbuild gpu-check.js --bundle --outfile=dist/check.js and load that script in a blank page. Inspect window.result. The test checks 12 heights against direct Fourier summation with a 1.5 mm tolerance. The measured maximum error on the software WebGL2 renderer was 0.199 mm at 4.24 s. This tests arithmetic, not agreement with real sea states.

The environment commits have their own S IDs. Model history lives under Timelapse and D08 stays fixed for all five rounds. Save deterministic Hero frames with ?qa and shot('Hero', t) at 4, 4.12 and 4.24 seconds. Keep only the last frame. The render counters in shot() describe the scene and reflection only, excluding the preceding FFT and foam passes.

## S27–S31 • Embedded environmental textures

The S31 snapshot opens in storm mode. Pause, choose a camera, then switch between
**S26 · Original** and **S31 · Assets** under Compare. This changes only material
uniforms and the spray variant. The D08 ship, animation clock, camera, FFT
heights and foam history are shared. Use `?assets=off` to start in the original
look. Both modes load the same offline bundle. To measure the original startup
cost, use the archived S26 build instead.

| Round | Embedded input | Treatment | Suggested camera |
|---|---|---|---|
| S27 | Three.js waternormals.jpg | Three scales with two wind directions and distance attenuation | Calm, Impact |
| S28 | ambientCG Foam001 opacity | Two advected scales modulate the procedural foam, bubbles and track | Calm, Wake |
| S29 | Poly Haven Kloofendal 48d Partly Cloudy and Mud Road pure skies | Match the visible hemisphere to filtered reflections, preserve animated cloud relief and lightning | Waterline |
| S30 | PurePNG 795 splash | Opacity mask on a small fraction of existing ballistic particles, oriented and faded with age | Storm, Bow |
| S31 | Combined tuning | Reduce broad-view mottling, soften the foam, thin spray packets and blend distant water into the panorama | Hero, both weather states |

All five derived or original files are in `assets/`. The source pages and
credits are embedded via LICENSES.txt. The materials work without runtime
HTTP requests. The normal and foam maps are data, and the splash uses only
the original alpha channel. The daylight and rain panoramas store the upper
half of 4K and 2K HDR sources respectively as square-root encoded RGB JPEGs.
The shader recovers approximate linear radiance up to 4, then applies exposure.
The direct sun remains analytical. The ship uses its existing light rig.
The sky maps do not model volumetric cloud dynamics or full HDR lighting.

### Reproduce the review

Use a 960 × 540 viewport with `?qa&weather=calm` or `?qa` at 22 knots. Run
`shot('Hero', 4)`, `shot('Hero', 4.12)`, then `shot('Hero', 4.24)`. At the same
timestamp capture Impact followed by Wake for calm or Waterline followed by
Bow for storm. Compare to the S26 snapshot using the same sequence. For the
lighter FFT backend append `&quality=lite`. A GPU with insufficient float
render target support automatically uses the light path.

## S32–S35 • Hull interaction

The S35 build keeps the original D08 ship, FFT and weather states. Press Pause
and compare S26, S31 and S35 without changing the view. The S31 button uses
the prior assets and hull response. The new mode is enabled by default.
Use `?contact=off` to start in S31 or `?assets=off` for S26. The comparison
shares the sea, camera and clock. For a full replay, open each committed
snapshot separately.

* S32 samples the D08 Hull and Underwater triangles at 45 levels from -10 m
  to +12 m, every half metre. The outer envelope is symmetric. The actual
  inverse ship matrix maps water samples into hull space. Extremes clamp
  to the nearest slice. Rebuild sections.bin with node prepare.mjs.
* S33 estimates incoming water speed relative to ship heave, pitch and roll.
  Each side has 319 one-metre stations. Forward normal speed and relative
  wave rise feed the attached ridge, outward flow and trailing depression.
  Head uses v²/(2g) with bounded artistic gains. This is a real-time
  surface approximation, without a pressure solver or an overturning mesh.
* S34 keeps 32 samples per station at 20 Hz. Droplets use the launch field,
  gravity and a wind term. Samples reset on a seek or a gap over 450 ms.
  The first frame approximates earlier impacts using its current field.
  A second PurePNG alpha mask adds thin spindrift alongside the S30 mask.
* S35 dedicates the other two channels of the existing GPU history to
  residual foam and slower entrained air. Both are transported down the
  hull. The lite path retains direct foam and spray without this history.
  The mesh has finer spacing near the shoulders. The pressure variation
  comes from the waves, with no arbitrary port/starboard phase offset.

Run node impact.test.mjs, node weather.test.mjs and node wake.test.mjs.
For the matched camera review use 768 × 432 in QA, 22 kn, Hero at 4,
4.12 and 4.24 s, then Bow, Impact and Waterline at 4.24 s. Repeating the
same timestamp holds the ship pose. These tests do not calibrate the
response against measured forces. A sunset lighting proposal is kept in
SUNSET.md separately from these changes.

## S36–S41 • Current ship

![S35 and S40 in daylight](../Previews/S40/Ocean-S40-Calm.jpg)

| Round | Change |
|---|---|
| S36 | Ship E01 with its materials and wear, nine Q01 tractors, light and reflections taken from the visible sky |
| S37 | The ship's shadow falls on the water. Waves stay visible from above. New Port camera |
| S38 | Ship motion with realistic periods, a long swell, deck cameras that move with the ship, new Tractors camera |
| S39 | Wet deck with puddles in rain, wet hull at the waterline, contact shade under the tractors |
| S40 | Resolution adapts to the device. Upright phone screens frame the ship correctly |
| S41 | Ship E02 with the new blast deflectors and catapult shuttles, in their parked position |

### Load another ship round

```sh
node prepare.mjs ../Web/Ford-E03-web.glb ../Web/Ford-Equipment-Q02-web.glb
node build.mjs
```

This rewrites the waterline data. From D08 to E01 and E02 the stern waterline moved by up to 2.1 m, so foam from the old data would sit in the wrong place. `ship.json` records the rounds in use.

### Ship motion

| At 100% storm and 22 knots | S35 | S38 |
|---|---:|---:|
| Heave | ±0.7 m | ±1.6 m |
| Pitch | ±0.2° | ±1.5° |
| Roll | ±0.3° | ±1.4° |
| Time for one roll | 4.5 s | 17.6 s |

Measured over ten simulated minutes. Two swells of 345 m and 300 m were added, because only waves about as long as the ship can move her. The natural periods in `motion.js` are typical values for a large carrier. They are **estimates**, not published figures for CVN-78.

### Checks

- Run `impact`, `weather`, `wake` and `sharpness` with `node NAME.test.mjs`.
- All controls ran without page errors in headless Chrome. Calm and storm were viewed in landscape and at 390 × 844. The lite FFT path was checked in a storm.
- The page also runs under a strict content policy that blocks network and blob requests.
- **Not tested:** frame rate on a real phone or graphics card.

### Known limits

- The lifts, deflectors and shuttles do not move here yet. The [E02 viewer](../Web/Ford-E02-Viewer.html) plays their motion.
- The ship needs 280 draw calls in the wide view, against 8 in S35, because it now has 35 materials and separate moving parts. Triangles stay about the same, 1.16 million with the reflection pass. S40 lowers resolution on slow devices, but that does not reduce draw calls.
- The wet deck reflects the sky, not the island or the tractors.
- The buttons S26 and S31 compare the water only. The ship and its motion stay current.
- The ship pitches enough in a full storm for the bulbous bow to leave the water at times. The size of that motion was tuned by eye.

## S42 • Aircraft on deck

![Parked aircraft in daylight and in a storm](../Previews/D20/Aircraft-Calm-Storm.jpg)

- **Aircraft** in the panel switches between None, Parked (layout A, 34 aircraft) and Flight ops (layout B, 24 aircraft). Flight ops is the default. Use `?deck=parked` or `?deck=none` to start with another one.
- In Flight ops, deflector 2 is raised between the aircraft on the catapult and the one that waits.
- New cameras: Aircraft and Catapult.
- Far aircraft share one light mesh. An aircraft switches to the detailed mesh above 32 pixels per metre and back below 27.
- Each aircraft shows its own number. The shader swaps twelve small places in one shared texture.
- Aircraft add 5 draw calls and about 230,000 triangles in the wide view of layout B.
- Aircraft do not show in the water reflection. They cast shadows and get wet in rain.

`node prepare.mjs` also copies the aircraft files and [Placement.json](../Aircraft/Layout/Placement.json).

The aircraft is for **non-commercial use only**: [license and credits](../Aircraft/F18F/LICENSE.md). That limit covers the page as long as aircraft are in it.

## S44 • Sunset, aircraft lights and clear canopies

![Sunset, aircraft lights and canopies](../Previews/S44/Sunset.jpg)

The page now opens at sunset with a moderate swell. Day and Storm are one press away.

- **Light:** Day and Sunset fade into each other over four seconds and do not change the sea state. Home restores the opening scene. `?time=day`, `?weather=calm` and `?weather=storm` set the start.
- **Aircraft lights:** position lights and formation strips from G06 on every aircraft on deck. Strobes flash only on the two aircraft in the launch sequence. They turn on at sunset and in bad weather. The **Jet lights** button under More forces them on or off.
- **Canopies:** clear glass in the medium and light versions, with seats and panels behind it.
- New cameras: Golden and Low.

### Where the sunset came from

It was built as S36 to S41 on the branches `ocean-s36-s39` and `ocean-s40-s41`, on top of S35 and ship D08. Those round numbers were already used on main, so the code was ported by hand. **Do not merge those branches.**

| Changed in the port | Reason |
| --- | --- |
| The ship's shadow map is fitted and drawn again whenever the sun moves | The shadow on the water follows the real shape of the ship and aircraft, instead of a box |
| Sky light for the ship is made from the sunset sky | The ship looked flat and blue against an orange sky |
| The water reflection knows where the hull is | The old one left broken patches at the bow |
| More sky reflection when looking down | The aerial view was almost black |

### Checks

- All controls ran without page errors at 390 × 844. Sunset, day and storm were viewed in landscape, sunset also in portrait and on the lite path.
- `sunclock`, `impact`, `weather`, `wake` and `sharpness` pass.
- **Not tested:** a real phone or graphics card.

### Known limits

- Aircraft lights do not light the deck or show in the water.
- Aircraft lights are brighter than real ones, so that they can be seen from a distance.

## S45 • E-2D and MH-60 on deck

![Both layouts at sea](../Previews/D21/Air-Wing-Sea.jpg)

`wing.js` adds the parked [E-2D and MH-60](../Aircraft/AirWing/README.md) to both layouts: seven aircraft in Parked, three in Flight ops. They use the same near and light limits as the F/A-18F, get wet in rain and cast shadows. The page is 22.7 MB.

Tested in Chromium with software WebGL 2 at 1280 × 720, by day and at sunset. The deck buttons were tested at 390 × 844. The storm view was tested on the build before S44 was merged in. **Not tested:** a real phone or graphics card. The new types have no lights yet, so only the F/A-18F light up at sunset.

## S46 • New aircraft versions

![E-2D, MH-60R and F/A-18F at sea](../Previews/S46/Aircraft-At-Sea.jpg)

The deck uses F/A-18F **G08** and air wing **W05**, set in `config/versions.json`.

- Hawkeye wings are joined at the hinge, and the E-2D and MH-60 have color and wear. See [AirWing](../Aircraft/AirWing/README.md)
- The F/A-18F have heavier landing gear, a fan in the intake and an engine interior. See the [build log](../Aircraft/F18F/Docs/Build-Log.md)
- `lamps.js` multiplies each light by its strength `k`. Only the two wing tip lights are at full strength

Tested in Chromium with software WebGL 2: Hero view by day, at sunset and in a storm, and both deck layouts, without page errors. 180 to 192 draw calls and 1.56 to 1.61 million triangles. The integrated viewer passes `tests/experience.py` and `tests/controls.py` with these models. **Not tested:** a real phone or graphics card. The E-2D and MH-60 still have no lights.

## S47 to S49 • Water around the ship, seen in real footage

![Before and after, calm and moderate sea](../Previews/S49/Before-After.jpg)

| Round | Change | Files |
| --- | --- | --- |
| S47 | Waterline 1.1 m higher on the hull. The bow wave leaves the hull and breaks alongside, with smooth water behind it | `draft.js`, `contact.js`, `breaking.js`, `foam.js` |
| S48 | Foam heaps up behind the stern. A beam-wide turquoise trail runs far aft. The V-shaped wave pattern of a moving ship | `wake.glsl.js`, `kelvin.js` |
| S49 | Blue water to a clear horizon in calm and moderate weather. Small whitecaps. Ship round F02 | `whitecaps.js`, `optics.js`, `sea.js` |

### Waterline

The water was too low. The model shows 2.3 m of its black band in still water. Read against known hull heights, the loaded ship under way shows less:

| Photograph | Date | Black band above water |
| --- | --- | --- |
| [Beam view](https://commons.wikimedia.org/wiki/File:CVN_78_alongside_CVN_75.jpg) | not dated here | 1.1 to 1.3 m amidships, about 2 m in the hollow of the hull wave |
| [Port bow](https://commons.wikimedia.org/wiki/File:USS_Gerald_R._Ford_%28CVN-78%29_underway_in_the_Atlantic_Ocean_on_9_October_2022_%28221009-N-TL968-1248%29.JPG) | Oct 2022 | About 0.5 m near the bow |
| [Starboard quarter](https://www.dvidshub.net/image/9251893) | Aug 2025 | About 0.3 m at the stern, 1 m further forward |

`sink` in `draft.js` lowers the ship by 1.1 m, so 1.2 m of the band shows at rest. The paint line itself matches photographs and did not change. Expect an error of about 0.3 m. The real ship also rides higher or lower with fuel, aircraft and stores.

### What the footage shows, and what the water now does

Sources are U.S. Navy images, public domain: photos [7107225](https://www.dvidshub.net/image/7107225), [7456587](https://www.dvidshub.net/image/7456587), [5870109](https://www.dvidshub.net/image/5870109), [9251893](https://www.dvidshub.net/image/9251893), and [video 787854](https://www.dvidshub.net/video/787854).

- **Bow:** a small cut at the stem. The crest breaks hardest 20 to 120 m aft and runs outboard, about 9 m from the hull at 100 m. Behind it lies a smooth hollow. `breaker()` in `contact.js` sets the path, the height and the foam
- **Side:** further aft the crest falls apart into short pieces. `breaking.js` keeps the foam in the water, so it trails aft. The hull makes a long wave of her own, 82 m from crest to crest at 22 knots (2πv²/g)
- **Stern:** white water heaps up about 20 m behind the transom, then thins to threads over pale turquoise water. Waves inside the trail are flatter. The parallel foam lines of S46 are gone, because no photo shows them
- **Pattern behind the ship:** `kelvin.js` computes the linear wave pattern of a moving point once, in units of v²/g, and scales it with speed. It shows best in the sun's reflection from the air
- **Open water:** about 5% of the cells break in a calm and 72% in a moderate sea, each for 2 to 3 seconds. Far water uses the average reflection of a rough sea, so it stays blue

### Checks

- Chromium with software WebGL 2: calm, moderate and storm, day, sunset and night, at 0, 10, 22 and 32 knots, 390 × 844, `quality=lite`, and the S26 and S31 comparison modes, without page errors
- Frame time against S46 at 640 × 360, software rendering: 2,586 ms and 2,673 ms in the Golden view, 3,087 ms and 3,107 ms on deck. So the new water costs nothing measurable there
- `node wake.test.mjs`: start, pause, coasting, fading and restart at 15, 30 and 60 frames a second

### Known limits

- Tuned by eye against photographs. Only the wave lengths follow from physics. Heights and foam are estimates
- The ship sails straight. There is no wake from a turn
- Whitecaps are drawn, not caused by the wave below them. Close up some look like patches
- `quality=lite` has no foam memory, so the foam beside the ship trails less
- Not tested on a real phone or graphics card

## S50 • Sunset

![Sunset before and after](../Previews/S50/Before-After.jpg)

The S44 sky had one salmon tone in every direction, a brown band at the horizon, and a sun path that stopped halfway. Two Navy photographs from the deck of this ship, taken on 28 January 2021, set the colors: [6505640](https://www.dvidshub.net/image/6505640) and [6505642](https://www.dvidshub.net/image/6505642).

- **Sky** (`clearEvening` in `dusk.js`): red at the horizon, then orange, peach and blue. Away from the sun lies a pink band over the grey blue shadow of the earth. The photographed panorama now only adds its thin high cloud
- **Clouds** (`sky.js`): a few flat clouds, gold on the side of the sun and mauve in shade. They move slowly
- **Sun:** 4.6° above the horizon, down from 6.1°, so shadows are longer. A soft gold disc, redder at its lower edge
- **Sun path** (`sunsetSea` in `dusk.js`): each pixel counts the share of small wave slopes that point the sun at the eye, after Cox and Munk (1954). The path now reaches the horizon and narrows there
- **Near water** (softened in S51) mirrors sky a little above the horizon, so the waves are gold and not red
- **Far water** is darker and bluer than the sky, because a rough sea also mirrors the higher sky

Limits: the colors are read by eye from the photographs. The water does not mirror the new clouds. The path has no color change through thin cloud.

## S51 • Quality button

`Quality` in the scene panel opens three rows: everything, models, scene. The choice is kept in the browser. `?models=light&scene=high` sets it from the address. Medium is the default and looks the same as before. The code is in `quality.js`.

| | Light | Medium | High |
| --- | --- | --- | --- |
| Aircraft | Always the simple mesh | Detailed when close | Always detailed |
| Tie-downs, nets, walkways | Hidden beyond 120 m | Hidden beyond 900 m | Always drawn |
| Pixels per screen pixel | 0.5 to 1, follows the frame rate | 0.7 to 2, follows the frame rate | 2, or the screen's own |
| Reflection of the ship | 320 × 180, hull and island only, every third frame | 640 × 360 | 1280 × 720 |
| Shadow map | 1024 | 2048 | 4096 |
| Water mesh | 330 × 184 | 500 × 280 | 500 × 280 |
| Triangles, Golden view, 27 aircraft | 1.16 M | 1.73 M | 2.40 M |
| Draw calls, same view | 275 | 451 | 459 |

In the flight deck viewer the scene choice also sets the lens effect: Mobile, High or Cinema. The panel shows frames a second and triangles while it is open.

Limits: the ship has one mesh for all levels, about 0.56 M triangles. Edge smoothing cannot change without a reload. The number of people on deck has its own buttons. The gain on a real phone or graphics card is not measured.

## S52 • Flight deck up close

![Left before, right after](../Previews/S52/Before-After.jpg)

The deck had no fine detail near the camera: its wear map has about one pixel for 17 cm. `grit.js` adds a close layer over it: coarse grit, places worn smooth, pale scuffs along the landing direction, rubber, oil drips, weld lines, small rusty spots, a pale worn ring at each tie-down, and chipped paint on the markings.

The far view stays as it was. The layer fades by how many metres of deck fill the picture: full when half the picture height covers 4.5 m, gone at 17 m. `tests/grit.py` compares three far views with the layer on and off. No pixel differs by more than 1 of 255. Up close the mean brightness stays within 1%.

It is on in the Medium and High scene quality and off in Light. The hangar floor and the elevator bays are not changed. On the software renderer a close view took about 5% longer, and a far view the same time.

Photos used, all U.S. Navy, public domain: [Stennis, deck surface](https://www.dvidshub.net/image/5800467), [Stennis, tie-down and markings](https://www.dvidshub.net/image/5806766), [Lincoln, new non-skid](https://www.dvidshub.net/image/9399193), [Ford, 13 June 2023](https://www.dvidshub.net/image/7859420). The first three are Nimitz-class ships. The size of the grains, the plate size (12.2 × 3.05 m) and the amount of wear are estimates.

Limits: the marks are made by a formula and do not follow the real wear of CVN-78. They do not change as aircraft move. Not tested on a real graphics card or phone.

## Ship lights • I07

![The ship at night](../Previews/I07/Ship-Lights.jpg)

`shiplights.js` and `floods.js` replace `nightlights.js`. Positions, colors and sources are in [Ship lights](../Docs/Ford-Lights.md). After a change to the island or the deck paint, run `python Source/D/ship_lights.py Models/Ford-ROUND.blend` and then `node Source/D/light_places.mjs` from the repository root and build again. `fittings.js` draws the bodies of the lamps, `lamp-pools.js` their light on the deck and `landing-aid.js` the landing aid. `landing-aid-plan.js` holds its measures and what an eye sees in it.

## Back of the blast deflectors

`deflectorwear.js` adds soot, grease, rust and chipped paint to the ribs, stripes and arms of the four deflectors, and to the lining of their pits. It has no texture file: the shader builds it from the detail noise of the sea. It is computed only while a deflector is up. On a closed one the uniform `raised` is 0 and the shader steps over it. It fades in over the first 1.2 degrees. The four pits are one mesh, so their wear is on while any deflector is up. How much wear there is and where was set by eye, after U.S. Navy video 876281 for the soot in the cells. With `?qa`, `wornQA(false)` shows the clean paint.
