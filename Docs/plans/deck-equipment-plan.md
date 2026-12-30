# Deck equipment plan (pointer)

Full plan with map and positions: https://claude.ai/artifact/4mVVimmthMumz3Gw1uXFAR, tab "Deck equipment".

**Status, 23 December 2026: Q01 tow tractors are finished and on GitHub main, commit dc3e3c4.** Next is Q02, the crash crane.

**28 December 2026: Q03 (carts and fuel tanks) is built as round I35**, branch `feature/deck-weapons`, pull request #48, waits for approval in the dashboard. It also has the weapons, the holdback bars and darker engine holes. Reference: `Stores/README.md` in the repo.

- Bezalel chose on 28 December: loads by the flight plan with a simple change while the camera looks away. People who load the aircraft come later, with H5 (`claude/deck-h5-plan.md`). The rules are in `Ocean/loads.js`.
- The parts are drawn by the viewer from `Stores/`, not from the ship's Blender file.

- 29 items found in the March 2023 photos: 9 tow tractors (A/S32A-49), 1 crash crane (A/S32A-35A), 7 carts and 12 others.
- Rounds: Q01 tractors (done), Q02 crane, Q03 carts and fuel tanks (built as I35), Q04 the rest. D19 and D20 stay reserved for aircraft. D19 follows the last Q round.
- Q01 is built on E01. Report: `Docs/Ford-Q01.md` in the repo.
- Tractors have three versions, like the aircraft plan: full (Blender), near (web, wheels move) and light (web, distant). Light is 806 triangles, or 914 with the start unit. The viewer swaps by pixels per metre: near above 24, light below 20. Added after dc3e3c4, with no Timelapse round because the ship is unchanged.
- Bezalel's rule for Q01: it need not be the most accurate model, but it must be plausible and highly detailed.

## For the next round

- Start from `Models/Ford-Q01.blend`. Tag the Timelapse against `Timelapse/Snapshots/Ford-Q01.blend`, not against the file in Models.
- Put new equipment in a collection whose name starts with 52. The ship exporter skips those.
- Add positions to `Ford/Data/Equipment.json`. The web files for equipment are separate from the ship file.
- Bezalel asked for a light version of the tractors for distant views. `Source/D/light_tractor.py` and the swap code in `Web/index.html` can serve the crane and carts too.

## Open

1. Build Q04 as well? Recommended: decide after Q03, from a render.
2. T8 and T9 have smaller wheels in photo 7694418 and may be another vehicle type.
3. Frame rate on a real graphics card and Unreal import are untested.
