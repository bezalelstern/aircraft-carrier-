# Ford C08 • Sea trials / S21

## Run

From the repository root, restore the original C08 snapshot once, then build the self-contained viewer. Use Node 22+, Python 3.12+ and NumPy.

```sh
python restore_c08.py
cd Ocean
npm ci
python -m pip install numpy
python prepare.py ../snapshot/C08/Models/Ford-C08.glb
node build.mjs
```

Open dist/Ford-Sea.html in a WebGL 2 browser. No network requests are required by the viewer. Select one of eleven camera presets, orbit by dragging, pinch or scroll to zoom and change speed between 0 and 32 knots. Pause freezes time while retaining orbit controls. H toggles controls and F hides or restores all UI. Resize resets framing.

## Model and water

The original C08 stays intact. The web derivative skips the tie-down mesh, retains vertex colors, uses meshopt compression and combines 34 draws. In the viewer +X is forward, +Y is up and +Z is starboard. The water plane is Y=0. The preparation script expects the original C08 layout and extracts its waterline profile.

A 64 × 64 inverse FFT evolves a directional JONSWAP spectrum across a 160 m tile. Mipmapped slope maps add the smaller scales. The camera sees a distorted planar reflection, procedural sky and a static shadow map. Contact foam samples the actual beam. The bow crests and spray react to speed and samples of the incident wave field. Heave, pitch and roll use a damped fit to 48 water samples. The wake assumes straight travel and stores track energy for 1,024 metres. The waterline mask does not deform with roll. This is a visual approximation. PBR materials are future work.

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
