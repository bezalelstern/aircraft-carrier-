# USS Gerald R. Ford | E04 recovery gear

**24 December 2026** · Built on [E02](Ford-E02.md) · Ship state: March 2023

The three arresting wires now pull out and wind back, the barricade rises out of the deck, and the landing aid shows the glideslope. A new page lands an F/A-18F on this gear, with a [flexible wire, a pilot and a moving deck](../Landing/Docs/Mechanics.md).

![Approach, pull-out, the catch from above and a wave-off](../Previews/E04/Ford-E04-Landing.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Landing/Ford-F18F-Landing.html](../Landing/Ford-F18F-Landing.html) | **Start here.** Arrested landing, works offline. [About the page](../Landing/README.md) | 17.8 MB |
| [Web/Ford-E04-Viewer.html](../Web/Ford-E04-Viewer.html) | Offline ship viewer. Choose **Recovery** | 14.9 MB |
| [Models/Ford-E04.blend](../Models/Ford-E04.blend) | Editing, textures packed | 29.4 MB |
| [Web/Ford-E04-web.glb](../Web/Ford-E04-web.glb) | Three.js, 502,064 triangles, 195 draw calls | 9.13 MB |
| [Archives/Ford-E04-full-glb.zip](../Archives/Ford-E04-full-glb.zip) | Unreal Engine and close-ups, 1,071,528 triangles | 70.7 MB unpacked |
| [Ford/Data/Motion.json](../Ford/Data/Motion.json) | Limits and timing of every moving part | |

The new parts add 36,832 triangles and 37 draw calls to the web file.

## What the photos changed

![Deck: overhead photo and model](../Previews/E04/Ford-E04-Compare-Deck.jpg)

| Item | Before E04 | Now |
| --- | --- | --- |
| Wire housings | Round domes, up to 1.5 m from their place, one missing. Wires ended at plates | Flat bolted housings at the measured points. Each wire runs from housing to housing |
| Wire spacing along the landing line | 12.39 and 25.30 m from wire 1 | 12.27 and 25.18 m |
| Dashed foul lines | About 2.7 m too close to the landing area, with extra rows across it | 116 dashes on three measured lines. The extra rows are gone |
| Barricade | Not modeled | Two recesses with striped borders, stanchions and a net |
| Leaf springs under the wires | Four plain blocks on each wire | Two bright springs, 6.1 m from the centre line on each side |
| Plates in the pull-out path | Dark strips up to 1 m off, with the white lines cut around them | Eight brown steel plates with measured corners, and the white lines are whole again |
| Wear | Even paint between the wires | Rust under each wire and a scraped centre line |
| Landing aid | A plain cabinet | Lens column, green and red lamps, and a screen that wraps round the platform |

![Landing aid: photos and model](../Previews/E04/Ford-E04-Compare-Landing-Aid.jpg)

## Motion

| Part | Motion ids | Range | Time |
| --- | --- | --- | --- |
| Arresting wires | `wire_1` to `wire_3` | 0 to 105 m | 3.2 s out, 20 s back |
| Barricade | `barricade` | 0 to 88° | 8 s |
| Ball of the landing aid | `landing_ball` | ±0.935 m, equal to ±0.85° | |

A wire is two straight halves between the housings and the hook. The couplings stay 14.6 m from the hook, so they travel with it. The net appears only when the stanchions pass 70°, because it would cut through the housings of wire 3 below that angle. It has a scale of 0.001 in the GLB until then.

In Blender, change **run_m** on `RIG | Wire_1_Hook`, **angle_deg** on `RIG | Barricade_Port` or **glide_m** on `RIG | Landing_Ball`. In the browser console, use `ford.pose('wire_2', 60)`.

## Accuracy

| Item | Basis |
| --- | --- |
| Housing positions | Overhead Navy photo 7694421, March 2023. The housing of wire 2 on the starboard side is hidden by the mast and was placed by symmetry |
| Housing shape, cable, couplings | Navy video 725279, wire test of 22 November 2019 |
| Steel ramps beside the housings | Seen in 2019. The 2023 photo shows none, so they are left out |
| Recess outline and small painted patches | Photo 7694421 for size and place, video 725279 for colors |
| Fourth pair of housings | In the photo. That it serves the barricade is an inference |
| Pull-out of 105 m | Flight model run of 100 m plus a margin. A Navy report gives about 340 ft (104 m) |
| Wire return, barricade raise time | **Estimates** |
| Stanchions, hinges and net attachment | Plausible design. Net material from photos 8617531 and 8628671 |
| Landing aid layout | Photos 7694413 and 38-Forward. The number of lamps and lens cells is an estimate |
| Helicopter spot markings forward of the wires | Still 1.2 m off, found in this round and **not corrected** |
| Leaf springs | The photo shows white ticks 1.8 m long. That they are the springs is an inference |
| Red dashes between the white ones | Clear in 2019, almost gone in 2023, not modeled |

## Checks

- Wires at 43 positions, stanchions at 45 angles. The stanchions touch only their bearings. Wire 3 brushes the shuttle of catapult 3 at 90 m of pull-out, when that shuttle is parked aft. [Result](../Checks/E04/recovery-clearance.txt).
- The net crosses the wire 3 housings below 70°, where it is hidden.
- Deflectors, shuttles and lifts still move without new contact. [Launch](../Checks/E04/launch-clearance.txt), [lifts](../Checks/E04/lift-clearance.txt).
- Both aircraft layouts still fit, with no contact.
- All visible meshes are closed and correctly oriented. No glTF Validator errors.
- Tested in headless Chrome, also at phone size. Frame rate on a real graphics card and Unreal import are untested.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped |
| --- | --- | ---: | ---: | ---: | ---: |
| E04 | D21 | 83 | 28 | 0 | 64 |

The film snapshot carries the parked aircraft of layout B, now rounds G07 and W02, as every round after D21 must. The newer aircraft account for 8 of the removed and 54 of the reshaped objects. It is therefore for non-commercial use only. `Models/Ford-E04.blend` has no aircraft.

## Rebuild

Run [wear_e04.py](../Source/D/wear_e04.py) for the wear map, then [e04.py](../Source/D/e04.py) on Ford-E02.blend. They need `opencv-python` and `shapely`. The second also writes the new rows of Motion.json. Then run `recovery_clearance.py`, `launch_clearance.py`, `export_mat.py E04 web` and `export_mat.py E04 full`.

## Sources

U.S. Navy imagery, public domain, through DVIDS: video 725279 · photos 7694421, 7694413, 8617531 and 8628671.
