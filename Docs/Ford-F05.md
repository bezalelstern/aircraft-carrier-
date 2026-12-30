# USS Gerald R. Ford | F05 hangar look

**27 December 2026** · Built on [F04](Ford-F04.md) · Ship state: March 2023

The hangar of F04 was made without a photo beside it. This one follows the Navy photos in [Hangar-References.md](Hangar-References.md). Openings, deck height, width, ends and the places of the lamps are the same.

![The hangar by day and at night in the integrated viewer](../Previews/F05/Ford-F05-Hangar.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Web/Ford-F05-Viewer.html](../Web/Ford-F05-Viewer.html) | Offline ship viewer. Choose **Hangar** | 19.6 MB |
| [Models/Ford-F05.blend](../Models/Ford-F05.blend) | Editing, textures packed | 36.0 MB |
| [Web/Ford-F05-web.glb](../Web/Ford-F05-web.glb) | Three.js, 639,368 triangles, 253 draw calls | 12.7 MB |
| [Archives/Ford-F05-full-glb.zip](../Archives/Ford-F05-full-glb.zip) | Unreal Engine and close-ups, 1,201,682 triangles | 80.9 MB unpacked |

Against F04, the web file has 51,086 more triangles, 6 more draw calls and 0.9 MB more download.

## What changed

| Part | Now | Photo |
| --- | --- | --- |
| Walls | Cream, with a rib every 0.6 m and a frame every 2.4 m. Cable runs, switch boxes, ventilation outlets, yellow brackets, green and round red signs | 8660354, 9756831, 7780912 |
| Along the walls | Crates, shelves, yellow work stands, hose reels, fire stations | 8660354 |
| Overhead | White, a flat beam every 1.2 m, long lamps in line with the beams, thin pipes. The two thick red pipes are gone | 7780912, 9405395 |
| Drop tanks | Six racks of nine in the corners between wall and overhead | 7780912 |
| Deck | Black-brown and worn, broken white and red lines, tie-down cups with a cross | 9405395, 7711216 |

In the integrated viewer (round I33):

- **Night:** strong amber light, bright enough to work by, instead of a dim one.
- **Wear:** grime, rust runs and chipped paint on the walls, soot on the overhead, tire tracks, oil and scrapes on the deck. The viewer draws it (`Ocean/floods.js`), so it is not in the Blender or Unreal files.
- **Tractor:** a low white one, the A/S32A-32 "spotting dolly", that holds the nose wheels between two arms, with its driver at the side and worn paint. There is no tow bar below deck any more. The flight deck keeps its tractors and bars.

## Accuracy

- Colors, sizes and lamps are matched **by eye**. Nothing was measured.
- **Where** a crate, rack, sign or line stands is an estimate. The sign text is only white bars.
- The text and numbers of the tractor are left out. Its seat is further to the side than in the photo, so that the driver clears the nose.
- Width, length and height are still those of F04. The real hangar is wider.

## Still different from the photos

Nobody works in the hangar yet, one aircraft rides a lift at a time, the doors do not close, and no hoses or cables lie on the deck.

## Build

Run [f05.py](../Source/D/f05.py) on Ford-F04.blend, then `export_mat.py F05 web`, `export_mat.py F05 full` and `pack_mat.mjs`.

## Checks

- All visible meshes are closed and correctly oriented. No glTF Validator errors.
- The exchange of two aircraft below deck: no contact, nothing in a wall, the tractor always holds the nose wheels, no jump (`tests/hangar.test.mjs`).
- The day plan of the deck is unchanged.
- **Not tested:** frame rate on a real graphics card or phone, and Unreal import.
