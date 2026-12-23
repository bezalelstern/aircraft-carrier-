# Ford D08 • Sea trials / S41

## Run

From the repository root, build the self-contained viewer. Use Node 22+.

```sh
cd Ocean
npm ci
node prepare.mjs
node build.mjs
```

Open dist/Ford-Sea.html in a WebGL 2 browser. No network requests are required by the viewer. Select one of thirteen camera presets, orbit by dragging, pinch or scroll to zoom and change speed between 0 and 32 knots. Pause freezes time while retaining orbit controls. H toggles controls and F hides or restores all UI. Resize resets framing.

## S36–S39 • Sunset

The viewer starts in Golden at sunset with Swell at 24%. Switch between Day
and Sunset separately from the weather controls. The four-second fade
also works while paused. Reduced motion switches the light immediately.
To restore the S35 start view, use `?weather=storm&time=day&view=Hero`.
The MODEL row under More compares the earlier water and contact models under the
current lighting. Choose Hide or press H to clear the controls.

Use `node daylight.test.mjs` to check the clock, reversals and reduced
motion. See [SUNSET.md](SUNSET.md) for image preparation and review steps.

## Model and water

The D08 web export preserves the named parts and uses flat tie-downs. The ocean viewer combines those parts for rendering. In the viewer +X is forward, +Y is up and +Z is starboard. The water plane is Y=0. The preparation script expects the D08 web export and extracts its waterline profile.

On the GPU, two 128 × 128 inverse FFTs evolve directional bands on 173 m and 31 m tiles. The CPU fallback uses a 64 × 64 FFT on a 160 m tile. Mipmapped slope maps add the smaller scales. The camera sees a distorted planar reflection, a sky with procedural and photographic layers and a dynamically fitted shadow map. Contact foam samples the actual beam. The bow crests and spray react to speed and samples of the incident wave field. Heave, pitch and roll use a damped fit to 48 water samples. The wake assumes straight travel and stores track energy for 1,024 metres. S32 and later use a moving waterline mask. This is a visual approximation. PBR materials are future work.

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

S17 adds nine travelling components to the short-wave FFT field. CPU and shader share the same phases. The long-wave field alone has a significant height estimate of 9.4 m at full intensity (four times the standard deviation of 100,000 samples at 0.15-second intervals). The estimate excludes FFT detail, the hull and the wake. S18 adds compression-driven whitecaps, run-up and spray. S19 layers overcast sky, haze and a steel-grey sea. S20 adds wind-driven rain and atmospheric lightning with synchronized light pulses. S21 joins those channels to a single weather control. Rain is a camera-space effect. Sky layers and breaking waves are visual approximations. This is not a fluid solver.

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
response against measured forces. See SUNSET.md for S36–S39.

## S40 • Default sunset

Swell sets a 24% long-wave amplitude. The cloud response is gentler at
this setting, with no rain or lightning. The size of the long waves
alone is around 2.26 m significant height in the visual model. Golden
looks across the deck with the sun off the stern. Low keeps the S39
framing. Press Home to return to Golden, Swell and Sunset. Home preserves
the simulation clock, speed, wake and pause state. Use ?weather=calm or
?weather=storm to override the initial wave level.

## S41 • Water and framing

Golden balances the sun off the stern with a view of the deck. At narrow
aspect ratios it changes height, range and azimuth to frame the whole
ship below the controls. A weak directional light approximates warm
bounce under overhangs. Offshore the water resolves the longer slopes
per fragment in the region where the mesh spacing grows. The distant
ocean gradually loses detail as it approaches the haze.

Try the default view at 4.24 s. The storm lightning event should be
absent at Swell. Choose Storm to see the lightning, Day to change the
light and Home to return. More opens the longer transitions, lightning
preference and sea-model comparisons.
