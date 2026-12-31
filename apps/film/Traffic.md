# Deck Cycle • Traffic

The 3:02 cut adds 1,677 frames after rc29. It keeps the 83-shot edit and its source timing available separately. Choose **Scene → Cinematic → Start at lift** to review the inserts or **Deck Cycle · 3:02** to start at the beginning. Use the flight deck layout, 60 crew, catapult 2 and default flight parameters.

| Frame at 24 fps | Camera | Staging |
|---:|---|---|
| 1184 | liftPair | Look down over the port aft edge, then move back 6.1 m and tilt up as C1 and C2 rise together. Hold at deck level before cutting. |
| 1340 | liftSide | Replay the final 4.16 m of the C1/C2 rise in profile from the forward end of the platform. Hold the camera at crew eye height. |
| 1484 | twinJBD | Frame both waist catapult deflectors from a low angle. Number 3 starts at 0.12 s and number 4 at 0.39 s. Each takes 3.2 s to reach 50 degrees. |
| 1580 | taxiGap | Hold near the D6 row as the taxiing jet crosses behind it. |
| 1658 | taxiTail | Shift forward to the D7 row to see the cockpit pass through the gap. |
| 1730 | taxiLow | Drop to 67 cm and follow the final braking movement. |
| 1784 | holdIn | Follow the holdback worker approaching the nose wheel and kneeling. |
| 1829 | holdOut | Reverse the view as the worker runs clear. |
| 1895 | directorRun | Pan with the director leaving the track and bracing. |
| 1949 | holdBoots | Repeat the clearing run at 27 cm above the deck for a footfall insert. |
| 1997 | turnLead | Pan with 242 entering the first bend. |
| 2069 | turnTails | Open up for both tails and the change of heading. |
| 2141 | turnLow | Follow 242 at wheel height as it comes around. |
| 2213 | turnFollow | Pick up 243 following the same line ten seconds later. |
| 2285 | rotorLane | Look across the moving jets toward the lifting Seahawk. |
| 2357 | rotorFeet | Follow the undercarriage as the deck falls away. |
| 2429 | rotorHover | Hold the hover against the passing fighters. |
| 2501 | rotorBreak | Compress the port slide and departure at 2.4×. |
| 2573 | hawkTurn | Meet the Hawkeye as it taxis toward CAT 2. |
| 2645 | hawkDisk | Look across the dome as the shuttle takes load. |
| 2717 | hawkStroke | Pan across the stroke toward the bow. |
| 2789 | hawkBow | Follow the aircraft as it clears the deck. |

The three taxi angles overlap one F/A-18F taxi to the shuttle. The parked rows provide real foreground geometry. The crew shots follow two moving characters by their existing role keys. The edit reuses the launch choreography and keeps camera shake off.

The lift follows a smooth 5.95 s rise (the side replay stretches the final section over 5.55 s) of 10.52 m. The stage samples the existing machinery from flight time and updates the parked aircraft height on each sample. Seeking away or ending playback restores the previous lift height and deflector angles. A different parking layout can leave the lift empty.

After building the viewer, use a dedicated output folder.

```sh
node Ocean/experience.mjs
python3 apps/film/render.py /tmp/traffic --deck-traffic --size 1280x536 --samples 8
python3 apps/film/cut.py /tmp/traffic /tmp/traffic.mp4
```

For isolated review add `--shots liftPair,liftSide,twinJBD,taxiGap,taxiTail,taxiLow,holdIn,holdOut,directorRun,holdBoots` to the render command. The original `--reference-cut` still produces 2,691 frames. The extended version produces 4,368. Source assets and credits are unchanged.

## Waist launch check

Shot 32 (frames 1484–1579) keeps the original fixed 27 mm lens. Aircraft 207 on catapult 3 and 211 on catapult 4 hold the launch solver's 7-second tension pose, including the launch bars and shuttle travel. Their checks start 0.43 seconds apart. The director and port checker attend 207, the officer and starboard checker attend 211. Let the shields naturally mask the aircraft. Neither aircraft fires in this insert. Leaving the shot hides both doubles and releases the crew and machinery overrides.

After integrating main through I58, the camera claims originally called I52 and I58 are I61 and I62 respectively. Historical branch names are unchanged.

## Moving deck · shots 40–51

Choose **Taxi turns · Seahawk · Hawkeye** to enter at frame 1997. Use the default MH-60R on W5. Two film-only F/A-18Fs follow a shared curved lane, separated by 30 m along X. Their wheels follow arc length. The first jet starts at X82 and advances 3 m/s along X. The second follows ten seconds behind. Both hide on exit. This is authored blocking without dynamic obstacle avoidance. Check crew clearances if changing the layout.

The first eight views run on the helicopter clock, starting at −13 s. The last four use the Hawkeye clock on CAT 2. Both use the existing flight solutions. The convoy uses its own 36 s clock so the cut to the catapult and the accelerated port departure do not affect taxi speed. Render into a fresh folder with `--deck-traffic`.
