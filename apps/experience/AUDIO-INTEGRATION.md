# Audio integration handoff

For the Ford project manager and merge agent. Prepared 26 December 2026. This is the integration plan for the aircraft sound work and PA calls. It records the precise source, the current destination, the implementation and the remaining work. It is a handoff for review, not a claim that the new audio is already on main.

## Quick start

- The three code commits are ready as source material, but based on an older viewer. Start a fresh branch from current main.
- Copy six audio assets, two new mixers and their unit tests. Manually port the existing-file changes using sections 3–4.
- Keep the current world mixer, live deck, dashboard process and three existing landing WAVs. Verify the new profiles against them in the full scene.
- Create the scene review and have Bezalel approve the actual integrated build before the merge agent publishes it.

## 1. Source and destination

| Item | Value verified on 26 December |
| --- | --- |
| Repository | `bezalelstern/aircraft-carrier-` |
| Source branch | `feature/aircraft-actuators` |
| Last **code** commit to import | `eada79c8891cfb5b721d83e44b22731d488fd1a1` |
| Common ancestor | `013825405596860431891b1215e4e0bc342e4be7` (I17) |
| Destination inspected | `fbb1e6882ca40cf8770265fdf0ccd1d0f6f1dd89` (main, I19; ship F03, aircraft G08, air wing W05, layout D21, sea S51) |
| Divergence before this documentation | 3 sound commits ahead of the common ancestor; 40 main commits absent from the source branch |
| Release status | Source code and assets pushed. No merge into main or current-scene review. No workflow runs were returned for the source code tip. |

Recheck main, source head, open dashboard tasks/reviews and the current version registry before beginning. The source tip may now also contain documentation. The three immutable implementation commits, in chronological order, are:

1. [97b61f83b0301f24da12ad5cc63366e51c9066a5](https://github.com/bezalelstern/aircraft-carrier-/commit/97b61f83b0301f24da12ad5cc63366e51c9066a5) — aircraft mechanism samples, mixer and pose bindings.
2. [0684e1b64da63733963cc3e02882fafdbe2da20b](https://github.com/bezalelstern/aircraft-carrier-/commit/0684e1b64da63733963cc3e02882fafdbe2da20b) — F/A-18F propulsion, Hawkeye propellers and Seahawk rotors.
3. [eada79c8891cfb5b721d83e44b22731d488fd1a1](https://github.com/bezalelstern/aircraft-carrier-/commit/eada79c8891cfb5b721d83e44b22731d488fd1a1) — five spatial PA calls and tests.

**Important compatibility warning.** Main already contains I12 deck sound and I19 living deck. The source branch does not. Do not restore complete files from the I17 branch over current main. In particular, preserve the world mixer, its spatial physics, existing deck ambience and approved launch impacts, the live deck handler, newer aircraft and tire contact code, and all other changes made after I17. The landing samples were already copied into the integrated viewer before this branch. Their blobs on main and the sound branch are identical.

Use a fresh integration branch based on the latest main and manually port the small integration changes. For an initial diff and reproducible baseline:

```bash
git fetch origin '+refs/heads/*:refs/remotes/origin/*'
git log -1 origin/main
git log -1 origin/feature/aircraft-actuators
git diff --stat 013825405596860431891b1215e4e0bc342e4be7 eada79c8891cfb5b721d83e44b22731d488fd1a1
git diff 013825405596860431891b1215e4e0bc342e4be7 eada79c8891cfb5b721d83e44b22731d488fd1a1 -- apps/experience/audio.js apps/experience/index.js apps/experience/jet.js apps/experience/flight.js
git switch -c integration/aircraft-audio origin/main
```

Use an available branch name and coordinate with the manager. Follow [AGENTS.md](../../AGENTS.md), [Dashboard](../../Docs/Dashboard.md) and the round claim procedure if assigning a scene round. The old branch had no reserved visual round and made no timelapse or model/version edits. Do not assign a historical I-number to it or change the version registry solely to make this handoff appear published.

## 2. What the owner asked for

Keep the mix subtle, realistic and tied to scene behaviour. Prioritize mechanisms the user can see and control. Use references from real aircraft where available, make separate samples for important motions, avoid incessant control-surface servo noise, and keep the already accepted deck sound. On the deck, add occasional distant English announcements as ambience; the voice should not dominate jets, wind or machinery. Provide short MP4 listening comparisons for the owner because inline audio did not play reliably on their phone.

| Sound | Status and intended integration |
| --- | --- |
| Landing approach, main-wheel touch and cable | Already present in main (`approach.wav`, `touch.wav`, `cable.wav`). Preserve. Check interaction with the revised engine. |
| Wing fold, canopy, landing gear, hook, launch bar | New motion-driven motor and lock sounds. Sound follows the actual pose, including manual operation with engine off. |
| Flaps, MH-60 rotor fold and stabilator | New/updated motion-driven travel sounds. No loud impact for ordinary flap or stabilator movement. |
| F/A-18F turbofans and afterburner | New flight-recording textures and revised thrust/low-frequency balance; retain modeled burner light-off. |
| E-2D propellers | Two staggered sample loops blended with physical blade-passing tones and load/spool. |
| MH-60R/S rotors | Sample loop blended with modeled main/tail rotor tone and load/spool. |
| Deck PA | Five brief nonurgent announcements, band-limited and reflected, randomized and spatially attenuated. |
| Sea, wind, hull, island fans, other deck engines, tractors, EMALS, steel hits, cockpit launch pushes | Existing I12/I19 audio. Preserve. |
| Other sounds missing from main | Lifts, barricade, other individual ship sounds and additional dialogue were not implemented here. |

## 3. File inventory

Paths below are relative to the repository root.

| Path | How to port |
| --- | --- |
| `apps/experience/actuators.js` / `actuators.mp3` | Copy as a pair; `mechanismMixer(ctx, output, buffer)` returns `frame(rows, dt, inside)` and `reset()`. |
| `apps/experience/deck-pa.js` / `deck-pa.mp3` | Copy as a pair; `deckPA(ctx, output, bank, random?)` returns `update(distance, side, muted)` and `quiet()`. |
| `apps/experience/fan.mp3`, `thrust.mp3`, `props.mp3`, `rotor.mp3` | Copy four propulsion samples. |
| `Aircraft/F18F/Viewer/sound.js` | Apply the optional `rec.exhaust` enhancement; retain compatibility for existing callers that supply only idle and turbine. |
| `apps/experience/rotorsound.js` | Port optional `samples` argument, blended bed loops and adjusted computed-layer weights. |
| `apps/experience/audio.js` | Manually integrate into main's I12 world-aware builder, wrappers, reset and offline renderer. |
| `apps/experience/index.js`, `jet.js`, `flight.js` | Port pose information and motion sampling, reconciling I19 live-deck changes. |
| `tests/actuators.test.mjs`, `tests/deck-pa.test.mjs` | Copy both; extend integrated tests on latest main. |
| [ACTUATORS.md](ACTUATORS.md), [PROPULSION.md](PROPULSION.md), this file | Keep the provenance, descriptions and acceptance criteria together. |

The six new runtime assets total **497,052 bytes before bundling**. The following are Git blob SHA-1s, not file SHA-256s; compare with `git hash-object apps/experience/<file>` if validating the exact source files. All are ordinary MP3 blobs, and the build already embeds MP3 and WAV using esbuild's binary loader.

| File | Bytes | Git blob SHA |
| --- | ---: | --- |
| `actuators.mp3` | 80,924 | `325cde95dcffce3e08d57b36bb53d44a6b578734` |
| `fan.mp3` | 70,892 | `0549fd2d438c9376f7e0b81ca43fb2fdbf7a75ef` |
| `thrust.mp3` | 80,396 | `70aa2c8ad6b277d82d108e2d39bff4a92bd0eca4` |
| `props.mp3` | 83,852 | `5bc6912b4504f4ba5fdb3d54ea9f43e4e7966ad1` |
| `rotor.mp3` | 80,396 | `271e3ca24054190a3e5af7b00159f3ae7ebb7fc7` |
| `deck-pa.mp3` | 100,592 | `d63eaf9beae3b924578905272109dc064113786d` |

No external runtime URL or extra package is required. Import decoded assets in the integrated viewer. Keep the previous `Aircraft/F18F/Viewer/sound/idle.mp3` and `turbine.mp3` for standalone callers and the existing deck world recording bank unless separately reviewed. Do not delete those files. The three landing WAV blobs match between main and source: approach 10.000 s, touch 1.161 s, cable 3.214 s. They are not part of the new six assets.

## 4. Mixer and control integration on current main

### 4.1 Preserve the existing world

At the inspected main commit, `createAudio()` builds `pre -> final soft knee -> loud -> destination`, constructs `audio.world = createDeck(c, pre, recordings)`, and sends the flying jet through `jetOut` (gain 2.1) into pre and the world reflection bus. It wraps `audio.engine`, `audio.deck` and `audio.rotor` with masking/impact behaviour. `audio.over()` drives the deck's ducking. `audio.render()` swaps audio contexts to render test frames.

Add the mechanism and PA buses to the **same** master path before its limiter, independently of the aircraft engine volume, and retain this world, mixer, master volume, ducking, impact and reflection logic. The new source branch used pre for those additional buses. Check gain levels again against main's louder jet mix. Integrate ambience masking for the PA only if listening indicates it is needed. Never duck the jet or existing bed just to make the PA clearer.

Decode the six new MP3s in build(c), once per AudioContext. Keep the world recording object and names for idle, turbine, diesel, wind, clang1, clang2 and pipe. Supply `jetSound(c, jetOut, {idle: fanBuffer, turbine: thrustBuffer, exhaust: thrustBuffer})` for the active jet. Initialize `rotorSound(c, jet.bus, jet.noise, {propeller: propsBuffer, helicopter: rotorBuffer})` within the existing rotor wrapper, keeping its `rotorOver` and hush behaviour. Use actual decoded buffers, regardless of AudioContext sample rate.

Initialize `audio.mechanisms = mechanismMixer(c, pre, actuatorsBuffer)` and `audio.pa = deckPA(c, pre, announcementsBuffer)`. Mute and clean them on sound-off, tab hiding, pause, scene changes as applicable, or teardown. Reset actuator histories on seek so a discontinuous pose never generates a mechanical event. PA scheduling is based on audio clock, not simulation time, so it should not restart on every routine flight sync. Preserve the 9-second initial listen delay and do not repeat a call when a camera moves.

Extend the `audio.render()` context save/restore and cleanup to include the new mixers. Explicitly clear their offline references if the prior live mixer did not exist. Restore any retained internal references (e.g. master `loud`) as needed; verify repeated OFFLINE -> live and live -> OFFLINE -> live transitions. Preserve global Sound on/off and volume behaviour. No AudioContext should be started before a user gesture outside the existing test path. Avoid retaining sources after decode failure or repeated builds.

### 4.2 Mechanisms and current rig ownership

Pose values feed the mixer, not the raw slider target. Row shape: `{id, type, pose, distance, pan}`. Use normalized travel channels in the current rigs. The source profiles are:

| Channel | Sound |
| --- | --- |
| `canopy`, `wing_fold` | Electric drive loop, release fitting and end lock; lighter canopy opening than closing. |
| `gear` | Oil/actuator travel, seating and delayed latch; F/A-18F also has a short filtered real-flight texture. |
| `hook`, `launch_bar` | Hydraulic travel and respective fittings. |
| `flaps` | Soft hydraulic travel only. |
| `rotor_fold`, `stabilator` | Slow rotor-fold drive and pin; quiet stabilator motion. |

The bank cuts are seconds `drive .10+2.00`, `oil 2.20+.90`, `pin 3.20+.34`, `bolts 3.70+.58`, `seat 4.40+.55`, `switch 5.10+.21`, `cabin 5.50+2.10`. Preserve those offsets and the guard spaces. The code extracts each slice into an independent buffer; changing playback rate cannot run into the next effect. Loops stop on no motion, reversal or removal. Locks play at the travel extremes; arbitrary mid-travel stops do not trigger locks. The original motion gate is `0.002 < abs(delta)/dt < 3`, normalized travel per second; it resets on `dt <= 0` or `dt > 1`. The original external distance cutoff is 115 m.

Current main's `createJet.pose(p, node = own)` drives both the primary jet and pooled doubles. Do not replace it with the old single-aircraft signature. Expose pose values independently for the primary jet and each `double()`, copying the latest input for that instance only. Use the double's assigned live aircraft identity, not just the reused mesh identity. Preserve G08 geometry, wheel bindings, shades, tire pressure, burner and lights. `airwing.js` already exposes `craft.values` for E-2D/MH-60.

In I19, `index.tick()` early-returns for live deck and story. Ensure the new mixers are updated once **after** the active update path and camera adjustment, including `app.stepLive(dt, paused)`, `tellStory(dt, paused)`, manual controls and flight playback. Current `panels/sound.js:hearDeck()` is a common call across all paths; it supplies listener position and right vector in moving-ship local space. A shared post-pose audio update there or in a single outer tick wrapper is a suitable hook. Do not add both. Use the same coordinate system for source and camera.

- Manual/story/flight: primary visible jet, flying or parked air-wing craft. Include the actual pose and skip hidden/stowed/off-deck instances that should be silent.
- Living deck: `livedeck.js` has pooled F/A-18F doubles and `live.guests()`. Expose active, visible doubles with their current poses and stable live IDs; include visible guests (do not count the same craft twice as flying and as a guest). If needed expose a read-only collection instead of adding new animation state. Reset on pool reassignment, mode change, live day wrap, explicit seek and fast-forward across idle periods.
- Respect `app.rate > 4` muting in live mode. Reset on seek and rebaseline on resume. The source branch sampled scaled dt (and ignored dt larger than 1). Keep delta timing coherent at 0.1x, 1x and 4x, and guard long/irregular frame times. Never derive sound from stale positions after a jump.
- Apply the cockpit filter only to the player's actual craft when appropriate. The source's single `inside` flag applied to every row; current live mode can have many aircraft. Nearby unrelated aircraft must remain distant.
- Main currently has old gear/flaps/fold/hook motor gain in `Simulation/Web/deck.js` driven by `flight.js`. Once the pose-based route covers the relevant craft and mode, zero those four speed inputs on the integrated path only, as done in the source. Retain the old motor in modes not yet covered. Preserve shuttle/deflector, wheel, scrape, wire payout and other events. Remove duplicate synthetic latch events one by one only if the two sounds refer to the same mechanical action. Keep catapult holdback/release, wheel touch, wire and impact events. Do not silence the standalone pages or rely on timing guesses to hide collisions between sounds.

### 4.3 Engine and rotor scope

- F/A-18F: optional `rec.exhaust` allows the shared engine to add real recorded thrust grains to the computed wash. Old standalone callers do not pass it. In the integrated app the new samples replace the former F-22/artificial ground-test texture for the active jet. Both cuts are generic flight textures. Neither is verified as isolated idle, full-power or afterburner. Treat them as approximations, balance with the modeled layer and avoid recognizable speech if present. Existing deck-world idle loops still use the original recording bank. They should be treated as a separate optional comparison, not silently swapped or doubled.
- E-2D: 8 blades at rig speed 1106 rpm -> 147.47 Hz, with two staggered loops (pitch correction from roughly 142 Hz). MH-60: 4 blades at rig speed 258 rpm -> 17.2 Hz, plus existing tail model around 79.3 Hz. Rotor/propeller texture is generated; no claim that these are authentic field recordings. Retain spool, load, replay speed, listener position, cut and cockpit filtering. Source beds use .55 s overlap in decoded samples; preserve this even at other sample rates.
- Main's `flight.hear()` drives a single rotor/propeller mixer for the active flying guest. `hearParked()` handles parked listening. I19 live can have multiple hot aircraft simultaneously. Check these pathways explicitly. The prior source branch does not supply independent propulsion voices for every live guest. If adding these, use one voice per nearby hot aircraft (or existing world voice channels), fade by distance and limit the voice count; never drive the same single `audio.rotor` repeatedly with several guests and expect independent sources. Preserve the active flight voice and current world idle voices without double counting. Record any deferred multi-aircraft coverage.

### 4.4 Landing mix already on main

`audio.sync(s,t,prev,jump,rate,jet)` starts approach 3 s before `s.td`, touchdown at `s.td`, and the cable at `s.hit`. Source gains are 1.7, 2.35, 2.15. They run through the deck's trap input. Replays/seeks start at the corresponding clip offset. E-2D must get wheel and wire but not the F/A-18F approach. A missed wire must never schedule a cable hit. Verify no doubling of new engine and approach layers; adjust the relative gain only if justified by listening and the existing landing's realism. The previous example landing lasted roughly 3.3 s from touch to stop for its specific simulation; use actual solver times in current main, not that fixed number.

### 4.5 PA: subtle ambience

The source is a fictional routine shipboard speaker, with five generated English voice lines in a 25 s bank (five slots of 5 s each). Expected original script:

1. Now hear this. Air department, report to the ready room.
2. Flight deck personnel, check your hearing protection.
3. Now, sweepers, sweepers. Man your brooms.
4. Duty section leaders, contact the quarterdeck.
5. Now, all hands. Secure all loose gear on the flight deck.

The dry voice was generated separately, then processed with ~375–3300 Hz horn EQ, saturation, short reflections from 58 to 452 ms, and further low-pass. This is stylized audio, not a real navy recording. Confirm all five takes by ear; the fourth has an edited internal pause. Do not claim literal transcription/word-perfect rendering from timing alone.

Use source location (85, 35, 19) metres in ship-local (forward, up, starboard) coordinates, near the island. Confirm the placement against the current mesh. Convert the horn to world coordinates with `model.localToWorld` if using world camera data, or use it directly with `hearDeck`'s local listener. Pan follows direction (.55 maximum pan). The mixer uses gain `0.083 * min(1,(260-distance)/90)/(1+distance/95)` within 260 m, distance LP cutoff 1050+1900*exp(-distance/115) Hz. First call after ~9 audible seconds, subsequent start-to-start interval randomly 53–89 audio seconds, shuffle without immediate repetitions. Quiet off-deck/out of range, in a true cockpit and when paused or >4x live playback. Do not restart or pitch shift when the simulation clock jumps. Existing code filters and pans the source; no physical propagation delay or geometric obstruction is implemented in it. For closer fit with the I12 mixer, optionally use its spatial occlusion and distance delay while preserving the quiet level and one-shot schedule; avoid adding a second long reverb on the preprocessed samples. Test occlusion from behind the island and wind in the full scene.

## 5. Sources, rights and listening references

- [ACTUATORS.md](ACTUATORS.md) contains the mechanism clip sources and research, including the F/A-18E/F manual sections on the electrical wingfold and canopy drive, and [US Navy gear maintenance footage](https://www.dvidshub.net/video/898816/sailors-perform-maintenance-super-hornet-landing-gear).
- [PROPULSION.md](PROPULSION.md) contains exact source cut positions and the [NAVAIR eight-bladed propeller reference](https://www.navair.navy.mil/node/2756).
- [Jet Fighter Views by qubodup, CC0](https://freesound.org/people/qubodup/sounds/162445/) is audio extracted from US Navy footage by Lt. Ian Schmidt, VFA-211. The actuator gear texture uses 18.30–20.50 s, fan uses 24.60–30.40 s, thrust uses 0.45–7.05 s from the high-quality preview. Credit the derivative. Original actuator effects, propeller and rotor textures, and PA speech are generated, edited and mixed. No commercial sound pack is needed.
- The PA demo uses [Strong wind by lextrack, CC0](https://freesound.org/people/lextrack/sounds/344887/), already attributed in main's `apps/experience/sound/recordings/SOURCES.md`. Wind is not baked into the runtime PA speech.
- Landing clips in main were generated/edited based on real landing references. Do not attribute them as direct Navy recordings. The earlier concept used the [Ford first launch/recovery report](https://www.dvidshub.net/news/printable/255100) and [Ford flight operations footage](https://www.dvidshub.net/video/562852/flight-operations-uss-gerald-r-ford-cvn-78) for reference.
- User's listening files in the Aircraft carrier workspace: `Ford-Trap.wav`, `Ford-Mechanisms-Playback.mp4` (29 s), `Ford-Propulsion-AB.mp4` (42 s, A original/B updated), `Ford-Deck-PA.mp4` (9 s single call at modeled 68 m, wind background with a gain-adjusted demonstration). These are listening references only and are **not** build inputs. Regenerate final comparisons from the current integrated mixer, using matching gains/camera and no music. The earlier A/B used matched RMS; use it for timbre comparisons, not absolute deck loudness.

## 6. Verification and acceptance at integration

Evidence available from the old source branch: 11 Node unit tests passed (8 mechanism profiles, mid-travel/jump/removal, reverse/pause, and PA spacing/range/shuffle). Headless Chromium decoded the old integrated audio entry, toggled the audio context, rendered the eight mechanical profiles with quiet tails, and rendered six seven-second isolated A/B propulsion samples. PA offline test at 68 m confirmed silence before first call and after it, with directional stereo. This verifies execution and levels from selected old-source modules. It is not evidence of a completed I19 full-scene build, a real phone/GPU test or independently verified subjective sound quality. Hardware listening and verification of source voice/cuts remain open.

Build and test from the integration branch using the project's own tools.

```bash
npm ci --prefix Ocean
node Ocean/experience.mjs
node --test tests/*.test.mjs
for f in Ocean/*.test.mjs; do node "$f"; done
node tools/affected.mjs origin/main
python3 tests/sound.py
for t in $(node tools/affected.mjs origin/main); do python3 "tests/$t.py"; done
```

Open `Ocean/dist/Ford-Experience.html` and use `?qa` for deterministic QA with `flightQA.audio.render`; validate normal startup without `?qa` where the deck lives automatically. Use the affected test list (unknown viewer paths request the full set) and existing GitHub pull-request workflow. Do not reduce coverage or loosen thresholds merely because the mix changed. Add deterministic tests around new voice state and pose ownership. Preserve the existing deck-world 24-voice limit. Any additional separate voices need an explicit bounded budget for live mode.

| Acceptance case | Required observation |
| --- | --- |
| Sound button, master volume and pause | Works after a gesture, no leaked sound or duplicated loops after repeated toggles, volume 0 is silent; pause/resume and visibility changes behave correctly. |
| Real rig movement | Select F/A-18F manually, engines off; move each main mechanism. Travel starts/stops/reverses with motion, lock sounds once at endpoints only. Try E-2D wing/gear/hook; MH-60 fold/stabilator. |
| Propulsion | Idle -> acceleration -> max dry -> burner -> throttle down; E-2D spool/load, MH-60 spool/hover/load. Verify no sustained repetition clicks, fake power jumps or engine playing after hush. |
| Landing and launch | F/A-18F launch/landing; E-2D launch and arrest; bolter/wave-off; no jet-approach clip for non-jet aircraft, no cable on missed catch, no double impact or changed approved launch punch. |
| Live deck and story | Default live route, slow/normal/fast, camera follows different aircraft, more than one guest, restart and skip idle periods. No extra sounds from hidden aircraft, pool reassignment or old story. |
| Spatial | At 5/30/68/115/260+ m; left vs right; inside/outside, island near/lee, stern vs bow. Mechanism cutoff and PA fade work. Check distance in same coordinate frame during ship roll/heave. |
| PA | Wait initial ~9 s and run several minutes real audio time or deterministic accelerated test clock. Five slots intact, no truncation/repetition/clipping; muted when paused/inside/out of range/high-speed; subtle under flight ops. |
| Regression | No NaN/clip (existing test bounds), no unexplained silence, current I12 deck bed/launch levels and tests still pass. Offline render can be run repeatedly before and after live audio. Standalone aircraft and simulation still build and sound. |
| Delivery | Generate two playable I19-based comparison scenes and short MP4s for Bezalel; verify audio on iPhone/headphones when possible. Record exact build commit and limitations. |

## 7. Manager / dashboard workflow and rollback

1. In the project dashboard, resolve the appropriate sound task(s). Check running tasks and open reviews for overlapping files. Consult [Dashboard.md](../../Docs/Dashboard.md) for task state, branch claims, reviews, publication and approvals. This handoff changes only documentation on the source branch. Dashboard tools were not available to this author, so no dashboard task or decision has been written.
2. Make the integration branch from current main, import the new files and port the modified files using section 4. Preserve the main-side version registry and other agents' work. Update current `apps/experience/SOUND.md`, `Docs/Mechanics-and-Sounds.md` and README sound links only once the corresponding code is integrated and verified. Update sound credits. Keep one entry point to this handoff.
3. Push the reconciled branch and open a PR for the full checks. For a scene review, use `node tools/chain.mjs` after fetching all branches. Fill the review with the exact new integration commit, paths, conflicts/contains, and real check outcomes. Build/split the candidate and baseline with the project tools; publish private candidate and baseline scenes and register `kind: "scene"` and their URLs. Do not mark pending checks as passed. Link the three original code commits and this handoff. If a round is used, reserve it according to repo rules and add any required checkpoint only for the actual resulting change.
4. Ask Bezalel to listen in the dashboard and approve the exact candidate commit. Only the merge agent merges. No direct merge or force-push from this handoff. After the approved merge, publish the matching integrated viewer to the installed dashboard's `deck/` copy and set `system/environment.deck` to that commit, following the dashboard documentation.
5. Rollback is independent of models, sea, layout and simulation physics. Before merge, compare or remove the candidate branch/worktree without touching main. If a published change needs to be reversed, create a reviewed revert limited to the audio integration commit(s) and rebuild/publish the corresponding environment. Preserve later work and the I12/I19 baseline.

**Suggested review summary:** Add subtle motion-synchronized aircraft mechanisms, improved jet/propeller/rotor timbres and occasional distant PA calls. Preserve the approved deck mix and living deck. Demonstrate the five priority mechanisms, all propulsion types and PA at multiple distances. Full sound acceptance remains pending until tested on the current integration and approved by the owner.
