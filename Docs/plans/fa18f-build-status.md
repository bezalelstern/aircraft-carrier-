# F/A-18F build status

Updated 24 December 2026. Everything is in GitHub, commit `8301119` on `main`. Current aircraft file on `main`: **G07**. G08 (new tires) waits for approval on branch `feature/tires`. The repository documents are the reference. This page is a pointer.

| Topic | Repository document |
| --- | --- |
| Overview, files, rebuild steps | `Aircraft/F18F/README.md` |
| Controls and `rig.json` format | `Aircraft/F18F/Docs/Rig.md` |
| Lights, nozzles, afterburner jet, sources | `Aircraft/F18F/Docs/Lights-and-Afterburner.md` |
| What was built, checks, estimates, known issues | `Aircraft/F18F/Docs/Build-Log.md` |
| Plan for the full, medium and light versions | `Aircraft/F18F/Docs/Versions.md` |
| Variant rules and photos | `Aircraft/F18F/Docs/Variants.md` |
| Credits and non-commercial license | `Aircraft/F18F/LICENSE.md` |
| Simulation use and files | `Simulation/README.md` |
| Physics, constants, tests | `Simulation/Docs/Flight-Model.md` |

| Stage | Status |
| --- | --- |
| 1. Calibration to F/A-18F photos | Done (G02) |
| 2. Landing gear, doors and wheel bays | Done (G03) |
| 3. Control surfaces, wing fold, canopy, arresting hook | Done (G04) |
| 4. VFA-213 markings, tail code AJ | Done (G05), aircraft 202. The lion is an original drawing, not the squadron emblem |
| Lights, variable nozzles, afterburner jet | Done (G06). Day and night viewer without the ship: https://claude.ai/artifact/Jjuz9GWfJPZCgEtDqqrzUY (public page, still shows G06. The G07 file is `Aircraft/F18F/F18F-Lights-Afterburner.html`) |
| Heavier landing gear, intake with fan, engine interior, calmer lights | Done (G07), 24 December. Bezalel asked for two strong lights: the red and green wing tips. All others are at 22 to 45% |
| New tires, pressed flat on the deck | Built (G08), 24 December, viewer round I18, pull request #15. Not checked: the 1 cm larger main tire against the airframe when the gear is stowed. See `Aircraft/Tires/README.md` |
| 5. Medium and light versions, placement on deck, Timelapse rounds D19 and D20 | Done from G06, commit e2085df. Clear canopy in the light version and deck lights at sea added in S44 |
| 5b. Full version with 80 draw calls or fewer | From 196 to 101 in G07. Not finished |
| 6. Catapult launch and arrested landing | First version done |

## Version plan in short

- Budgets: full 145,000 triangles and 80 draw calls, medium 28,000, light 9,000. **G07 is over budget:** medium 40,170, light 15,281, because gear, intake and exhaust are now drawn properly. Not tested on a real phone. Medium and light are instanced.
- Swap by pixels per metre on screen, not by distance. Swap to full one frame before motion starts.
- All versions share one origin and one parked pose: wings folded, struts at 0.8, everything else 0.
- G06 moved the nozzle flaps from `F18F_Airframe` to `F18F_Nozzle` and added `F18F_Light_*`, `F18F_Exhaust` and `F18F_Plume_*`. The version script leaves out the lights and plumes. `lamps.py` exports the lights to `Web/F18F-Lamps.json`, and the sea simulation draws them. Material `airframe`, its UV map, the image names and the origin are unchanged.
- Medium does not use the base model's own gear. That gear is fully extended and would make the aircraft jump 0.45 m at the swap.

## Timelapse

The flight deck simulation still uses ship D18 and aircraft G05, without the new lights and jet. Aircraft on the ship are in the film since rounds D19 and D20, and at sea since S42, with lights since S44. G07 is at sea since S46. The ship rounds still show G06 (D21).

Interactive page: https://claude.ai/artifact/NSA8xG4KBMBodCSH6ZcFGk
