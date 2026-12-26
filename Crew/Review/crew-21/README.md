# Crew close-up passes 01–21 — integration handoff

**Start here if you are the Ford project management agent.**

This branch delivers the previously reviewed crew work through local pass 21, including the optional MPFB authoring profiles, close-up material and rig work, crew-to-crew interaction, and the latest foot contact correction. The source files are already installed in their real project paths. There is no second patch to apply on this branch.

**Status:** source handoff for review. Tested in an isolated character viewer. Full current integrated build and real-GPU validation remain open. The changes must go through the existing dashboard review and merge process described in [Docs/Dashboard.md](../../../Docs/Dashboard.md). No main, shared version manifest, construction-film history, or open proposal was modified.

## Baseline and terminology

- Repository: `bezalelstern/aircraft-carrier-`
- Verified main parent: `fbb1e6882ca40cf8770265fdf0ccd1d0f6f1dd89` (I19; ship F03, aircraft G08, airwing W05, deck D21, equipment Q01, ocean S51).
- Local "crew pass 21" is a review counter. It is **not** the official integration round I21. I20 and I21 are independently proposed in PRs #19 and #20. These local crew passes did not produce a complete new integration checkpoint. The management agent should reserve the next legal integration ID after the approved parent is known, build its full scene, and capture the matching checkpoint under the existing rules. Do not use the staged stills below as that checkpoint.
- Retain the ship, water, aircraft, equipment, layout, construction timelapse, default sunset and moderate-to-calm sea settings of the approved version. No external runtime dependencies or replacement assets were added.

## Changed source and ownership

| Path | Responsibility |
| --- | --- |
| [Crew/Web/crew.js](../../Web/crew.js) | Instanced C01 rendering, near-kit fit, body and visor shading, wand mesh and grip, contact solver registration from actual near geometry, shadow offset. |
| [Crew/Web/rig.js](../../Web/rig.js) | 53-bone pose and IK, hand signals, fingers, pilot gaze, wheel inspection, sole height support after the authored pose. |
| [Crew/Web/kit.js](../../Web/kit.js) | Integrated close LOD equipment (headset, microphone, collar, cuffs, radio lead and controls). |
| [Crew/Web/reaction.js](../../Web/reaction.js) | Deterministic per-person glance, wind/launch reaction, busy gating. |
| [Crew/Web/team.js](../../Web/team.js) | Pair selection, staggered response, wheel-contact goal in character space. |
| [Crew/Source/body.py](../../Source/body.py) | Optional body authoring profiles; the normal output remains the default MPFB body. |
| [apps/experience/crew.js](../../../apps/experience/crew.js) | I19 adapter for placement, signals, interaction, contact, gaze and deck surface height. Must be reconciled with I20 before integration. |

The shader and near mesh use existing C01 GLB and motion/texture artifacts. The six binary asset hashes match main exactly (see handoff.json). The repository's existing credits in Crew/README.md apply. No alternate body has been exported or baked. The new details are created in code; do not replace the original GLB or relabel new body assets. Mid/far LODs keep their prior geometry and reduced shading costs.

The archived [earlier review](Passes-09-20.md) describes the prior work. [Passes-01-20.patch](Passes-01-20.patch) is the historical cumulative patch from the I19 source; [Pass-21.patch](Pass-21.patch) is the incremental patch applied afterwards. Both patches are provided only for comparing or selectively porting to another version. Do not apply them again on this branch. The original cinematic strategy is in [Ford-Cinematic-Plan.md](Ford-Cinematic-Plan.md). Its C01–C35 labels describe proposed film-production tasks, not official ship/crew/experience round IDs. Reconcile it with PR #20 before implementation; do not recreate functionality already present there.

## Footing implementation and contracts

- World units are metres. Ship local +X is forward, +Y is up, +Z is starboard; a character faces its local +Z. The deck is local character Y=0. Never derive crew elevation from sea level or camera position. Preserve the moving ship group transform.
- On load, `createDeckCrew` locates the fixed flight-deck meshes with names beginning FlightDeck and materials beginning Non-Skid. It raycasts down in ship-local space at three representative locations, takes the median and uses the existing 20.02 m only if no hit is available. Measured F03/I10 staging deck was 20.002036568 m; the old fixed origin was 17.96 mm above it. Verify the mesh names and surface elevation again for F04 and every promoted asset. Lifts, sloped surfaces and hangar decks are outside this uniform-plane adapter.
- `createCrew` calls `rig.bindSoles(levels[0].geometry)` once, after close-range kit assembly. The solver caches bind-space lower-boot vertices (Y <= 0.169 m, mandatory gear only) and their skin weights. It measures actual skinned support heights, then adds a second constrained leg solve for each person. It retains swing clearance, uses both supports when appropriate, and avoids flattening intentional jog flight. Contact is independent of render LOD; it is a local vertical height correction.
- Call rig.solve only through the existing draw/QA path. Keep the existing planned X/Z footprints from gait.js. Do not replace the planner with a translation per animation frame. The ground correction does not assert lateral no-slip, a full sole orientation constraint, or per-triangle collision.
- The projected shadow plane's lift is 0.002 m. Confirm it on the actual deck depth buffer in both light presets; decals/paint must not become collision surfaces. Changing shadow bias never changes the physical crew origin.
- Hand and head pose must take priority while signalling. Reset b.touch to null outside the inspection window, b.headOnly to zero outside gaze/inspection, and b.busy according to walking, tracking or emergency state. Apply `react` to a freshly evaluated pose once per time sample; do not accumulate lean/yaw between seeks. Then use `exchange` only for stationary mutually visible eligible pairs. `wheelContact` transforms axle-local coordinates into character space and rejects targets outside plausible reach. The fixture in the viewer is not actual aircraft geometry.

## Required reconciliation with concurrent work

At handoff, [PR #19](https://github.com/bezalelstern/aircraft-carrier-/pull/19) (feature/deck-polish, 1f11493913e3524b4d00394fb48df15d5c62ce79) proposes F04/I20, 74 crew, the people planner, hangar and night lighting. [PR #20](https://github.com/bezalelstern/aircraft-carrier-/pull/20) (feature/film-look, 6f5bf1c7e2f6739b3e372a908ce8146ec4659325) builds on that proposal. They are neither merged nor approved by this handoff.

A three-way merge test of the I19, proposed I20 and local pass-21 `apps/experience/crew.js` found **four conflict blocks**. The library/rig/body sources have matching I19 blobs in both proposals. Treat the I20 follower/planner as authoritative when it is approved:

1. Keep I20's imports of the shared people plan, launch-role definitions, follower/track layout, crew capacity 80, `enlist(plan)`, `crowd.grow` and `crowd.pose`. Port only the new deck-surface function from the large conflict near the declarations, and retain the I20 hangar/lift and catapult logic. Do not resurrect I19's removed duplicated definitions.
2. In the enlist/reseat conflict, retain I20's track-based bodies. Adapt pair candidates to its current positions (`p.body.at`), headings, clip and role rather than copying the old I19 pairs array. Re-evaluate eligibility after plan revision and suppress exchanges while moving. Do not assign a second trajectory to a live follower.
3. In update, retain the live/standalone distinction and I20 signal selection/mirroring. Add the pose layers after crowd.pose or the existing non-live pose selection and before draw. Inspect `flight.subject()` and the actual aircraft axle/pilot transforms before deriving the gaze and inspection goals. Preserve I20's director/holdback role mapping (including waist catapults), wand/night ownership and safety distances. Do not use I19's old release timing for a live plan without mapping it to the plan's event clock.
4. In the diagnostic/QA conflict, keep I20's people, route, blocked and joint readbacks that tests expect; add optional pairCount and touch fields only if existing shape remains compatible. Keep the new measured height consistent for `spot()`, joint reporting, gaze and shadow planes.
5. Retest with I20's actual gait.js, plan-based walking, starts/stops, turns, every catapult, multiple parked/towed aircraft, and actual people count. I19 and I20 gait blobs differ; this branch deliberately does not replace gait.js. Confirm `tests/people.test.mjs` and the complete experience tests are green before presenting a dashboard review. Preserve I21 film features and independent construction-film timeline.

Do not merge this branch into main until these conflicts and all relevant checks are resolved through the project dashboard. This is a reversible source delivery, not a release.

## Build and tests

From repository root using the existing Ocean Node dependencies:

```sh
git fetch origin
git switch feature/crew-passes-05-21
npm ci --prefix Ocean
node Crew/Review/crew-21/qa/test-crew.mjs
node Crew/Review/crew-21/build.mjs Ocean/dist/Ford-Crew-21.html
python3 Crew/Review/crew-21/qa/scan.py Ocean/dist/Ford-Crew-21.html
node Ocean/experience.mjs
python3 tests/experience.py
```

For the Python scan, install `numpy` and `playwright` in your test environment and Chromium via the standard Playwright installation; set `CHROMIUM` to the browser binary if the default system Chromium is unavailable. `--recorded-gait` uses the exact archived I19 gait for reproduction. Omit that flag after integration so the check exercises the currently installed gait. `--out output.json` writes new measurements. The isolated viewer can be opened directly as a file, no server required. The [attached snapshot](Ford-Crew-21.html) matches the user-delivered HTML, SHA-256 b45b141f48b2ac66e2c303e40e35454f611f01441c9136ba7696de0feebd4db2. The branch includes reproducible source; use the freshly built viewer for new QA.

The rig test exercises clip sampling, both launch directions, replay, brace timing, mirrored knee motion, gaze isolation, paired response, wheel target and wands. The geometry-aware browser test uses actual skinned close-level boot vertices for all 24 clips, three seeds, 60 samples per simulated second and an 8 m route for walking/jogging. It asserts no non-finite data, no sampled boot crossing the plane by >5 mm, and no frame with both boots raised >5 mm outside the jog.

| Measured check | Original local pass 20 | Corrected pass 21 |
| --- | ---: | ---: |
| Standby minimum vertex height | -19.4 mm | ~0 mm |
| Walking minimum to maximum lower boot | -19.5 to +18.2 mm | -0.1 to +0.1 mm |
| Kneeling minimum to maximum lower boot | -13.2 to +69.3 mm | -0.5 to +3.8 mm |
| Jog minimum vertex height | -24.6 mm | 0 mm |
| Jog samples with both boots lifted >5 mm | 410 | 289 (intentional flight) |

The corrected 24-clip scan reports 22,591 time/seed samples, zero instances of penetration below -5 mm and zero non-jog samples with both boots >5 mm. See [raw data](qa/footing.json), [original log](qa/footing.log) and [retest](qa/retest.log). `qa/baseline.json` is the ten-clip prior subset. Sole-area and knee logs are exploratory; they are not acceptance passes and do not prove knee or whole-sole contact.

## Visual review and known limits

Open the viewer, use Walk / Jog / Standby / Wheel check / Launch officer / Reverse side, scrub, pause, and choose Boots to move the view close to the deck. Try Daylight and Sunset. At 390px width the viewport/control layout was checked in software Chromium, not a physical iPhone. Also inspect face, wands and crew exchange. A stance can have one edge or one vertex in contact while other parts of the sole remain tilted. Still required: full sole orientation and pressure, lateral drift tracking, ankle/hip continuity under blends and turns, knee support, hand-to-actual-gear tests, moving lift contact, crowded integrated scenes, physical phone and GPU performance. The measured lower-boot result is not a general character physics simulation.

Photographs were staged in the older I10 carrier scenery with actual C01 crew; they are close-up composition studies, not evidence of the full I19 scene. Signal, Standby and Deck-contact were rendered after dynamic deck surface sampling and shadow lift correction. Briefing, Safety, Salute, Night and Lookout were rendered with the earlier 20.02 m staging origin. They remain useful for facial detail, gear, color and atmosphere. Use the corrected trio for contact review. Actual camera, rows, time and lighting in qa/corrected-shots.json and qa/shots.json; capture logs in qa/. Earlier user-facing previews and source packages are preserved in the user's Library and need not be integrated as runtime assets.

| Subject | Preview |
| --- | --- |
| Launch officer | ![Signal](stills/Signal.jpg) |
| Full standing | ![Standby](stills/Standby.jpg) |
| Deck height | ![Deck contact](stills/Deck-contact.jpg) |
| Team interaction | ![Briefing](stills/Briefing.jpg) |
| Safety crew portrait | ![Safety](stills/Safety.jpg) |
| Salute | ![Salute](stills/Salute.jpg) |
| Wands in low light | ![Night](stills/Night.jpg) |
| Lookout | ![Lookout](stills/Lookout.jpg) |

## MPFB variants (optional future authoring)

With MPFB configured in Blender, keep the game engine rig, joint names and units. Try `FORD_CREW_PROFILE=compact`, `broad` or `lean`, with a separate output matching the suffix (for example body-compact.blend). Follow Crew/README.md for refitting clothing, rig, levels, textures and motion. Profile selection is implemented; no variant was baked or exercised end-to-end in Blender. Keep the original C01 runtime asset until the new body passes contact and equipment clearance checks.

## Completion checklist for the management agent

- [ ] Verify current branch and open review dependencies (re-fetch before integrating).
- [ ] Register the appropriate dashboard task and prospective round, reserve the ID on the actual approved parent, preserve the snapshot chain, and reconcile pending parallel work.
- [ ] Build and test affected nodes and browser views, including the current integrated experience, people planner, lighting and film. Run the numerical scan on a freshly rebuilt viewer. Verify measured deck height and shadow contact in the current ship.
- [ ] Create the final true integration checkpoint (HTML release artifact, matching JPEG and manifest), regenerate the film and validate round rules. Do not add the crew portrait montage to the ship construction timelapse as a ship construction step.
- [ ] Register the review with the exact reviewed commit, conflicts, paths and checks. Wait for approval and let the designated merge agent merge only that approved revision.

