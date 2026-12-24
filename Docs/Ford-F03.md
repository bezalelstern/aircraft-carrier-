# USS Gerald R. Ford | F03 island paint, plating and wear

**24 December 2026** · Built on [F02](Ford-F02.md) · Ship state: March 2023

The island was one even gray. It now has the uneven paint, weld lines, rust and dirt of the March 2023 photos, from the deck to the top of the mast. No shape changed.

![Port side: photo and model](../Previews/F03/Ford-F03-Compare-Port.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Web/Ford-F03-Viewer.html](../Web/Ford-F03-Viewer.html) | **Start here.** Offline ship viewer. Choose **Island** | 17.3 MB |
| [Models/Ford-F03.blend](../Models/Ford-F03.blend) | Editing, textures packed | 33.7 MB |
| [Web/Ford-F03-web.glb](../Web/Ford-F03-web.glb) | Three.js, 558,914 triangles, 240 draw calls | 10.9 MB |
| [Archives/Ford-F03-full-glb.zip](../Archives/Ford-F03-full-glb.zip) | Unreal Engine and close-ups, 1,121,228 triangles | 76.3 MB unpacked |

Against F02, the web file has the same triangles, 2 more draw calls and 0.25 MB more download.

## What changed

| Part | Before | Now |
| --- | --- | --- |
| Walls | One tone, 4 cm per pixel | A tone for each surface, 2 cm per pixel |
| Lower walls, up to about 30 m above the water | Same as the rest | Darker, neutral gray. Browner behind the port number |
| Radar housings and tall upper walls | Same as the rest | Faded, with a pink-beige cast |
| Bridge galleries | Same as the rest | A mix of gray, lavender and faded paint |
| Mast, 48 m and higher | **No wear at all.** The old map stopped at 48 m | Own part of the map, 4 cm per pixel |
| Plating | Smooth | Weld lines and frame relief, the same tile as the hull |
| Rust and dirt | A few faint streaks | Runs under platforms, windows, fittings and radar faces |
| Radomes, 13 | Plain | Panel joints, dirt toward the base, a few rust marks |
| Number 78 | Clean white | Chalky and streaked |
| Port warning text | Bright yellow | Faded to tan |

![Forward and starboard: photos and model](../Previews/F03/Ford-F03-Compare-Forward.jpg)

![Aft: photo and model](../Previews/F03/Ford-F03-Compare-Aft.jpg)

![Web viewer, close views](../Previews/F03/Ford-F03-Viewer.jpg)

## Accuracy

| Item | Basis |
| --- | --- |
| Warm shift of the upper paint | **Measured.** Red to green is 5 to 20% higher above 31 m than on the lower walls, in photos 7694413, 7694418 and 7694412 |
| Blotches on the large walls | Measured, where a wall is open to a photo. Port and aft: March 2023. Starboard: 2017, below 34 m only |
| Forward walls | Photo 17 is from 2026, after repainting. It is used at about half strength |
| Which tone a surface has | Read from the photos for the large walls. **Estimated** for small ones |
| Rust and dirt runs | Placed under real edges and fittings of the model. The exact position, length and strength are **estimates** |
| Radomes, undersides and platform floors | **Estimates** |

The photos differ in light and color balance. The tones are therefore ratios inside one photo, not absolute colors.

## Build

| Step | Script in [Source/D](../Source/D) |
| --- | --- |
| 1. Cast an 8 cm grid onto the four faces | `island_grid.py`, on F02 |
| 2. Tones, blotches, rust and ledges from the photos | `island_measure.py`, `island_photo.py` |
| 3. Fittings as sources of runs | `island_fittings.py`, on F02 |
| 4. Paint the map | `wear_island.py` |
| 5. New materials and texture coordinates | `f03.py`, on F02 |

Steps 1 and 2 need the reference photos, which are not in the repository. Their results are stored as `island_marks.png` and `island_drips.json`, so step 4 also runs without them. It then places runs from fittings that a wall hides, too.

[Wear_Island.jpg](../Textures/Wear_Island.jpg) is 4096 x 4096. The web file holds it at 3072 x 3072.

## Checks

- Lifts, deflectors, wires, barricade and weapons: [results](../Checks/F03), same as F02.
- All visible meshes are closed and correctly oriented. No glTF Validator errors.
- Viewed in headless Chrome, online page and offline file. The shared viewer passes its `experience`, `controls` and `quality` browser tests with this ship.
- **Not tested:** frame rate on a real graphics card or phone, and Unreal import. All tests used software rendering.
