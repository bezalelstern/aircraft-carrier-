# Flight deck panel, the one environment for everything

Updated 24 December 2026, 17:15, round **I13** with ship F02 and sea S51. Reference: `apps/experience/README.md` in the repo. A count of every mechanic, motion and sound, and which are in this page: `Docs/Mechanics-and-Sounds.md` in the repo.

**I11** (E-2D and MH-60) and **I13** (ship sway, wheels fitted to the deck, wet spray, rubber marks: `apps/experience/MOTION.md`) are in. **I12** (deck sound) waits for Bezalel's approval by ear on branch `feature/deck-sound`. The private page runs I13 together with I12 and sea S51.

**One branch for I14, I15, I16, I17 and F03** since 24 December, 20:00, agreed with Bezalel: `release/i17-f03`, commit 466d46b, pull request #13, review `release-i17` in the dashboard. Preview: https://claude.ai/artifact/BzNctfDtb1mtydrAp9nF6J. It replaces the separate reviews of I14 to I17. The merge agent does not merge a round that contains other rounds without an approval. F03 was approved on its own before and may be merged first, which fits: the files are then the same. **I12** (29e8c6c, pull request #11, approved by ear) conflicts with this branch in four files and has to be updated after it. Its parent in the film is then I17.

**I18** (new tires on all aircraft, landing smoke for the E-2D) is on branch `feature/tires`, commit 8577abe, pull request #15, since 24 December, 20:25. It stands on `release/i17-f03` and waits for Bezalel's approval after it. Preview: https://claude.ai/artifact/EeMnxPGDbgShtMSUdCejKz. F/A-18F G08, air wing W05, one shared tire in `Aircraft/Tires` and `Ocean/tires.js`, smoke in `apps/experience/smoke.js`. In the film, I12 then follows I18. The branch history also holds a checkpoint named I17 that was recorded by mistake. The real I17 is the crew round.

**I14** (new tab **Masts**: radars, folding antennas, searchlight) is on branch `feature/masts-panel`, pull request #5, since 24 December, 17:20. It waits for Bezalel's approval in the dashboard. The weapon mounts stay at rest. In the film, I12 follows I14.

**I15** (lights for every model, new panel layout, frame counter) is on branch `feature/lights-ui`, commit 74a3d59 (a fix of the frame counter, which I16 has to take in), pull request #7, since 24 December, 19:25. It stands on I14 and contains the sea fix. It waits for Bezalel's approval. Preview: https://claude.ai/artifact/9hQABf6CKEA5XAKrq36W46. In the film, I12 now follows I15. The new layout replaces the tabs below:

- A rail with **Fly, Aircraft, Ship, Tractors, Lights, Scene**, a drawer beside it, and a player for time, speed and cameras. On an upright phone the rail is a bottom bar. Masts is part of Ship.
- **Lights**: ship, F/A-18F, E-2D, MH-60R, MH-60S, tractors and crew, each Auto, On or Off, and each circuit by itself. New lamps on the tractors, and a beam for the searchlight. Reference: `apps/experience/LIGHTS.md`.
- Frames a second are always shown in the rail.

**I16** (landings of the E-2D and MH-60, air wing W04, camera Tail hook) is on branch `feature/air-wing-landing`, commit a1a1aa1, pull request #9, since 24 December, 19:00. It stands on I15 and contains it. It waits for Bezalel's approval, after I14 and I15. Preview: https://claude.ai/artifact/MhWrgRNMGimTmSk921bZt9. In the film, I12 now follows I16. Flight modes in `flight.js`: `launch` and `landing` for the F/A-18F, `hawk` and `trap` for the E-2D, `helo` and `touch` for the MH-60.

**The private page since 24 December, 19:31:** a preview of I15 (74a3d59, with I14), not merged, and the same build in `deck/` of the dashboard. `main` is a2e070c and still has the old panel. The next run of the merge agent replaces the private page with `main`. I12 is not in it. I12 and I14 conflict in `apps/experience/index.js`, `README.md` and `config/versions.json`. Keep both sides, and I12 as the experience round.

**The 16 texture limit.** On Bezalel's computer (Intel UHD, Direct3D 11) a program may read 16 textures. The sea read 17 and was not drawn at all. Software WebGL allows 32, so no test noticed. Fixed, on `main` since 24 December, 18:16 (pull request #6): the waterline width is row 45 of `hullSlices`. The sea now uses all 16, so a new sea texture has to share an existing one. `tests/experience.py` checks it.

The code of the panel is one file per part since I13: `apps/experience/panels/`.

**Bezalel's goal:** every new version runs in this one page, with this panel. Private page: https://claude.ai/artifact/TDHHJyy8bFzxCc9g7CBUoZ

## What is in it

| Tab | Controls |
| --- | --- |
| Flight | I11: choose F/A-18F, E-2D, MH-60R or MH-60S. Launch from 4 catapults with the detailed afterburner. The MH-60 take off vertically. Landing with a pilot in gusts: wire 1 to 3, bolter or wave-off, by the landing officer or by button. Picture of the landing aid. Film director, cockpit and 21 other cameras, replay |
| Jet | Take control of any parked F/A-18F, afterburner, light circuits, taxi light, approach light. I11: every E-2D and MH-60 folds, spreads, starts its engines and has lights. The E-2D has flaps, ailerons, rudders, launch bar and gear |
| Deck | 3 lifts, 4 blast deflectors, shuttles, barricade, 3 arresting wires, red wave-off lights |
| Tractors | Tow an F/A-18F, drive the 9 tractors |
| Scene | Day, sunset, night, sea, ship speed, mesh view, lens quality, photo, sound volume. S51: the Quality button sets light, medium or high for the models and for the scene, and shows frames a second. Under More: ship lights, floodlights, landing lights |

Models: ship F02, tractors Q01, F/A-18F G07, air wing W03.

## The deck story (I09)

**Flight → Play the deck story.** Aircraft 217 is towed from spot D6, starts, taxis to catapult 2, launches, flies a circuit, lands, clears the landing area and is pushed back, in a loop of 6 min 7 s at 1×. Speeds up to 4×. Reference: `apps/experience/DECK-STORY.md`.

- Decided by Bezalel on 24 December 2026: for now the viewer only watches. The Jet, Deck and Tractors tabs rest during the story.
- 7 safety rules with 29 checks (`rules.js`). A rule that does not agree makes the aircraft wait or fly another circuit.
- Ten rounds in a row pass without a fault in `tests/story.py`.
- Not in it: more than one aircraft, a different approach each round, scrubbing the timeline.

## How a new version gets in

1. A chat pushes a new web export to `main`.
2. The GitHub workflow *Promote new models* builds the viewer, runs the tests and opens a pull request. Bezalel merges it. Or the chat updates `config/versions.json` itself after testing.
3. The private page does not update by itself. A chat builds it with `node Ocean/experience.mjs`, splits it with `node tools/split-page.mjs Ocean/dist/Ford-Experience.html OUT` and updates the page with all the files in OUT. The page declares `downloads`, for the Photo button.
4. A new **moving part** also needs a control in the panel. A new model alone does not add one.

## Not in it yet

Checked against every separate page on 24 December 2026.

Exists on a separate page only:

- The pilot's view as an inset picture (`Landing/`)
- The daylight identification strobe of the F/A-18F (light viewer)
- Wear on and off, and the hull under the waterline (ship viewer). These are inspection tools

Not built anywhere yet:

- A part for the E-2D and MH-60 in the deck story, and people who guide the MH-60
- Moving struts of the MH-60 and of the E-2D nose gear
- Sound for tractors and lifts
- Depth of field and motion blur

## Known limits

- Not tested on a real phone or graphics card. All tests ran in software WebGL.
- A launch removes parked aircraft in its way (catapult 1: 5). A flight resets towed aircraft.
- Hawkeyes have no room for spread wings where they are parked. They jump to the landing area.
- The propeller and rotor sound of I11 is computed and was measured for level only. Nobody has compared it with a recording yet.
- The jet sliders have no collision checks.
