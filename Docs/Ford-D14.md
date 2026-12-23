# USS Gerald R. Ford | D14 wear

**23 December 2026** · Built on [D13](Ford-D13.md) · Ship state: March 2023

D14 adds rubber, soot, oil, rust and paint aging, placed from five U.S. Navy photographs taken in March 2023. The only shape change is one small mesh that closes gaps between white deck markings.

![Photographs beside the model from the same cameras](../Previews/D14/Ford-D14-Photo-Comparison.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Models/Ford-D14.blend](../Models/Ford-D14.blend) | Editing, textures packed | 24.5 MB |
| [Web/Ford-D14-web.glb](../Web/Ford-D14-web.glb) | Three.js, 463,178 triangles, 102 draw calls | 8.47 MB |
| [Web/Ford-D14-Viewer.html](../Web/Ford-D14-Viewer.html) | Offline viewer with a **Wear** switch | 11.9 MB |
| [Archives/Ford-D14-full-glb.zip](../Archives/Ford-D14-full-glb.zip) | Unreal Engine and close-ups, 1,046,234 triangles | 69.8 MB unpacked |

## How the wear is stored

Three maps hold the ratio between worn and clean paint. They multiply the paint color through a second UV set. The plan called for a transparent layer over the ship. That was rejected because Three.js and Unreal Engine blend transparency differently, and thin layers can flicker.

| Map | Covers | Detail |
| --- | --- | --- |
| `Wear_Deck.jpg`, 4096 × 1024 | Flight deck and all markings | 8 cm per pixel |
| `Wear_Hull.jpg`, 4096 × 1024 | Both hull sides and the stern | 8 cm along the hull, 5 cm at the stern |
| `Wear_Island.jpg`, 2048 × 2048 | Four island faces | 4 cm |

- Roughness and surface relief still come from the shared tiles of D13, so close views stay sharp.
- **To remove the wear**, use the shared `BaseColor` tile in place of the wear map. The viewer's **Wear** button does this. Base colors corrected in D14 stay corrected.

## Where the wear comes from

| Area | Method | Basis |
| --- | --- | --- |
| Flight deck | Photo 7694421 was projected onto the model. Aircraft, shadows and markings were removed | 37% of the deck is measured directly. The rest is filled from its surroundings |
| Landing area | Rubber band and skid marks. Deck tone falls to about 0.39 of clean deck | Measured. The finest streaks are generated |
| Blast deflectors | Tan panels with a soot spot, one pattern per panel | Measured, with gaps filled where aircraft or shadows cover a panel |
| Catapult tracks | Gray-tan, with stains | Measured |
| Hull and stern | 161 run-down marks in total, including the island. Position, length, width and strength were detected in the photos | Most from 2023. Positions on the forward port side come from a 2017 photo, at 0.6 strength |
| Starboard lifts | Rusted guides, sills and streaks | Traced by eye from photo 7694412. Port side is an estimate |
| Island paint | About 10% warmer than the hull, slightly pinker above the bridge | Measured on sunlit faces, balanced on white deck paint in the same photo |
| Paint mottling | About 4% variation at 1 m scale | Measured amidships |
| Overboard outlets, salt line, growth at the waterline, touch-up patches | Drawn | Outlet positions from photos. The rest are estimates |

Photo 17 shows heavy rust, but it was taken in May 2026. It was not used for wear.

## Corrections to earlier rounds

- **Blast deflectors:** D13 made them dark gray-brown. That was wrong, because the sample mixed clean panels with soot. They are tan again, with the soot in the map.
- **Catapult tracks:** gray-tan, not white.
- **White markings:** duller, reflectance 0.50 instead of 0.60.
- **Anchors:** gold. Photos from 2017, 2023 and 2026 show gold anchors.
- **Lift guides:** rusted steel.
- **Starboard quarter deck:** gray. Only the port quarter deck is buff.
- **Marking joints:** gaps between white lines are closed over 2.4 m². A very faint seam can still show at one joint.

## Checks

- All 5,649 visible meshes are closed, correctly oriented and connected to the ship.
- The timeline manifest shows one mesh added, none removed, moved or reshaped, and 3,280 with a new color.
- The full GLB and the uncompressed web GLB have no glTF Validator errors. Their warnings all concern tangents that the engine generates.
- The comparison above uses the solved photo cameras. Sun direction and exposure in the renders were set by eye, so it checks placement and relative tone, not exact brightness.

## Known limits

- Deck detail below 17 cm is generated, because that is the resolution of the overhead photo.
- The starboard and front faces of the island have few usable pixels in 2023. Light rust there is an estimate.
- Small fittings on the deck edge have clean paint.
- The deck reads slightly lighter than in some photos. Exposure in the photos does not allow a firmer value.
- Frame rate on a real GPU and import into Unreal Engine are still untested.

## Unreal Engine

The full GLB contains both UV sets and JPEG textures. Check that the base color texture uses the second UV channel, and that normal and roughness use the first.

## Rebuild

The files in `Source/D/wear` run in this order: `wear_grid.py` and `wear_top.py` (Blender), `detect.py`, `curate.py`, `deckmask.py`, `wearmaps.py`. Then run `d14.py` on Ford-D13.blend and `export_mat.py D14 web`. The measuring scripts contain paths from the build machine and need editing first. All detected marks are in [Checks/D14/streaks.json](../Checks/D14/streaks.json).
