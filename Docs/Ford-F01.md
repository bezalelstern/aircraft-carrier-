# USS Gerald R. Ford | F01 hull and stern

**24 December 2026** · Built on [E04](Ford-E04.md) · Ship state: March 2023

The ship below the flight deck was smooth. It now has welded plating, weather marks, and the small openings and covers seen in the photos. The stern bay is rebuilt, and the helicopter spots on deck are in their real place.

![By day and at sunset, in the project's sea scene](../Previews/F01/Ford-F01-At-Sea.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Web/Ford-F01-Viewer.html](../Web/Ford-F01-Viewer.html) | **Start here.** Offline ship viewer. **Wear** switches the weather marks | 15.5 MB |
| [Models/Ford-F01.blend](../Models/Ford-F01.blend) | Editing, textures packed | 31.5 MB |
| [Web/Ford-F01-web.glb](../Web/Ford-F01-web.glb) | Three.js, 521,702 triangles, 206 draw calls | 9.57 MB |
| [Archives/Ford-F01-full-glb.zip](../Archives/Ford-F01-full-glb.zip) | Unreal Engine and close-ups, 1,084,016 triangles | 72.7 MB unpacked |

The web file grows by 0.4 MB, 19,638 triangles and 11 draw calls.

**The name:** rounds after E04 need an ID that sorts after it, because `tools/promote.mjs` picks the newest model by name. F stands for finish. The plan's E03, weapons and sensors, will be F02 for the same reason.

## What changed

![Hull: photos and model](../Previews/F01/Ford-F01-Compare-Hull.jpg)

| Area | Before | Now |
| --- | --- | --- |
| Hull plating | Thin lines on a flat surface | A repeating relief with welds, and plates that sag slightly between the frames |
| Paint | 4% tone variation at 8 cm per pixel | Rain marks, touch-up patches, dirt and rust along welds, 4 cm per pixel on the sides and 2 cm at the stern. The web file holds half of that along the ship |
| Waterline | Even black band | Salt, fender scuffs, growth and chalk |
| Overboard discharges | Small boxes, 1.4 m too high | 30 ribbed covers |
| Vents and windows in the sides | A few on the bow | 45 added |
| Small round outlets | A few, not at the measured places | 38 |
| Working bays in the sides | As bright inside as the hull | Dark lining |

![Stern bay: photo and model](../Previews/F01/Ford-F01-Compare-Stern-Bay.jpg)

The stern bay had a row of posts in front of black panels. The photos show one post, an enclosed trunk with doors, a mezzanine with a machinery box, and a brown working deck.

![Helicopter spots: photo above, model below](../Previews/F01/Ford-F01-Compare-Helicopter-Spots.jpg)

The old spot lines stood 1.5 m too far to starboard and had another shape. Spots 3 to 6 now follow the overhead photo, with 28.85 m between them. The spot on the port lift moves with the lift.

## Accuracy

| Item | Basis |
| --- | --- |
| Frame spacing, 1.22 m | Measured in two photos of opposite sides. Both give the same value |
| Weld heights: 3.55, 6.2, 9.1, 11.45, 14.0 and 16.75 m | Measured on both sides and at the stern |
| Vertical welds, depth of the plate relief | **Estimates.** The relief is about a third stronger than calculated, so that it stays visible |
| Openings, covers, outlets, port side pipe | Read in photos from 2017, 2023 and 2026, unrolled onto the model. Expect errors of about 0.3 m |
| Rust and dirt runs | 136 detected in earlier rounds, 11 added from the 2017 photo at reduced strength. The runs under fittings and galleries, the patches and the waterline marks are **drawn** |
| Heavy stains in the 2026 photo | Not used. The model shows March 2023 |
| Stern bay | Main points found from two photos, which agree within 0.2 to 0.4 m. Cabinets on the back wall, pipes and everything hidden are plausible, not measured |
| Spot number 7 | An aircraft hides the number in the photo. 7 is an inference |

## Checks

- All visible meshes are closed and correctly oriented. No glTF Validator errors.
- The three lifts still move without contact. Deflectors, wires and barricade show the same contacts as in E04. [Results](../Checks/F01).
- Viewed in headless Chrome in the ship viewer, and in the sea scene by day and at sunset. **Not tested:** frame rate on a real graphics card or phone, and Unreal import.
- `config/versions.json` is unchanged. The promotion workflow proposes F01 for the shared viewer.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped | New appearance |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| F01 | E04 | 56 | 88 | 0 | 2 | 601 |

The film snapshot carries the parked aircraft of layout B and is for non-commercial use only. `Models/Ford-F01.blend` has no aircraft.

## Rebuild

Run `hullplate.py`, then `wear_hull.py`, then [f01.py](../Source/D/f01.py) on Ford-E04.blend. They need `opencv-python`, `numpy` and `shapely`. The stern blotches need the unrolled photo from the build machine. Without it, the script leaves them out and says so. Then run `export_mat.py F01 web` and `export_mat.py F01 full`.

## Sources

U.S. Navy photos, public domain: 7694412, 7694413, 7694418 and 7694421 (March 2023), the port and starboard views of 2017 listed in the [reference index](../Ford/START.html), and photo 17 (2026).
