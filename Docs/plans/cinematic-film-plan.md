# Cinematic film: unified plan

25 December 2026, 14:20. Joins two plans: Claude's plan with the finished look test, and "Cinematic production plan" (rounds C01 to C35) that Bezalel attached. Checked against `main` fbb1e68 (viewer I19, ship F03, F/A-18F G08, air wing W05). **Proposed by Claude, not approved yet.** Task status is kept in the dashboard, `tasks/m01` to `m18`.

**M02 is built since 25 December, 14:50, together with a cinematic mode in the viewer.** Round I21, branch `feature/film-look`, commit 6f5bf1c, pull request 20. It stands on I20 and F04 (pull request 19) and waits for approval. Preview: https://claude.ai/artifact/X3hLAxrUkZRYRvrG4ABQ5Z . Reference: `apps/film/README.md`.

- **Play the film** (button **Film** in the rail): the eight shots below, live, 15 s in a loop. **Film look** (Scene, Cinematic): focus, motion blur, haze and gold on any camera.
- The viewer and the renderer read the same `apps/film/Shots.json`. All eight shots have a first camera. That is the start of M03: the order can be judged in the preview.
- The renderer now has lenses in mm, a camera fixed to the aircraft, vibration, heat shimmer, a manifest, and makes a frame again only if its settings changed.
- The last shot with ship, bow wave and tails works well. The pilot shot shows empty seats (M04).
- Not tested on a real graphics card. The frame rate of the mode is unknown.

## Goal

1. **Pilot:** 15 seconds, exactly 360 frames, one launch in final quality.
2. **Film:** up to 112 seconds, the length of the reference. Decide the length after the pilot.

The story is a launch, told through the people who make it happen. The size of the ship is seen only at the end. The reference (opening of *Top Gun: Maverick*) serves for framing, rhythm and light. No picture, music or title style is taken from it.

## What already works

The look test (three shots, 7 s, branch `feature/film-look`, commit cd5f35d, tool in `apps/film`) proved that the viewer is good enough for shots against the light.

| Works | Not in the film tool yet |
| --- | --- |
| Focus, motion blur, haze, gold grade, glow, grain, heat shimmer | A sea that repeats exactly. Single pixels differ by up to 0.9% between two runs |
| Shot list with camera, lens in mm, focus and seconds, camera mounts, manifest | |
| Any single frame or shot alone, continues after a stop | |
| Lights of ship and aircraft off, own light per shot | Another place of the sun. It stands 4.7° high and about 33° to port of the stern |
| Launch with director, officer, holdback man, deflector and burner | Sound |

## What is missing

| No. | Gap | Needed for the pilot | Source |
| --- | --- | --- | --- |
| 1 | **No pilots.** The F/A-18F has two seats, and both are empty | Yes | Look test |
| 2 | **Empty hands.** The holdback man kneels beside the wheel and touches nothing. There is no holdback bar in his hands | Yes | Look test |
| 3 | **One face and body** for all 60 people. Gloves, goggles and helmet are not checked up close | Yes, three people | Both plans |
| 4 | **Close-ups with light from the front** are not tested. Known faults: stepped shadows on the fuselage, a bright line at the belt, soft paint | Yes | Look test |
| 5 | Grainy haze at the deflector. Heat shimmer is in since M02, its look is not judged yet | Yes | Look test |
| 6 | **Wake and sea behind the ship** in a wide picture are not tested. The sea stands still while the shutter is open | Yes, last shot | Attached plan |
| 7 | **Sound:** the cut has none. Real recordings of the F/A-18F and of a deck are missing. No announcements | Yes | Both plans |
| 8 | **Computer:** no real graphics card here | For 4K, yes | Both plans |
| 9 | **License:** the F/A-18F model is CC BY-NC-SA. The film needs a credit, may not be sold or used commercially, and carries the same license | Before sharing | New, in neither plan |
| 10 | Props: chocks, hoses, weapon carts | No | Both plans |
| 11 | Landing in close-up: hook, wire, tires. The mechanics exist, the picture is not tested | No | Attached plan |

## Corrections to the attached plan

- **IDs C01 to C35 are taken.** C01 to C08 are ship rounds in the construction film, and the crew uses C02 and C03. Film tasks are called M01 to M18.
- **Its baseline is old.** I17, G07 and W04 became I19, G08 and W05. Branch `feature/deck-polish` (I20, F04) is under way and changes people on deck.
- **C05 and C07 are finished in a first version**, and C03, C09, C10 and C26 in part. 35 rounds become 18 tasks.
- **Order on the catapult.** The engine goes to full power and burner before the pilot salutes, and the officer answers. The attached cut shows the salute first. The cut below turns it around.
- **Director and launch officer are two people**, both in yellow. The director brings the aircraft in and gives tension. The officer gives the launch signal.
- **F-35C:** leave it out for good. It was not on the Ford in March 2023, nor on the deployment of 2025.
- **No steam.** Right in the attached plan. Only exhaust, moisture and spray.

## The pilot, 360 frames

Joins the seven shots of the attached plan with the three tested ones. Lenses are full-frame equivalents. "Launch time" is the clock of the simulation, in which the catapult fires at 13.4 s (9.5 s before I53).

| Frames | Seconds | Launch time | Picture | Lens | State |
| --- | --- | --- | --- | --- | --- |
| 000 to 047 | 2.0 | -2.5 to -0.5 | Nose wheel rolls in, camera just above the deck | 85 mm | New |
| 048 to 083 | 1.5 | 0.9 to 2.4 | Director gives tension, deflector rises behind | 85 mm | Tested |
| 084 to 123 | 1.7 | 1.9 to 3.6 | Glove at the nose gear, launch bar already in the shuttle, focus shifts | 100 mm | Tested, needs hands |
| 124 to 155 | 1.3 | 8.2 to 9.5 | Nozzles move, burner lights, air shimmers | 85 mm | New, needs shimmer |
| 156 to 191 | 1.5 | 9.0 to 10.5 | Pilot salutes through the canopy | 135 mm | New, needs pilots |
| 192 to 227 | 1.5 | 11.9 to 13.4 | Officer touches the deck, glove and eyes readable | 50 mm | New, needs a good face |
| 228 to 287 | 2.5 | 13.4 to 15.9 | Aircraft rushes past, burner leaves the picture | 35 mm | Tested |
| 288 to 359 | 3.0 | 16.4 to 19.4 | View back between the tails, ship, wake and sun | 24 mm | New, needs wake |

- Since I53 the pilot salutes at 9.4 s, after full power, the control check and the burner, and the officer answers at about 10.7 s.
- Framing 2.39:1. The pilot is made in 1920 x 804. A 4K master follows when a graphics card is available.
- 180 degree shutter, 24 pictures a second, no interpolation and no enlarging.

## Tasks

| ID | Task | Joins | Waits for | Done when |
| --- | --- | --- | --- | --- |
| **A. Base** | | | | |
| M01 | **Bezalel decides:** shot order, where to render, how the film is shared, kind of music | New | | The four answers are written here |
| M02 | Finish the film tool: lenses in mm, tracking mounts, fixed seeds, manifest | C01, C04, C06, C25, C26 | | Two runs give the same picture. Every shot renders alone |
| M03 | Rough cut of all eight shots, small and silent | C02, C03, C23 | M02 | The launch reads without sound, and Bezalel approves the order |
| **B. What the pilot needs** | | | | |
| M04 | Two pilots with helmet, visor, head movement and salute | C16, dashboard task 807 | M03 | Readable at 135 mm through the canopy |
| M05 | Hands at the nose gear, with a holdback bar | C13, C14 | M03, I20 on `main` | Glove meets metal. Feet and knees do not slide |
| M06 | Three people for close-ups: director, officer, holdback man | C11, C12 | M03, I20 on `main` | Face, goggles and glove hold in a still at full size |
| M07 | Aircraft and deck up close: shadows, nose gear, canopy edge, deck surface | C17, C18 | M03 | No steps, bright lines or shimmer in a slow shot |
| M08 | Light per shot: sun direction, clean haze, one grade for all | C08, C09, C10, C20 | M03 | Cuts do not jump in color. Yellow, green and white stay apart |
| M09 | Nozzles, burner and heat shimmer in the film tool | C19 | M02 | No flicker, no shimmer ahead of the engine |
| M10 | Sea, wake and ship from the departing aircraft | Part of C28 | M02 | Ship, wake and sun are clear in the last 3 s |
| M11 | Sound of the pilot in separate tracks | C29, C30, part of C31 | M03 | Release within one frame. Approved by ear |
| **C. Pilot** | | | | |
| M12 | Measure three shots on a real graphics card | C32 | M01, M03 | Seconds per frame and memory are known |
| M13 | Render and check the pilot | C33 | M04 to M11 | The checklist passes, and Bezalel approves |
| **D. Full film** | | | | |
| M14 | Storyboard and rough cut of the full film | C27, C28 | M13 | Reads without music. Length is decided |
| M15 | Landing in close-up: tires, hook, wire | C21, C22 | M14 | Wire stays on the hook. Smoke starts at contact |
| M16 | Background life, wind on people, carts and chocks | C15, C24 | M14, dashboard task 402 | Nobody moves in step with a neighbour |
| M17 | Full sound, music, titles and credits | C31 | M14 | Launch and wire are heard above the music. Licenses are listed |
| M18 | Render the film, check on computer and phone, archive | C34, C35 | M12, M15 to M17 | Frame count is right. Settings are saved with it |

**Can run side by side after M03:** M04, M07 and M08, M09 and M10, M11. M05 and M06 change the crew files, so only one chat works on them, after I20 is on `main`.

## Render time

Measured: 18 to 21 s a frame at 1280 x 536 with 10 pictures. The rest is estimated from it, on this computer without a graphics card.

| Size | One frame | Pilot, 360 frames | Film, 2,688 frames |
| --- | --- | --- | --- |
| 1280 x 536 | 20 to 30 s, measured | 2 to 3 h | 15 to 22 h |
| 1920 x 804 | About 30 to 45 s | 3 to 5 h | 22 to 34 h |
| 3840 x 1608 | About 90 to 140 s | 9 to 14 h | 70 to 105 h |

The pilot is possible here in 1920 x 804. The full film and 4K need a real graphics card.

## Checklist for the pilot

- [ ] The launch is understood without sound
- [ ] Glove, salute and officer's hand hold in a still at full size
- [ ] Wheels, people, sun and markings agree between the shots
- [ ] No flicker, sliding feet, stepped shadows or missing frames
- [ ] The sound of the release is within one frame
- [ ] The last 3 seconds show ship, wake and sun
- [ ] Exactly 360 frames, and the saved settings give them again

A failed point sends back only its own shot.

## Look test, for the record

170 frames, about 65 minutes. The film tool does not change the viewer. The construction film (Timelapse) stays separate.
