# Paused: aircraft versions and deck layout

Paused on 23 December 2026 until the F/A-18F paint is finished. Nothing here is on `main`.

## Decisions made

- Layout B (flight operations) is the default. Layout A (parked) stays available.
- E-2D and H-60 models come after round D20.
- Aircraft stay in a separate file from the ship, because the airframe license allows non-commercial use only.

## What is ready

- `Placement.json`: positions for both layouts, checked on ship D18.
- `../F18F/Source/versions/wip/versions.py`: builds the medium and light aircraft from the current aircraft file in about 95 seconds. Run `python versions.py ../../../Models/F18F-G04.blend OUT_DIR`.
- Folded width is corrected from 9.64 m to 9.32 m by moving the fold hinge. The spread wing does not change. The correction lives in `base.py`, not in the G04 file.

## What is not done

- The new meshes have not been looked at in a render. The glTF exporter also warned that the light mesh is not valid. Fix that first.
- The full version with fewer draw calls, the compressed GLB files and the swap between versions do not exist yet.
- Rounds D19 and D20 have not started. No Timelapse round was recorded.

## To keep the paint easy to add

The script bakes the paint again on every run. This works without changes if the finished aircraft keeps:

1. the material named `airframe` and its current UV map
2. image names `basecolor.png`, `normal.png`, `roughness.png` and `metallic.png`, at 4096 pixels
3. the existing object names and origin

Markings added as separate meshes or new materials are also possible, but `versions.py` then needs a small change.

The layout scripts contain absolute paths. Edit them before use.
