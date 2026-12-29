# Parallel work plan (proposal)

23 December 2026. Written at `main` dc3e3c4 (Q01), last updated 24 December, 17:15, at 765da2f (film: model F02, sea S51, integration I13). Proposed by Claude. Bezalel started with lane 3. Check `main` before starting a lane, because other chats may have moved on.

## Report to the dashboard, and do not merge (new, 24 December, 17:15)

Decided by Bezalel: **every merge into `main` waits for his approval, documents and tests included.** He approves in the [Ford project dashboard](https://claude.ai/artifact/BwHwA2q5vrgzXKFhLuyFG2), and a separate merge agent merges. A working chat pushes its branch, reports start, progress and the finished review to the dashboard, and stops there. How to report: `Docs/Dashboard.md`, on branch `feature/dashboard` until it is merged. This replaces the older lines below that tell a chat to merge or push to `main` itself. For a round ID, look at the dashboard and at `node tools/rounds.mjs`, put the ID in the field `round` of the dashboard task, and add the claim to `config/rounds.json` on your own branch.

## The rule that makes it work

Only one chat at a time edits the ship. Each ship round is a new binary `Ford-*.blend` with one Timelapse parent, so two ship rounds from the same parent cannot be merged.

Everything else can run beside it if it is built as its own file. `Models/Tractor-Q01.blend` is the pattern: build the part alone, then add it to the ship in a short round.

## Claim a round in the repository (new, 24 December, 16:50)

Round IDs are no longer claimed in this document. `node tools/rounds.mjs` in the repo shows the latest rounds, open claims and next free IDs. `node tools/rounds.mjs claim I14 I13 my-branch "Short title"` writes the claim to `config/rounds.json`. Push that file to `main` by itself before the work starts. A branch with a new round and no claim fails its checks. Open claims now: I12 (deck sound, after I13) and F03 (island wear, on its own branch). Next free ship round: F04. For the other tracks, run the command.

GitHub now checks every branch in about a minute. Open a pull request to run the browser tests that the change needs. They ran in 13 to 26 minutes for a change of the whole viewer.

## Lanes that can start now

| Lane | Work | Writes to | Done when |
| --- | --- | --- | --- |
| 1. Ship | **E04 recovery gear (arresting wires, barricade, landing aid) is on `main` since 24 December 2026, commit 865a070. F01 (hull plating, wear, stern bay, helicopter spots) is on `main` since 24 December, 05:24, commit 14625f8, report `Docs/Ford-F01.md`. The integrated viewer uses it since I08, so pull request #2 is no longer needed. F02 (weapons, radars and the platforms under them, parent F01) is on `main` since 24 December, commit d1ecec0, report `Docs/Ford-F02.md`. F03 (island, mast and radomes: paint, plating relief, rust, parent F02, no shape change) is built since 24 December, 19:00, on branch `feature/island-wear`, commit d6f7590, pull request 10, report `Docs/Ford-F03.md`. It waits for Bezalel's approval in the dashboard. Do not start F04 from F02: its parent is F03.** The shared viewer uses F02 since 50645d4 and passes all its tests, but it has no controls for the weapons yet. `Motion.json` has 23 new rows in the group `defense`: `free` holds the safe elevation per train angle, `loop` marks endless turning. The logic to copy is in `Web/index.html`, functions `limits`, `level`, `aim` and `follow`. New model rounds need an ID that sorts after the last one, because `tools/promote.mjs` picks by name. Use F02, F03 and so on, not D or E numbers. The film snapshot carries layout B with G07 and W02. The folder `Landing/` imports `Simulation/Web/sim.js`, `Simulation/Web/deck.js`, `Aircraft/F18F/Viewer/sound.js` and `F18F-rig.json`, so run `Landing/Source/test.mjs` if they change. Its `Web/wire.js` draws a flexible wire on any E04 ship file, and the integrated viewer can use it in place of its overlay wires. F02 references: `claude/e03-weapons-notes.md`. Open: Q02 crash crane, Q03 carts and fuel tanks | `Models/`, Timelapse model track, `Equipment.json` | Round recorded and pushed |
| 1b. Paint and wear below the flight deck (**done on 24 December 2026 as round F01**) | The stern and every part of the ship below the flight deck look too smooth to him. One round that adds paint, wear and surface detail there: rust streaks, stains, plate seams, waterline marks. This is a ship round, so it follows the lane 1 rule | `Models/`, `Web/`, Timelapse model track | Round recorded, seen at sea by day and at sunset |
| 2. Aircraft versions | **G07 done on 24 December: heavier gear, engine interior, calmer lights.** At sea since S46. Medium (40,170) and light (15,281) are over budget. Next: the full version from 101 to 80 draw calls | `Aircraft/` only | Budgets in `Versions.md` met, renders checked |
| 2b. Air wing | **W02 done on 24 December, pushed in 8301119: E-2D wing fold, colors and wear on all three types.** `place.py` and `clearance.py` take `AirWing-W02.blend`. Ship round E04 records them in the model film. Sea round ID S43 was never used. Next, if wanted: C-2A, EA-18G, F/A-18E | `Aircraft/AirWing`, `Aircraft/Layout` | Pushed |
| 3. Ocean | **Current ship and aircraft done, S36 to S42. Sunset, aircraft lights and clear canopies done in S44.** The sunset was ported by hand from the branches `ocean-s36-s39` and `ocean-s40-s41`. Those two branches reuse round IDs that are taken on `main`, so do not merge them. S46 is taken (new aircraft). **S47 to S49 are on `main` since 24 December, 13:38, commit 12f7683: waterline 1.1 m higher on the hull, bow wave and side water (S47), stern wake and Kelvin waves (S48), whitecaps, clear blue water and ship F02 (S49). Sources, measurements and limits: `Ocean/README.md`, section "S47 to S49".** The ship at rest now sits at y = -1.1 (`sink` in `Ocean/draft.js`), so place things on the ship, not at a world height. **S50 (sunset sky, clouds and sun path) and S51 (quality button: light, medium or high for the models and for the scene) are on `main` since 24 December, 17:05, commit 765da2f, merged with I13. All browser tests of the viewer pass on the combination. New: `Ocean/quality.js` and `tests/quality.py`. Tables and limits: `Ocean/README.md`, sections S50 and S51.** S52 is free. Next: moving launch gear at sea | `Ocean/`, `Aircraft/F18F` web files, Timelapse sea track | Film validates |
| 3b. Integrated viewer | **I03 to I06 are on `main` since 24 December, 04:36, commit 25f638f.** I03 director, cockpit and replay. I04 night and mesh view. I05 towing with the taxi light (`apps/experience/TOWING.md`). I06 Hawkeye wing fold, barricade and wires. **Bezalel's goal: every new version runs in this one environment, with this panel.** A round that adds a moving part also adds its control here, or names what is missing. **I07 is on `main` since 24 December, 05:20, commit 6fb114e: ship lights from photos, video and navigation rules, see `claude/ship-lights.md`. `Ocean/nightlights.js` is gone, replaced by `shiplights.js` and `floods.js`. The buttons are in `Ocean/index.html`, `controls.html` did not change.** **I08 is on `main` since 24 December, 10:51, commit 073e00b: detailed afterburner (`burner.js`), the landing model of `Landing/` with pilot, gusts and wave-off, the landing aid in use (`aid.js` drives the lamps of `shiplights.js`), light circuits, ship F01. What is still missing in the environment is listed in `claude/i02-control-panel.md`.** **I09 (deck story, reference `apps/experience/DECK-STORY.md`) and I10 (60 people on deck and a launch crew with a director) are on `main` since 24 December, 13:05, commit 50645d4, together with ship F02. All viewer tests pass on the combination.** **I10 brought the new files `apps/experience/crew.js` and `tests/crew.py`, edits in `index.js`, `flight.js`, `camera.js`, `story.js`, `obstacles.js`, `controls.html` and `Ocean/floods.js`. A launch now starts at -6.5 s. A new viewer round starts from `main` 50645d4 with parent I10. See `claude/deck-crew-plan.md`.** **I11 is finished and pushed since 24 December, 13:30, on branch `feature/air-wing-flight`, commit cc8b00a, parent I10, already merged with `main` 50645d4 (ship F02): lights, turning propellers and rotors, and take-offs of the E-2D and MH-60, with air wing round W03. It is on `main` since 24 December, 15:36, commit 5c24780. New files in `apps/experience`: `airwing.js`, `takeoff.js`, `parked.js` (replaces `hawkeye.js`), `rotorsound.js`, and `tests/airwing.py`. Edits in `index.js`, `camera.js`, `flight.js`, `audio.js`, `crew.js`, `obstacles.js`, `jet.js`, `controls.html`, `Ocean/{wing,lamps,main,experience}`. `flight.subject()` is the aircraft that flies, `flight.guest()` is set only for an E-2D or MH-60. For I12: the rotor sound is one more voice next to the jet and deck sounds.** The branch `integration/i02-motion-contact` was moved by hand into I13. Do not merge it. **I12 (deck sound, steps 0 to 2) is built since 24 December, 14:30, on branch `feature/deck-sound`. Since 16:45 it holds `main` with I13 (commit aba8ae3), and all nine viewer tests pass on the combination. Its film parent is now I13. It waits for Bezalel's approval by ear. New folder `apps/experience/sound/`, `SOUND.md` and `tests/sound.py`, `panels/sound.js` (`hearDeck()`), edits in `audio.js` and `crew.js`. The private flight deck page runs this build together with S50 and S51 (local merge of aba8ae3 and 765da2f, not pushed). The branch itself does not hold S50 and S51 yet. See `claude/sound-plan.md`.** **I13 is on `main` since 24 December, 16:45, commit 00d9225: ship surge, sway and yaw, wheels fitted to the deck, wet spray, rubber marks (`apps/experience/MOTION.md`, `contact.js`, `runway.js`). `apps/experience/index.js` is split: each part of the panel is a file in `apps/experience/panels/`, and they share one `app` object. `index.js` and `flight.js` are free to edit again.** The next free ID is I14 | `apps/experience`, `Ocean/jets.js`, `tests/` | Merged and recorded |
| 4. Photo research | Open points for E02 to E06 | `References/`, one document | Each open point has a source or is marked as an estimate |

Second group, also independent, if there is capacity:

| Lane | Work | Note |
| --- | --- | --- |
| 5. Parts for E02 | Done in round E02 | |
| 6. Hangar interior for E05 | Separate file. Deck level Z 9.48 | Start after lane 4 finds the door layout |
| 7. Propellers and rudders for E06 | Separate file | Start after lane 4 finds blade count and shaft lines |

## Facts checked

- The branch `aircraft-versions-wip` is merged. Work on the aircraft from `main`.
- `config/versions.json` on `main` sets which models the sea and the integrated viewer use: F02, Q01, G07 and W02.
- The branches `integration/flight-deck-i03`, `feature/night-wireframe` and `feature/towing` are merged, with Bezalel's approval. The night branch had also used the ID I03 and became I04. Do not work on these branches any more. Pull request #1 (ship E02 to E04) is no longer needed, because `main` already uses E04.
- The air wing needs more exports for the viewer: `E2D-`, `MH60R-` and `MH60S-<round>-Geometry-web.glb`, each with its `-<round>-rig.json`. From I11 on the promote script waits for the three GLB files.
- The Timelapse chain validates with model F02, sea S51 and integration I13 on `main`. `Ocean/weather.test.mjs` works again since 24 December, 16:45. Reports: `Aircraft/Layout/README.md` and `Ocean/README.md`.
- After each new ship round, run `node prepare.mjs SHIP.glb EQUIPMENT.glb` and `node build.mjs` in `Ocean/`, then record a sea round.
- The flight simulation still uses ship D18. The landing page uses ship E04 and aircraft G07.
- Frame rate of the sea on a real phone or graphics card is untested. The ship takes 280 draw calls there.

## Wait for these

| Work | Waits for |
| --- | --- |
| Launch and landing in the sea scene | The full aircraft version. Ship, equipment, parked aircraft and sea already share one scene in `Ocean/` |

## Avoiding collisions

- Claim the round ID before starting. Only lane 1 takes Q, D, E and F numbers.
- Shared files: `README.md`, `Ford/Data/Equipment.json`, `Ford/Data/Motion.json`, `Web/index.html` and the export scripts. Lanes other than 1 leave them alone and list the needed change in their report.
- Work on a branch per lane. Sync `main`, run the Timelapse check, then merge. Never force push.
- Parts built alone get their `tl_id` when they join the ship. Only that joining round is recorded.
