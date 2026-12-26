# USS Gerald R. Ford | F04 hangar

**25 December 2026** · Built on [F03](Ford-F03.md) · Ship state: March 2023

A lift used to end in front of a closed door. The three doors are open now, and there is a hangar behind them. The living deck uses it: a broken aircraft is towed in, a ready one is pushed out onto the platform.

![Forward starboard lift at the hangar deck: F03 and F04](../Previews/F04/Ford-F04-Compare-Bay.jpg)

![In the integrated viewer: from inside, and from over the water](../Previews/F04/Ford-F04-Viewer.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Web/Ford-F04-Viewer.html](../Web/Ford-F04-Viewer.html) | **Start here.** Offline ship viewer. Choose **Hangar**, then **Move lifts** | 18.4 MB |
| [Models/Ford-F04.blend](../Models/Ford-F04.blend) | Editing, textures packed | 35.6 MB |
| [Web/Ford-F04-web.glb](../Web/Ford-F04-web.glb) | Three.js, 588,296 triangles, 247 draw calls | 11.8 MB |
| [Archives/Ford-F04-full-glb.zip](../Archives/Ford-F04-full-glb.zip) | Unreal Engine and close-ups, 1,150,610 triangles | 77.9 MB unpacked |

Against F03, the web file has 29,382 more triangles, 7 more draw calls and 0.9 MB more download.

## What is new

| Part | Detail |
| --- | --- |
| Openings | The roller doors are gone. The hull was a solid with a pocket behind each lift. The three pockets are one hollow now |
| Hangar deck | 9.48 m above the water, level with a lowered platform (E01). Safety lines, tie-down fittings |
| Walls | Frames every 2.4 m, doors, lockers, hose reels, fire stations, switch boxes |
| Overhead | Beams across, three girders along, pipes, cable trays, four rows of lamps, eight spare drop tanks |
| Two bays | One division door at 142 m, open. The Ford class has two hangar bays, the Nimitz class three |
| Side plates | Two narrow slots beside the starboard lift frames are closed. They would have shown the hangar wall from outside |

## Accuracy

| Item | Basis |
| --- | --- |
| Openings, threshold, height of the hangar deck | Unchanged since E01 |
| Two hangar bays | Published ([Naval Technology](https://www.naval-technology.com/projects/cvn-21/)) |
| Length 182 m, clear height 7.9 m | **Estimates** |
| Width 27.5 m | **Smaller than the real one.** It is the free space inside this hull, between the galleries |
| Everything inside, paint and lamps | **Estimates.** Public photos of the hangar show light walls and overhead, a dark deck and white lamps, no position was measured |

## In the integrated viewer

`Ocean/floods.js` lights everything inside the hangar, aircraft and tractors included: four rows of lamps, and light of the sky only near the openings. By day the lamps are white. At night they are dim and amber, so that little light leaves the ship. Both levels are estimates. Rain does not wet the hangar deck.

## Build

Run [f04.py](../Source/D/f04.py) on Ford-F03.blend, then `export_mat.py F04 web` and `export_mat.py F04 full`.

## Checks

- Lifts, deflectors, wires, barricade and weapons: [results](../Checks/F04), same contacts as F03.
- No opening beside a lift shows the hangar where the hull should be. Rays every 0.2 m along and 0.3 m up.
- All visible meshes are closed and correctly oriented. No glTF Validator errors.
- References for a better look, and what differs from them: [Hangar-References.md](Hangar-References.md).
- **Not tested:** frame rate on a real graphics card or phone, and Unreal import.
