# Deck sound plan

24 December 2026, written at `main` 50645d4 (I10, ship F02). **Status, 24 December, 19:45: steps 0 to 2 are built as I12 and approved by ear.** Branch `feature/deck-sound`, commit 29e8c6c, pull request 11. It holds `main` with S51 and the sea fix, and the film round I12 with parent I13. It waits for Bezalel's merge approval in the dashboard, review `i12`. The listener is in `apps/experience/panels/sound.js`. If I12 goes in first, I14 needs I12 as its film parent, and I14 to I16 have small conflicts in `index.js`, `config/versions.json`, the viewer README and `Docs/Mechanics-and-Sounds.md`. If they go in first, I12 needs the same update. Listening page with old against new: https://claude.ai/artifact/RnZXJXfibqHNYHhajwyKZu . The private flight deck page already runs this build. Reference with a card for every sound: `apps/experience/SOUND.md`. Test: `tests/sound.py`. The film checkpoint is recorded when it goes to `main`.

**First listening, 24 December, 19:19.** Bezalel approved six sounds: catapult 2, bow, island, deck edge, tractor, engine start. Sent back: the hit at the end of the catapult, on deck and in the director's cut (he does not like it), and the blow in the cockpit (not felt enough). Both are changed in commit 232e6ba, and the sound, viewer, air wing and director tests pass. **Second listening, 19:42: he chose version A of both**, which is what the code plays. The director's cut was not rated again. Version A: a short dull blow without ringing steel, and a clear push in the cockpit. Version B on deck is almost only the growl of the braking motor, version B in the cockpit is the same push, louder.

**Changed while building:** no reverse beeper on the tractors, because no source shows one. Idling are only the two aircraft at catapult 2 whose strobes flash. The jet itself is 6.4 dB louder in this viewer.

**Goal, in Bezalel's words:** the deck should sound the way the deck of an aircraft carrier has to sound.

## What was heard before I12

| State | Heard | Reason in the code |
| --- | --- | --- |
| Explore | Nothing at all | The whole sound runs through the engine volume, and that is zero without a flight |
| Launch, landing | Jet, catapult, deflector, touchdown, wire, faint wind and sea | `Aircraft/F18F/Viewer/sound.js`, `Simulation/Web/deck.js` |
| Deck story | The one jet. In taxi and tow only wind and sea | `hush()` in `flight.js` |
| Tractors, lifts, barricade, 60 people, Hawkeyes, helicopters, announcements | Nothing | Not built |

- Approved by ear: engine and afterburner, 23 December. The heavy landing blow was made at Bezalel's request. Not approved yet: the rest of launch and landing.
- Only the F-22 idle and an engine test are recordings. Everything else is computed, which is why machines sound thin.

## What a Ford deck should sound like

1. **Jets rule everything.** Deck levels can pass 145 dBA. Between launches the deck still roars, because parked aircraft stand at idle.
2. **No steam.** The Ford has electromagnetic catapults. No hiss, no steam slam. What stays, according to a Navy official, is the noise of the shuttle, the blast deflectors and the hooks that hit the deck.
3. **Contrast.** A launch is a story: idle, run-up, burner, a short stroke, the jet leaves, the roar arrives late and fades. Without quieter seconds nothing sounds loud.
4. **Place.** On the bow, at the wires, beside the island and at the deck edge it must sound different.
5. **People hear it through ear protection.** The crew wears plugs and muffs. This becomes a listening choice, not the default.

## Sounds

| Group | Sounds | Driven by |
| --- | --- | --- |
| Bed | Wind over the deck, sea along the edge and the bow, hum and fans near the island | Wind, ship speed, camera place |
| Deck at work | Parked jets at idle, start units, tractors with diesel, reverse beeper and brakes, chains | Deck layout, tractor speed, crew positions |
| Launch | Taxi, deflector hydraulics, launch bar latch, run-up, burner, stroke, shuttle stop, echo from deflector and island | `flight.js` times and speeds |
| Landing | Approach, touchdown, hook on steel, wire, full power then idle, wire retracting, wave-off and bolter over the deck | `recovery.js` |
| Machines | Lifts with warning signal, motor and lock, deflectors, barricade, shuttle by hand | `machinery.js` |
| Air wing | E-2D propellers, MH-60 rotors, wing fold | Round I11 |
| Loudspeakers (5MC) | Flight quarters, start engines, stand by to launch, clear or foul deck, wave-off, recovery | Flight and story states |
| Cockpit | Cabin air, knocks through the frame, landing officer on the radio | Cockpit camera |

## Steps

| Step | Work | Done when |
| --- | --- | --- |
| 0. Base | Own mixer with four groups (jets, machines, people, sea and wind), master volume apart from the engine, any number of sound sources with a place, voice limit, listening page, measuring script | Old sounds are unchanged within 1 dB. Explore is not silent |
| 1. Living deck | Bed, idling aircraft, tractors. Different at bow, wires, island, edge | **Bezalel approves by ear** |
| 2. The launch | One complete launch as the reference scene for quality | **Approved by ear**, headphones and phone |
| 3. The landing | Trap, bolter, wave-off, wire retracting | **Approved by ear** |
| 4. Machines | Lifts, deflectors, barricade, tractors while towing | Every moving part is heard, and stops when it stops |
| 5. Loudspeakers | Announcements with an echo over the deck | Words are clear, and right for the moment |
| 6. Air wing and cockpit | After I11 is on `main` | Same tests |
| 7. Finish | Balance over the whole deck story, phone, documents, film checkpoint, private page | All tests pass |

Steps 0 to 2 come first and go live together as I12. Later steps take new IDs.

## Way of working

1. **One card per sound:** what it is, what it is based on (video, document or estimate), source file, license, level, and which value drives it. Same idea as `Docs/Ford-Lights.md`.
2. **Recording first, computed second.** A real recording gives the character. The computed part follows speed, power, angle and distance.
3. **Listening page.** A private page with every sound alone, old against new, and in the scene. Bezalel says what works. Claude cannot hear. It can only measure.
4. **Measure everything that can be measured.** Seven fixed scenes are rendered to files: explore at four places, launch, landing, deck story. Checked: level, spectrum, peaks, clicks, silence where there should be sound, and events within 20 ms of the picture.
5. **Compare with real footage.** Spectrum and level curve of a real launch and trap next to ours, once recordings are here.
6. **New files only.** `apps/experience/sound/`. In shared files just one call per frame. `Simulation/Web/deck.js` and `sound.js` stay as they are, because other pages use them.
7. **Limits.** At most 3 MB of recordings, about 24 sources at once, no new work for the graphics card.

## Sources checked on 24 December 2026

| Source | State |
| --- | --- |
| [Overbuilt](https://github.com/DevWolf11/Overbuilt), `assets/sfx`, 51 files cut from CC0 Freesound recordings | Reachable. Useful: heavy diesel, truck reverse beeper, klaxon, rotor, propeller, metal clangs, transformer hum, hiss, wind. Each license to be checked again on its source page |
| Kokoro speech model, files on GitHub | Reachable. For the announcements. License to be verified before use |
| [Jet Fighter Views](https://freesound.org/people/qubodup/sounds/162445/), real F/A-18F with cockpit, CC0 | Not reachable from the work environment. Bezalel would have to attach it |
| Navy video: USS Gerald R. Ford flight deck B-roll, 29 November 2023, 3:47 | Not reachable. The best reference for how this ship really sounds. DVIDS asks for a disclaimer, and material by government employees is generally free of copyright. Music in a video is not covered |

## Risks

- **Taste cannot be measured.** That is why steps 1 to 3 stop for Bezalel's ear.
- **Phones have no deep bass.** The roar needs overtones to be heard there.
- **Mud.** Many loud sources at once turn into noise. Jets push the rest down, and few sources play at a time.
- **Synthetic voice.** It may sound false. A loudspeaker filter, wind and echo help. If it still sounds false, only signals and no words.
- **Round I11** changes `index.js` and `flight.js` at the same time. The connection to these files waits for it, everything else does not.

## Rules that stay

- The claude.ai page with the F/A-18F lights and afterburner is public. Ask Bezalel before changing it.
- Sound starts only after a tap. It stops with pause and when the page is hidden.
