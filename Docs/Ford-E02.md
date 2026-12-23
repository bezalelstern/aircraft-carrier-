# USS Gerald R. Ford | E02 launch gear

**23 December 2026** · Built on [Q01](Ford-Q01.md) · Ship state: March 2023

The four jet blast deflectors now rise to 50° on folding arms, and the four catapult shuttles run their full stroke. The web viewer plays the whole launch cycle for each catapult. No aircraft is attached yet.

![Deflector: video frames and model](../Previews/E02/Ford-E02-Compare-Deflector.jpg)

[Watch a deflector rise and a shuttle launch (video, 10 s)](../Previews/E02/Ford-E02-Launch.mp4)

| File | Use | Size |
| --- | --- | ---: |
| [Models/Ford-E02.blend](../Models/Ford-E02.blend) | Editing, with tractors from Q01, textures packed | 28.6 MB |
| [Web/Ford-E02-web.glb](../Web/Ford-E02-web.glb) | Three.js, 465,232 triangles, 158 draw calls | 8.52 MB |
| [Web/Ford-E02-Viewer.html](../Web/Ford-E02-Viewer.html) | Offline viewer with lifts, catapults and tractors. Choose **Launch** | 14.0 MB |
| [Archives/Ford-E02-full-glb.zip](../Archives/Ford-E02-full-glb.zip) | Unreal Engine and close-ups, 1,045,476 triangles | 69.0 MB unpacked |
| [Ford/Data/Motion.json](../Ford/Data/Motion.json) | Limits and timing of every moving part | |

The moving parts add 25,700 triangles and 31 draw calls to the web file.

## What the footage changed

The plan estimated several of these values. Video of the ship corrected them.

| Item | Plan | From video and photos |
| --- | --- | --- |
| Raise time | 6 s | About 3 s, in two separate shots |
| Lifting arms | Two per pair of panels | Two per panel, 12 for each deflector |
| Arm type | Not known | A strut and a crank with a knee that folds forward |
| Underside | Ribbed | 3 by 7 cells for each panel, cream paint |
| Edge | Not known | Red and white stripes on the top and side edges |
| Shuttle | Plain block | Two tall horns behind a long, low nose |

![Shuttle: Navy photo and model](../Previews/E02/Ford-E02-Compare-Shuttle.jpg)

## What was built

- **Deck pits.** Four real openings in the deck, with walls, a floor and a slot under each pair of arms.
- **Deflectors.** Six ribbed panels each. The top plates and seams from D03 are unchanged, so the closed deck looks the same.
- **Arms.** 48 struts and 48 cranks. Their lengths were fitted to six video frames, and the knee almost straightens at 50°.
- **Shuttles.** New shape, 1.2 m long and 0.27 m high. Each one follows its own slot.

## Motion

| Part | Motion ids | Range | Time |
| --- | --- | --- | --- |
| Deflectors | `deflector_1` to `deflector_4` | 0 to 50° | 3.2 s |
| Shuttles | `shuttle_1` to `shuttle_4` | 0 to 103.6 m | 3.1 s out, 15 s back |

A shuttle accelerates evenly for 91.4 m, then brakes over 12.2 m. The **Launch** button raises the deflector, fires the shuttle, lowers the deflector and returns the shuttle. A shuttle started this way fires only when its deflector is fully up.

In Blender, change **angle_deg** on `RIG | JBD_1` or **stroke_m** on `RIG | Shuttle_1`. The arms follow by themselves. In the browser console, use `ford.launch(1)` or `ford.pose('deflector_1', 30)`.

Every deflector is one motion. The real panels rise in pairs, and the Blender objects are already split that way: A, B and C.

## Accuracy

| Item | Basis |
| --- | --- |
| Raise angle, 50° | US patent 8360361, and a side view in NATO video 865184 |
| Raise time | Measured in the same video. Its playback speed was not confirmed. The lowering time is assumed to be equal |
| Panels, ribs, arms and stripes | Navy video 876281, 8 March 2023, and photo 6034009, January 2020 |
| Arm lengths and pivots | Fitted to video, about 0.1 m of error |
| Shuttle shape | Navy photos 1929748 and 9461207 |
| Stroke, 91.4 m, and end speed, 130 knots | Published figures for the electromagnetic catapult |
| Braking distance | From the length of the slot in the model |
| Shuttle return, 15 s | **Estimate.** No footage showed it |
| Pit depth and the parts below the floor | Plausible design. The slots hide them |
| Small fittings on the top edge of the panels | Visible in video, not modeled |

## Checks

- Each deflector was checked at 26 angles and each shuttle at 105 positions. They touch only their own hinges and bearings. See [the result](../Checks/E02/launch-clearance.txt).
- No tractor stands in the way of a deflector or a shuttle.
- The three lifts still travel without contact. See [the result](../Checks/E02/lift-clearance.txt).
- All visible meshes are closed and correctly oriented.
- Neither GLB has glTF Validator errors. The warnings concern engine-generated tangents.
- The launch cycle was tested in headless Chrome. Frame rate on a real graphics card and Unreal import are still untested.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped |
| --- | --- | ---: | ---: | ---: | ---: |
| E02 | Q01 | 84 | 4 | 4 | 5 |

The moved and reshaped objects are the four shuttles and the deck slab. The four old frames under the deflectors are in the hidden collection `95   E02 | replaced parts`.

## Rebuild

Run [Source/D/e02.py](../Source/D/e02.py) on Ford-Q01.blend. It also writes the new rows of Motion.json. Then run `launch_clearance.py`, `lift_clearance.py 0.5`, `export_mat.py E02 web` and `export_mat.py E02 full`.

E02 parts are in collection 53, because the ship exporter skips collection 52. In the GLB, each moving part of E02 is a clean pivot node with a `_Mesh` child, so compression cannot shift its axis.

## Sources

U.S. Navy imagery, public domain, through DVIDS: [video 876281](https://www.dvidshub.net/video/876281/flight-operations) · [photo 6034009](https://www.dvidshub.net/image/6034009/air-department-jet-blast-deflector) · [photo 1929748](https://www.dvidshub.net/image/1929748/emals-testing-begins-aboard-gerald-r-ford-cvn-78) · [photo 9461207](https://www.dvidshub.net/image/9461207/uss-gerald-r-ford-cvn-78-flight-deck-operations). NATO video through DVIDS: [865184](https://www.dvidshub.net/video/865184/uss-gerald-r-ford-sails-alongside-nato-allies-during-first-deployment). Patent: [US 8360361](https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/8360361).
