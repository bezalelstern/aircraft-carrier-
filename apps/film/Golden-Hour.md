# Cinematic Golden Hour

I22 development branch · based on the open I21 film work at `6f5bf1c7e2f6739b3e372a908ce8146ec4659325` (PR #20, which contains #19). The separate close-up crew proposal #21 is independent. Keep the I21 camera and shot list. No sea, aircraft, deck layout, audio, or crew assets need to be replaced.

## Use the preset

Build from the repository root with Node 22+ and the existing dependencies.

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
node --test tests/film.test.mjs tests/golden-hour.test.mjs
```

Open the generated Ocean/dist/Ford-Experience.html. The normal opening stays at Sunset with the original swell. In Scene → Cinematic select **Cinematic Golden Hour**, or append `?time=golden`. Set the sun between 2° and 6° in quarter-degree steps. Default 3.5°. Exposure offsets the current trim by ±1 stop. Choose Play the film to keep the preset across all eight cuts. Toggle Golden Hour off to restore the prior time, or choose Day, Sunset, Night or Home to leave it. The original Film look remains separate.

## Offline capture

Use a new output folder per lighting setup. The Python dependencies are those in the film README. Example for a quick check of a single frame on the current branch

```sh
python3 apps/film/render.py out-golden --golden-hour --elevation 3.5 --ev 0 --still officer:18 --samples 3 --size 640x268
python3 apps/film/grade.py out-golden
```

The renderer records the preset, degrees, exposure offset and resolved shot settings in Manifest.json. Regrading a golden capture reads that manifest. The offline sampler bypasses the live lens so the light multipliers apply once. The existing render command without flags retains the regular film. The launch timeline stays at 360 frames.

## Integration map

- Ocean/main.js saves the previous clock target, shares the modified unit sun direction with the analytic sky, sea and shadow map, and adjusts directional light, environment, PCF radius and fog. The moving ship keeps its existing transforms. The sunset azimuth stays fixed so adjacent cameras agree. Backlighting depends on the camera angle.
- Ocean/daylight.js adds a broad solar reflection to the filtered environment. Reflective materials respond through their existing roughness and normal maps. This is environment lighting, without ray-traced local reflections.
- apps/film/golden.mjs owns the weather curve, distance-dependent haze and eight exposure trims in stops. Storm cover fades warm light and flare. Edit the trims there when changing shot IDs. The camera distance blends the haze from 60 to 160 m. The final ship shot always uses the distant profile.
- apps/experience/controls.html and panels/film.js expose the controls. apps/film/lens.js projects the sun into the live or offline camera. glsl.js tests nine depth samples over the disc before adding veil, streak and ghost to the existing volumetric pass. Geometry that does not write depth cannot completely occlude glare.
- apps/film/offline.js, render.py and grade.py share the live preset with the offline multi-sample pipeline. Offline denoising and live bloom differ slightly.

## Evidence and review gates

The isolated controls passed toggling from day, sunset and night, restoration, optional URL activation, switching with Film look, slider inputs and state updates in Chromium. The six targeted Node tests passed. Python controls and grading were smoke-tested with synthetic pixels. The composition studies use I10 ship scenery, the separate pass-21 crew and the I21 lens with the new golden shader, on software WebGL. They do not demonstrate F04, the new PMREM lobe or the complete I22 build. No physical GPU or phone test is implied.

Before promotion, run the integrated build and browser suite against the latest approved parent. Check rigged aircraft and people against the sky at both elevation limits. In the wide shot look for preserved hull contrast, stable reflections and no abrupt haze transitions. Scrub the eight shots, cover the solar disc with the island, compare storm and calm, and confirm restoring Sunset and Home. Review a multi-sample export and device performance. Then update the integration version and generate the genuine I22 timelapse checkpoint from that tested build following Timelapse/README.md. The development claim is reserved, the shared version and completed history remain unchanged. Register the final tested SHA and dependencies in the dashboard for approval.
