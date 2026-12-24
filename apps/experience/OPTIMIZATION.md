# Performance: measurements and plan

Measured on I02 with software WebGL at 1280×720. Draw calls and triangles come from `renderer.info`: the main and mirrored passes, without the shadow pass. **No frame rate was measured on a graphics card or a phone**, so the gains below are expectations to verify.

## Measured

| Case | Draw calls | Triangles |
| --- | ---: | ---: |
| Whole ship | 294 | 1.44 M |
| Deck view | 279 | 1.50 M |
| No aircraft, deck view | 259 | 1.15 M |
| 34 parked aircraft, deck view | 279 | 1.71 M |
| One jet under control | 434 | 1.55 M |

- The parked aircraft are cheap in calls because they are instanced.
- The full F/A-18F file has 196 draw primitives and 28 materials. The plan's budget for it is 80.
- The ship file has 158 primitives and 35 materials. It is drawn again for the reflection.
- The build is 27.3 MB, 15.3 MB gzipped. Embedded models are 18.5 MB before base64.

## Done in I02

- Deck support is a grid built once. Ray tests made the first Launch block for 2.1 s. It now takes 0.06 s on the same machine, and driving needs no ray test.
- Only the tractor that moves leaves the instanced set.

## Next, in order

| # | Change | Where | Expected effect | Effort |
| --- | --- | --- | --- | --- |
| 1 | Merge the full jet by material inside each rig node (stage 5b of the aircraft plan) | Aircraft export | Removes most of the 155 extra calls of an active jet | Medium |
| 2 | Merge static ship meshes by material at load time, leaving moving nodes alone | Ocean/carrier.js | Perhaps 158 primitives to about 60, in both passes. The ship file does not change | Medium |
| 3 | Reflect only hull, sponsons and island | Ocean/sea.js | Fewer calls in the mirrored pass | Small |
| 4 | Redraw shadows at 15 to 20 Hz while something moves | Ocean/suncast.js | Today any motion redraws the whole shadow map every frame | Small |
| 5 | Solve the landing in a Web Worker, or during idle time | flight.js | Removes a pause of 0.4 s here, likely longer on a phone, when a condition changes | Small |
| 6 | Simplified ship for distant cameras | Ocean | Fewer of the 1.15 M ship and sea triangles | Large |
| 7 | Load the jet and its sounds on first use, and serve compressed files where a server exists | Build | Faster start. A single offline file limits this | Medium |

Start with a frame timing on the target phone. It tells whether draw calls, triangles or pixel fill limits the frame, and that decides between items 1 to 3 and the pixel ratio in `Ocean/sharpness.js`.
