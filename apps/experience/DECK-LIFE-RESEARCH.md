# I29 deck sound research and listening plan

Research only, 27 December 2026. Base d2a7b867e475f712e4a9ee06e23433a29561471b (I23). No playback changes. I29 was reserved on main before the research commit. Recheck the approved parent before the checkpoint. Keep I24–I28 out of this branch.

## Decisions

**Keep the hydraulic pump.** Bezalel requested this layer for the deflectors. Give it an independent gain in code. Compare the same movement with the pump on and off at equal perceived level. Start with the pump on. No new UI. The [Ford actuator supplier](https://actuation.curtisswright.com/sites/default/files/Resources/Advances-achieved-from-use-of-EMAs-for-Ford-Class-JBDs.pdf#page=2) describes electric actuators and variable frequency drives. The pump is a deliberate sound design choice. Keep the electric drive underneath it. No steam.

[HII](https://www.hii.com/news/photo-release-final-aircraft-elevator-installed-on-gerald-r-ford-cvn-78) identifies three aircraft elevators. The precise drive sound is unverified. [DVIDS 754547](https://www.dvidshub.net/video/754547/elevators) shows an ordnance elevator. Do not describe it as a deck-edge aircraft lift. [Ford deck footage](https://www.dvidshub.net/video/562852/flight-operations-uss-gerald-r-ford-cvn-78) by Connor Loessin and [EMALS trials](https://www.dvidshub.net/video/410153/emals-tested-aboard-uss-gerald-r-ford-cvn-78) by Ryan Litzenberger are context only. No audio was extracted from them.

## Source shortlist

Each linked source page states CC0. Numbers below describe downloaded HQ previews. FFmpeg decoded mono float at 16 kHz. Peak and RMS are dBFS over the full clip. Frequency is the strongest average energy bin at or above 20 Hz using 100 ms Hann windows. It is not a measured speed or the sound level on Ford. No candidate has passed a listening review.

| Purpose and creator | Seconds | Peak / RMS | Hz | First edit to audition |
| --- | ---: | ---: | ---: | --- |
| [Freight lift, zaphod1984](https://freesound.org/people/zaphod1984/sounds/186731/) | 35 | -1.4 / -19.5 | 100 | Try 8–20 s for steady travel. Keep the lock separate. |
| [Crane buzzer, qubodup after AstraPLanetshine](https://freesound.org/people/qubodup/sounds/832414/) | 3 | -0.4 / -18.2 | 2280 | Trim the tail. Check the bright peak at close range. |
| [Electric drive, SoundsofTheMachine](https://freesound.org/people/SoundsofTheMachine/sounds/754342/) | 42.26 | -17.4 / -37.4 | 290 | Compare 2–7 s and 12–17 s for the two directions. |
| [Scissor lift, kyles](https://freesound.org/people/kyles/sounds/637811/) | 73.8 | +2.0 / -25.7 | 340 | First pump candidate. Isolate a clean change in load. |
| [Forklift hydraulics, nuckan](https://freesound.org/people/nuckan/sounds/212941/) | 9.21 | +3.1 / -15.3 | 430 | Alternate pump. Compare 4.5–6 s. |
| [Metal roof rain, cocaine](https://freesound.org/people/cocaine/sounds/611424/) | 175.46 | -9.6 / -30.2 | 760 | Shorten roof resonance and remove unrelated sounds. |
| [Rain and distant thunder, kvgarlic](https://freesound.org/people/kvgarlic/sounds/349454/) | 110.14 | -2.3 / -33.1 | 450 | Isolate a roll. Never loop thunder in rain. |
| [Hard shoes on grate, SoftDistortionFX](https://freesound.org/people/SoftDistortionFX/sounds/398937/) | 91.1 | -0.7 / -33.5 | 580 | Use a little metal detail. Reject squeaks. |
| [Boots on concrete, SoftDistortionFX](https://freesound.org/people/SoftDistortionFX/sounds/465299/) | 59.9 | -0.3 / -28.8 | 200 | Cut clean heel contacts without traffic or breathing. |
| [Whistle, taure](https://freesound.org/people/taure/sounds/411638/) | 12 | +0.7 / -12.6 | 1990 | One short distant cue. Tame the peak. |

Also check [rain on water by TRP](https://freesound.org/people/TRP/sounds/572429/) and [Thunder 1 by Joseph Sardin](https://bigsoundbank.com/thunder-s2718.html). Both pages state CC0. No measurements relied on for these two. No cleared new spoken calls or shout takes yet. Skip unclear licenses. No third-party speech or music from footage.

Preserve float headroom through editing. Reduce gain before encoding and check decoded peaks again. Reject audible distortion. Reuse the existing CC0 steel hits when suitable. Add each shipped cut to sound/recordings/SOURCES.md with URL, author, license, exact edits and source time. No candidate files are shipped by this note.

## Six implementation commits in order

1. **Lifts.** Use live.rides() and the approved limits in apps/deck/rulebook.js. Default down warning starts at ride.t0, up warning at ride.t1 minus lift duration minus horn duration. Three blasts within each five-second warning. Manual motion has no advance trigger. Sound at onset without delaying motion. Detect actual travel from changes in part.value. Anchor to the moving platform once. The planner uses 11 m and the viewer converts to 10.52 m. Lock once on arrival, never on initial load or a mid-travel stop. Listen at the first ride from t0 through t0 + 20 s.
2. **Deflectors.** Follow each angle independently. The living plan uses three-second ramps. Do not hardcode the manual 3.2 s. In flight.js check both jbd speed and the two scheduled clanks. Only one owner per panel and transition. A second panel must still be audible during a launch. Compare an isolated manual raise, hold and lower with the same panel on Living Deck. Keep the pump as requested.
3. **Rain.** Match Ocean/weather.js exactly. Silence through storm 0.28, then smoothstep(0.28, 1, storm). Crossfade steel, water and isolated close drops. Swap to a damped canopy layer inside. Compare storm 0.27, 0.28, 0.29 and 1 on deck, by the edge and in pilot view.
4. **Thunder.** Use the visual clock. Peaks are at 4.24 and 11.45 s in each 13.8 s cycle. The visual storm factor begins above 0.36. Use a rising edge with hysteresis and a stable cycle/slot ID. The flash value alone cannot distinguish the dark interval from a disabled lightning switch. Expose the existing weather.light flag read-only if needed. Seed 700–4000 m by ID, an estimate. Schedule once at distance / 343, avoiding a second propagation delay from world.hit. Keep four variants, two active rolls at most. Cancel pending and playing sources on reset. Test at storm 1 with lightning on and off, including a seek across a peak.
5. **Crew.** Take the nearest four within 12 m. Read contact transitions from Crew/Web/gait.js via a light read-only adapter. Check scripted and live poses separately. Suppress stationary turns, slides, camera cuts and stale steps on entering range. Compare walk and jog by the launch team. Use six varied contacts. Mask voices near running jets. No continuous crowd loop.
6. **PA.** Extend deck-pa.js only. The [Navy designation](https://www.mynavyhr.navy.mil/Portals/55/Reference/NEOCS/Vol2/Entire_NEOCS_Vol_II_Jul_25.pdf#page=236) for flight deck announcements is 5MC. Lines are fictional. Use confirmed starting transitions, scheduled launch preparation, confirmed departure, committed recovery approach and the lift warning window. A fire time alone does not confirm departure. The planner's foul interval includes planned runway occupancy. It cannot prove an unexpected obstruction or a wave-off. Only use foul, clear and wave-off with explicit reliable state. Omit unsupported lines. Prioritize warnings, operations, then general calls. Drop stale cues. One active call, 60 real seconds per repeated line. Test beside the island near the first launch and lift exchange.

## Acceptance and cost

- Reuse the world graph and existing limiter. Keep event logic in new files. Minimize shared edits with I27. Capture jump state before hearCrafts clears app.jumped. Keep one reset path for mute, hidden tab, pause, time jumps and mode changes. Above 4x mute as in Living Deck. Never catch up on resume.
- world.settle ranks loops. world.hit allocates separate sources. Track live hits and cancellations alongside selected voices. Test the agreed 24-voice budget under simultaneous activity and log any existing sources outside that count.
- Proposed maximum new encoded bytes by family in order are 180k, 140k, 250k, 380k, 130k and 260k. Total 1,340,000 bytes with 160,000 spare. Measure decoded memory, frame cost and quiet baseline within 1 dB against I23. Repeat against I27 when integrated.
- Run Node mock tests and the real OfflineAudioContext tests in tests/sound.py. Check both channels, peaks, counts, cancellation and timing at 1x, 2x, 4x, 8x and 16x. Run viewer build, story and livedeck tests. Record missed checks. Keep unfinished pushes marked [skip ci].
- Deliver six 10–20 s listening clips, a 60 s combined pass and a matched A/B outside the build. Include MP3 and phone-friendly MP4. Log scene, clock, camera and volume. Leave the PR in draft for listening approval.
