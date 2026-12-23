# Ford C08 • Pacific daylight / S16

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

Open dist/Ford-Sea.html in a WebGL 2 browser. No network requests are required by the viewer. Select one of eight camera presets, orbit by dragging, pinch or scroll to zoom and change speed between 0 and 32 knots. Pause freezes time while retaining orbit controls. H toggles controls and F hides or restores all UI. Resize resets framing.

## Model and water

The original C08 stays intact. The web derivative skips the tie-down mesh, retains vertex colors, uses meshopt compression and combines 34 draws. In the viewer +X is forward, +Y is up and +Z is starboard. The water plane is Y=0. The preparation script expects the original C08 layout and extracts its waterline profile.

A 64 × 64 inverse FFT evolves a directional JONSWAP spectrum across a 160 m tile. Mipmapped slope maps add the smaller scales. The camera sees a distorted planar reflection, procedural sky and a static shadow map. Contact foam samples the actual beam. The bow crests, spray and two prop wash bands respond to speed. Heave, pitch and roll use a damped fit to 48 water samples. The wake assumes steady straight travel and responds immediately to speed changes. The waterline mask does not deform with roll. This is a visual approximation. Full storm weather and PBR materials are future work.

## Validation

See measurements.csv for Chromium software WebGL captures at 768 × 432. Each rate covers two synchronous JPEG readbacks after warmup, including rendering and encoding. The JS heap figure is an estimate, excluding VRAM. Results depend on concurrent rendering. They do not predict GPU or phone frame rates. S16 captures preceded the final portrait and aerial framing adjustment. For deterministic capture open with ?qa, call window.shot('Hero',4.24) and read the canvas. The damping state depends on the prior frames.

Reference for wake width, color and stern perspective: [Quarterdeck, p. 11](https://media-cdn.dvidshub.net/pubs/pdf_51621.pdf#page=11). The photo shows a turn, while S16 models straight travel. Compare S12–S15 to see how the white line along the hull breaks into foam and spray. Some softness and repetition remain at close range. The bridge preset looks out from above the island. The model has no furnished bridge interior.
