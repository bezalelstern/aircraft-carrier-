# Spatial propulsion of active aircraft

**Handoff for the integration agent — I27 source proposal, base I23 / 22d8656e5a788ab2523a2092f1ddbf1628b24524.**

## What is changed

The I23 installation used its new samples for the focal flight, but the three ambient jet voices still used the older I12 recordings. Non-focal E-2D and helicopter activity on Living Deck was not mixed, and manual parked aircraft shared one nearest-only rotor voice. This proposal replaces those paths, not the flight physics, flight recorder, PA or mechanism audio.

- F/A-18F: intake, turbine and exhaust from the existing I23 fan/thrust recordings, with the computed low layer. Load and direction change the relative gains, playback pitch and level.
- E-2D: the existing original generated propeller loop with two staggered phases and the same blade-rate correction as the I23 focal flight.
- MH-60R/S: the existing original generated rotor loop plus modeled low-frequency wash. Sound follows powered rotor/hover/guard state.
- Independent position, delay, attenuation, stereo pan and island muffling through the existing world mixer. No new recordings or runtime dependencies. Existing source credits and limits in [PROPULSION.md](PROPULSION.md) still apply.
- Keeps the single focal flight's detailed engine, rotor and launch/landing sound paths. The current Living Deck flight's modex is excluded from the ambient pool to prevent double playback. Existing Deck Story hero still uses its detailed/manual flight engine path. The two ambient standby jets use the new sounds too.
- Manually started parked E-2D and MH-60 now use the same ambient mixer; their actual spool is respected. The old nearest-only parked rotor path is hushed outside a flight.
- Audio remains opt-in. Pause, stop, cold aircraft, hidden static aircraft, taxi towing and hangar handling do not produce extra ambient engine sources.

## Integration contract

| Path | Owner and responsibility |
| --- | --- |
| `audio.js` | Reuses the four already-decoded I23 buffers as the recording bank inputs. No additional download. |
| `sound/bank.js` | Builds normalized 0.1 RMS grain loops for fan/thrust/exhaust and overlap-closed blade loops, including a phase-shifted second propeller. Old recordings remain available for other layers/fallback. |
| `sound/propulsion.js` | Pure aircraft state adapter, stable per-type voice pools and gain/rate mappings. Engine source IDs are stable modex/spot IDs, independent of visual LOD. |
| `panels/sound.js` | Collects active fleet rows, Living Deck guest tracks and manually parked aircraft in ship-local metres. Relies on `live.at(id)`, `live.guests()` and `live.flight()`; does not modify Living Deck, deck planner, crew or walk code. |
| `sound/deck.js` | Invokes propulsion at the existing ambient-mixer stage; exposes `audio.world.state().propulsion` with id, kind, spool, load, distance. Existing `jets` count and `voices.jet1/jet2` diagnostic remain. |
| `sound/world.js` | Reports selected audible voice count rather than counting voices fading out outside the existing world budget. |
| `panels/airwing.js` | Removes the superseded auxiliary nearest-only rotor update, preserving the focal flight path. |

Scene source inputs are `{ id, kind, x, y, z, heading, spool, load }`. Position in ship-local metres, heading in radians, estimated spool and load in [0,1]. Never key these inputs to an aircraft mesh/LOD. Living Deck state-to-load mapping is heuristic because the planner does not expose shaft RPM or engine torque. Starting and stopping use estimated low spool, not a measured start/stop curve. The manually parked spool comes from the existing rig controller.

A maximum of eight jet, two propeller and two rotor ambient slots is reserved, allocated to the nearest active candidates within 280 m in each type. An individual loop stays assigned while the listener moves. Distance cutoff fades over the final 30 m. The existing 24-voice global priority budget can still omit quieter distant sources when overcrowded. A parked aircraft with no powered motion is silent. Below-deck jet propulsion is deliberately skipped; this is a flight-deck model. These bounds are tuning decisions, not acoustic measurements. The cockpit filtering, island muffling, propagation time and master limiter are inherited. No new afterburner transient is added to ambient tracks; the detailed focal flight retains it. The existing quiet-time behavior, crew, visuals, PA and mechanics are not changed.

## Validation / acceptance

Locally verified from downloaded I23 source and real MP3 assets, without cloning the full model repository:
- `node --test tests/propulsion.test.mjs`: five tests passed (live guests and multiple jets, focal flight exclusion, manual parked sources, off/tow states, range/budget, stable reuse and pause).
- JavaScript syntax checks and Python syntax check for `tests/sound.py` passed.
- FFmpeg decoded all the real I23/source bank assets; tested the bank and graph with mocked Web Audio nodes: six new normalized loops finite at 0.1 RMS and four concurrently assigned aircraft; paused assignment empty. This is not a rendered listening test.
- Chromium binary is not installed in this execution environment (its launcher points to an absent binary). Full viewer build, offline Web Audio rendering, integrated browser regression and real GPU/phone checks are **not yet run locally**.

The updated `tests/sound.py` asserts both standby jets use the new ambient path and the parked baseline has no propulsion voices. It also renders separate and concurrent jet/propeller/rotor beds in OfflineAudioContext, checks levels, finite unclipped samples, 24-voice budget and pause. Run the full test on the built scene:

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
node --test tests/propulsion.test.mjs
python3 tests/sound.py
python3 tests/livedeck.py
python3 tests/story.py
```

Manual listening: turn Sound on; keep rate 1x; move between a running F/A-18F and Hawkeye before a launch and the rescue helicopter during its operation; compare the cockpit and a deck-side camera. Verify multiple sources overlap without masking the PA, stopping and pause fade out, and the focal flight has only one engine voice. Also use two manually started parked guest aircraft, and Deck Story's standby jets. Listen for excessively rich/quiet ambient engines and tune before approval; sample source RPM approximations and the new mix have not been heard by the author.

## Merge order and scope

This is an independent source branch from I23. I25, I24 and I26 currently have open proposals (I25 → I24 → I26); I27 is reserved with I26 as the future parent, not a completed integration checkpoint. No version manifest or Timelapse files are changed. The claim is expected to need its parent in the branch before the round/film checks can pass. Do not change the earlier claims, invent a checkpoint, or merge I27 directly into I23. Reconcile with the approved parent once it reaches main, run the full checks and record the actual integrated checkpoint under the repository's process. Review this branch entirely by GitHub; dashboard tools are unavailable in this execution environment. Do not merge without Bezalel's approval and merge-agent action.
