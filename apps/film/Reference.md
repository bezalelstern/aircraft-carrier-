# Deck Cycle • Camera and blocking book

Choose **Scene → Cinematic → Deck Cycle · 3:02**. The extended edit has 105 shots and 4,368 frames at 24 fps. [Traffic.json](Traffic.json) adds 1,677 frames after rc29. The 83-shot version remains available separately. First Light, the 58-shot full film and the three-angle wire study remain available.

The source is the user-supplied 3,364-frame flight-deck excerpt from *Top Gun: Maverick* at 30 fps. Boundaries were identified from changes between adjacent frames and reviewed as image pairs. The cut at source frame 2503 returns from a whip pan to a low cable insert. Foreground occlusions at 1915 and 2070 stay inside their takes. No film footage, credit artwork, score or dialogue is distributed. All 3D asset credits remain with the original project.

Each source boundary is rounded independently to 24 fps. The resulting 2,691 frames last 112.125 seconds. Maximum rounding error is 16.7 ms. Source ranges are zero-based and exclude their final frame. Screen time is continuous. Simulation time can jump or repeat. All coordinates use metres in the moving ship frame, X forward, Y up, Z starboard. The flight deck is near Y20.02. Camera offsets relative to people follow ship axes. See [Reference.json](Reference.json) for exact eyes, aims, keyframes, focus and lens settings. Focal lengths are virtual choices on a 36 mm gate. They are estimates from composition.

## Read the edit

**A · 01–29** follows the first F/A-18F from X212 into catapult 2. The hands pass the action from director to holdback to two checkers to pilot to officer. The rail must still be readable until the tires break the skyline. A return to the officer bridges the cut to the parked row.

**T · 30–39** covers the lift, paired shields, taxi and crew. See [Traffic.md](Traffic.md) for staging. Shot 32 uses two additional rigged aircraft.

**T · 40–51** follows two folded-wing fighters through an S bend, the MH-60R from rotor spin to port departure and the E-2D from taxi through launch. The convoy clock stays continuous across simulation changes.

**B · 52–75** introduces the work between launches. Cross-cut between D6–D8, the starboard service team, the launch fitting and a second launch. The cart, booth and group actions in the pickup list have stand-ins in this build.

**C · 76–91** approaches along the angled deck. Show the hook before impact, show wire 2 carrying load, then let the audience see braking. The low inserts repeat one arrest. Keep only one impact if sound is added. The late cut across the platform bridges to the next departure.

**D · 92–93**, **E · 94–96** and **F · 97–104** alternate a launch wipe, another arrival and a final climb. **105** returns to E after arrest. These letters are editing labels. All passes use the same rigged F/A-18F and existing markings. Only one aircraft is controlled at once. The parking list captures 26 other layout positions. The air wing stays parked outside its featured passes. Deck work uses staged crew rather than live traffic.

## Playback and capture

Use the default flight settings, CAT 2, 25 kt model wind, launch mass 26,000 kg and landing mass 19,500 kg, pass 1, nominal aim and offset. The sea uses Sunset, Film Look, 0% roughness, lightning enabled and 22 kt ship speed. The independent landing model retains its default roughness 0.3. Crew count is 60. Handheld amplitude is zero. Mechanical buzz is retained on mounted views. Rebuild before capture.

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
node --test tests/angles.test.mjs
python3 apps/film/render.py /tmp/deck-proof --deck-traffic --size 960x402 --samples 2 --still rc23:6 --still rc58:8 --still rc61:8
python3 apps/film/render.py /tmp/deck-master --deck-traffic --size 1920x804 --samples 12
python3 apps/film/cut.py /tmp/deck-master /tmp/Deck-Cycle.mp4
```

## Camera audit

The 22 T inserts use new setups. Of the 83 base shot slots, 31 retain the original camera path and lens with retimed keys, 31 change the framing of a related camera, and 21 introduce a new setup. Reuse describes geometry, not a guaranteed match to the source performance. A dash means the older setup is outside this cut. The 58 original IDs below are taken from FirstLight.json and Recovery.json.

| Prior ID | Retimed | Reframed |
|---|---|---|
| fl_waterline | — | — |
| fl_aerial | — | — |
| fl_reveal | — | rc75 |
| fl_tracking | rc31 | rc03, rc38 |
| fl_signal | rc33 | rc06, rc16 |
| fl_under | rc10 | rc01, rc08, rc42 |
| fl_gear | rc32 | rc11, rc40 |
| fl_canopy | rc05, rc43 | — |
| fl_shield | rc14 | — |
| fl_telephoto | — | rc04, rc07 |
| fl_fire | rc20 | — |
| fl_salute | rc21 | rc41 |
| fl_silhouette | rc23 | rc22, rc29, rc76 |
| fl_decklow | rc24 | rc79 |
| fl_rail | rc51 | rc70, rc71 |
| fl_side | rc47, rc80 | rc02, rc26 |
| fl_cockpit | — | — |
| fl_edge | rc48 | rc52, rc82 |
| fl_wing | — | — |
| fl_wake | rc28 | — |
| return | — | rc54 |
| island | — | — |
| line | rc30 | — |
| plane | rc53 | — |
| stores | rc35 | — |
| fuel | — | — |
| runner | rc34, rc73 | — |
| steps | rc36 | rc13, rc69 |
| tugs | — | — |
| blue | rc74 | — |
| rescue | — | — |
| lift | — | — |
| kneel | — | — |
| landingLane | — | — |
| arrest | rc60 | — |
| paddles | rc68 | rc55 |
| clear | — | — |
| inbound | — | — |
| final | — | — |
| ball | — | — |
| down | — | — |
| hook | — | rc57 |
| center | — | rc66 |
| ramp | — | rc72 |
| flare | rc64 | — |
| mains | — | — |
| catch | — | — |
| wire_line | rc58 | — |
| wire_shoe | rc61 | — |
| wire_draw | rc62 | — |
| brake | rc59 | — |
| wire | rc67 | — |
| roll | — | — |
| stop | — | — |
| release | — | — |
| after | — | — |
| plan | — | — |
| out | — | rc83 |

## Shot order

The positions in the last column are sampled at the first and last displayed frames, even for off-camera aircraft. A star marks a separate pickup below. The three wire views are rc58, rc61 and rc62. rc63 and rc65 are extra low obliques.

| Screen in | Shot / pass | Source frames | Reference composition | Camera / mm | Staging | Flight seconds · XYZ first → last |
|---|---|---|---|---|---|---|
| 00:00.000 | rc01 · A · Under the nose | 0–183 | Low moving gear, boots in depth | adapt fl_under · 30 | Track the nose axle aft through taxi. Holdback waits on the starboard side. Keep the horizon below the belly. | -6.4–-3.077 · 212.213/20.01/-4.044 → 217.86/20.01/-4.192 |
| 00:06.083 | rc02 · A · Paired tails | 183–285 | Side silhouette, next jet stacked behind | adapt fl_side · 38 | Move parallel to the jet as it brakes toward the shuttle. H1–H5 stay folded. ★ | -3–-0.806 · 217.991/20.01/-4.195 → 220.82/20.01/-4.269 |
| 00:09.500 | rc03 · A · Line of hands | 285–353 | Multiple silhouettes beckon at sunset | adapt fl_tracking · 31 | Director draws both hands in. Frame the officer behind the approach line and let the pilot close. ★ | -2–-0.565 · 219.634/20.01/-4.238 → 220.937/20.01/-4.272 |
| 00:11.750 | rc04 · A · Face the nose | 353–452 | Frontal line-up between parked fins | adapt fl_telephoto · 54 | Director changes from come to stop. Hold the nose on center as the main wheels settle. | -0.65–0.403 · 220.9/20.01/-4.271 → 221.051/20.017/-4.275 |
| 00:15.083 | rc05 · A · Two helmets | 452–523 | Backlit tandem seats in profile | reuse fl_canopy · 94 | Slide across the canopy. Keep both seats in the crop while the holdback moves in. | 0.45–2.008 · 221.051/20.014/-4.275 → 221.05/20.02/-4.275 |
| 00:17.417 | rc06 · A · Both palms | 523–582 | Yellow jersey seen from behind, hands raised | adapt fl_signal · 44 | Follow the director from stop into tension. Keep both elbows clear of the edge. ★ | 0.1–1.471 · 221.05/20.013/-4.275 → 221.05/20.02/-4.275 |
| 00:19.417 | rc07 · A · On the stripe | 582–657 | Head-on fighter under guidance | adapt fl_telephoto · 83 | Hold a long axis on the nose. Director steps the jet onto its mark. Holdback approaches after stop. ★ | -0.5–1.221 · 220.962/20.01/-4.273 → 221.05/20.014/-4.275 |
| 00:21.917 | rc08 · A · Crossing legs | 657–722 | Boots crossing in front of tires | adapt fl_under · 42 | Follow the last two steps of the holdback into the kneel beside the nose wheels. | 1.47–3.128 · 221.05/20.02/-4.275 → 221.05/20.02/-4.275 |
| 00:24.083 | rc09 · A · Hands below the strut | 722–759 | Hand-level mechanical work in silhouette | new crew:launch holdback · 35 | Keep the crouched worker low in frame and let the forearms mask the gap to the fitting. ★ | 2.55–3.308 · 221.05/20.021/-4.275 → 221.05/20.012/-4.275 |
| 00:25.292 | rc10 · A · Load path | 759–799 | Nose gear, working hand and bar | reuse fl_under · 54 | Slide towards the tire. Holdback remains down along the starboard wheel while the launch bar seats. | 2.15–3.248 · 221.05/20.014/-4.275 → 221.05/20.015/-4.275 |
| 00:26.625 | rc11 · A · Shuttle lip | 799–830 | Extreme detail of bar on shuttle | adapt fl_gear · 45 | Isolate the bar and the shoe at deck height. Keep the upper strut outside the frame. | 3.25–3.85 · 221.05/20.015/-4.275 → 221.029/20.023/-4.275 |
| 00:27.667 | rc12 · A · Clear the axle | 830–863 | Crew peeling away through vapour | new crew:launch holdback · 42 | Track the holdback away from the axle as the director holds tension. ★ | 4.3–5.185 · 221.028/20.021/-4.275 → 221.029/20.018/-4.275 |
| 00:28.750 | rc13 · A · Shadow on the track | 863–908 | Boots and diagonal lines | adapt steps · 34 | Follow the heel strike outboard. Leave half the width for the deck stripe. | 4.85–5.754 · 221.03/20.016/-4.275 → 221.028/20.021/-4.275 |
| 00:30.250 | rc14 · A · Shield rising | 908–950 | Blast panel tilts up between signals | reuse fl_shield · 30 | Revisit the rear quarter to read the panel hinge. Checkers stay clear on either side. | 2.9–4.275 · 221.051/20.014/-4.275 → 221.029/20.019/-4.275 |
| 00:31.667 | rc15 · A · Island beyond | 950–1023 | Tower above the flight line | new deck · 55 | Look aft along the lane. Hold the island against the sky and compress the parked rows behind the active jet. | 4.25–5.96 · 221.03/20.018/-4.275 → 221.031/20.012/-4.275 |
| 00:34.083 | rc16 · A · Port check | 1023–1088 | Green jersey turns and approves | adapt fl_signal · 41 | Catch the change from waiting to thumb. Keep the wrist clear of the helmet. | 5.25–6.95 · 221.031/20.015/-4.275 → 221.028/20.022/-4.275 |
| 00:36.250 | rc17 · A · Two sides clear | 1088–1114 | Two low checkers spreading their arms | new jet · 17 | See both sides of the jet from aft as the second checker confirms clearance. ★ | 5.65–6.333 · 221.028/20.023/-4.275 → 221.028/20.023/-4.275 |
| 00:37.125 | rc18 · A · Glove to sky | 1114–1139 | Rear three-quarter checker and extended arm | new crew:launch checker starboard · 40 | Keep the raised thumb above the shoulder. Hold other personnel back on the starboard line. | 6.3–6.854 · 221.028/20.023/-4.275 → 221.028/20.021/-4.275 |
| 00:37.958 | rc19 · A · Answer from port | 1139–1165 | Helmet rim below one vertical finger | new crew:launch checker port · 38 | Reverse to port. Cut on the raised hand before the engine insert. ★ | 6.82–7.403 · 221.029/20.02/-4.275 → 221.03/20.017/-4.275 |
| 00:38.833 | rc20 · A · Hot petals | 1165–1208 | Nozzles light under the tails | reuse fl_fire · 77 | Follow the existing burner ramp from the rear quarter. Let heat distortion cross the second nozzle. | 6.45–7.619 · 221.029/20.018/-4.275 → 221.028/20.022/-4.275 |
| 00:40.250 | rc21 · A · Pilot answers | 1208–1242 | Pilot acknowledges through canopy | reuse fl_salute · 135 | Revisit the pilot cue through the front quarter. Hold the hand and visor in focus. | 5.1–6.169 · 221.028/20.023/-4.275 → 221.029/20.019/-4.275 |
| 00:41.417 | rc22 · A · Dropping low | 1242–1263 | Shooter dropping under the nose | adapt fl_silhouette · 44 | Follow the launch officer into the crouch. Director holds the brace. | 8.28–8.905 · 221.028/20.021/-4.275 → 221.028/20.021/-4.275 |
| 00:42.083 | rc23 · A · Point down track | 1263–1277 | Low yellow jersey sweeps one arm forward | reuse fl_silhouette · 41 | Hold the pointing arm against open deck and keep the planted foot visible. | 9.02–9.478 · 221.03/20.017/-4.275 → 221.028/20.021/-4.275 |
| 00:42.583 | rc24 · A · First turn | 1277–1305 | Nose wheel starts past a tractor | reuse fl_decklow · 48→22 | Look into the first wheel rotation as the shuttle releases. Keep chocks personnel outboard. | 9.44–10.315 · 221.028/20.021/-4.275 → 228.417/20.008/-4.468 |
| 00:43.500 | rc25 · A · Held clearance | 1305–1323 | Gloved thumb held while fuselage passes | new crew:launch checker port · 36 | Stay with the port checker through the first movement. The launch jet pulls away in depth. ★ | 9.75–10.238 · 221.603/19.984/-4.29 → 227.03/19.999/-4.432 |
| 00:44.083 | rc26 · A · Across the bow | 1323–1355 | High side run beside sea | adapt fl_side · 40 | Carry the accelerating jet parallel to the deck edge. Keep the horizon just above its fins. | 10.25–11.292 · 227.248/20.001/-4.438 → 258.611/20.006/-5.26 |
| 00:45.167 | rc27 · A · Belly rail | 1355–1388 | Underbody view down the track | new jet · 14 | Ride just aft of the twin tires. Allow the deck to drop away as the jet clears the bow. | 11.43–12.472 · 264.765/19.992/-5.421 → 325.813/20.071/-7.021 |
| 00:46.250 | rc28 · A · Through the fins | 1388–1442 | Rear-facing mount over open water | reuse fl_wake · 19→27 | Hold the island between the tails. Let the wake narrow as the aircraft gains distance. | 12.65–14.442 · 338.121/20.125/-7.344 → 471.772/18.82/-10.846 |
| 00:48.083 | rc29 · A · After the blast | 1442–1480 | Two figures silhouetted in the aftermath | adapt fl_silhouette · 34 | Cut back to the low officer with the director braced clear of the track. ★ | 10.1–11.188 · 224.92/19.984/-4.377 → 254.278/20.008/-5.146 |
| 00:49.333 | liftPair · T · Two up from the hangar | Original | deck | new · 15 | Look down over the port aft edge, then move back 6.1 m and tilt up as C1 and C2 rise together. Hold at deck level before cutting. | 0–6.458 · frames 1184–1339 |
| 00:55.833 | liftSide · T · Port lift in profile | Original | deck | new · 21 | Replay the final 4.16 m of the C1/C2 rise in profile from the forward end of the platform. Hold the camera at crew eye height. | 0–5.958 · frames 1340–1483 |
| 01:01.833 | twinJBD · T · Two blast deflectors | Original | deck | new · 27 | 207 on CAT 3 and 211 on CAT 4 hold the normal 7 s tension pose with launch bars engaged. The director and port checker cover 207, the officer and starboard checker cover 211. Pitch checks begin at 0.05 and 0.48 s, roll follows by 0.22 s and rudder by 0.41 s. Shields rise at 0.12 and 0.39 s to 50° over 3.2 s. Allow partial occlusion. Hold both jets. | 0–3.958 · frames 1484–1579 |
| 01:05.833 | taxiGap · T · Between the noses | Original | deck | new · 46 | Hold near the D6 row as the taxiing jet crosses behind it. | -6.45–-3.242 · frames 1580–1657 |
| 01:09.083 | taxiTail · T · Through the parked line | Original | deck | new · 57 | Shift forward to the D7 row to see the cockpit pass through the gap. | -4.55–-1.592 · frames 1658–1729 |
| 01:12.083 | taxiLow · T · Below the folded wings | Original | deck | new · 48 | Drop to 67 cm and follow the final braking movement. | -2.25–-0.042 · frames 1730–1783 |
| 01:14.333 | holdIn · T · Running to the fitting | Original | deck | new · 37 | Follow the holdback worker approaching the nose wheel and kneeling. | 0.1–1.933 · frames 1784–1828 |
| 01:16.208 | holdOut · T · Clear of the wheels | Original | deck | new · 31 | Reverse the view as the worker runs clear. | 4.75–7.458 · frames 1829–1894 |
| 01:18.958 | directorRun · T · Director crossing | Original | deck | new · 33 | Pan with the director leaving the track and bracing. | 5.95–8.158 · frames 1895–1948 |
| 01:21.208 | holdBoots · T · Boots on the stripe | Original | deck | new · 40 | Repeat the clearing run at 27 cm above the deck for a footfall insert. | 5.6–7.558 · frames 1949–1996 |
| 01:23.208 | turnLead · T · Nose into the turn | Original | deck | new · 37 | Pan with 242 entering the first bend. | helo -13–-10.042 · frames 1997–2068 |
| 01:26.208 | turnTails · T · Two through the bend | Original | deck | new · 25 | Open up for both tails and the change of heading. | helo -10–-7.042 · frames 2069–2140 |
| 01:29.208 | turnLow · T · Main wheels across the stripe | Original | deck | new · 24 | Follow 242 at wheel height as it comes around. | helo -7–-4.042 · frames 2141–2212 |
| 01:32.208 | turnFollow · T · Second jet follows | Original | deck | new · 36 | Pick up 243 following the same line ten seconds later. | helo -4–-1.042 · frames 2213–2284 |
| 01:35.208 | rotorLane · T · Across the taxi lane | Original | deck | new · 36 | Look across the moving jets toward the lifting Seahawk. | helo -1–1.958 · frames 2285–2356 |
| 01:38.208 | rotorFeet · T · Wheels clear the deck | Original | jet | new · 39 | Follow the undercarriage as the deck falls away. | helo 2–4.958 · frames 2357–2428 |
| 01:41.208 | rotorHover · T · Hover above the line | Original | deck | new · 33 | Hold the hover against the passing fighters. | helo 5–7.958 · frames 2429–2500 |
| 01:44.208 | rotorBreak · T · Over the port edge | Original | deck | new · 31 | Compress the port slide and departure at 2.4×. | helo 8–15.100 · frames 2501–2572 |
| 01:47.208 | hawkTurn · T · Twin props on approach | Original | deck | new · 30 | Meet the Hawkeye as it taxis toward CAT 2. | hawk -5.5–-2.542 · frames 2573–2644 |
| 01:50.208 | hawkDisk · T · Under the radar dome | Original | jet | new · 27 | Look across the dome as the shuttle takes load. | hawk 7–9.958 · frames 2645–2716 |
| 01:53.208 | hawkStroke · T · Down the rail | Original | deck | new · 16 | Pan across the stroke toward the bow. | hawk 10–12.958 · frames 2717–2788 |
| 01:56.208 | hawkBow · T · Beyond the bow | Original | jet | new · 36 | Follow the aircraft as it clears the deck. | hawk 13–15.958 · frames 2789–2860 |
| 01:59.208 | rc30 · B · The other row | 1480–1520 | Compressed stack of parked noses | reuse line · 35 | Glide above D6–D8. Aircraft crew 10 and 11 hold by the row. Keep all parked jets fixed. | 1–2.163 · 221.05/20.015/-4.275 → 221.05/20.013/-4.275 |
| 02:00.542 | rc31 · B · Signal through the wash | 1520–1552 | Yellow figure passes through haze | reuse fl_tracking · 43 | Move around the director as tension comes on. Hold the active jet beyond the shoulders. ★ | 2–2.938 · 221.05/20.021/-4.275 → 221.051/20.015/-4.275 |
| 02:01.625 | rc32 · B · Low wheel study | 1552–1572 | Dark tire under an external tank | reuse fl_gear · 78 | Pick up the nose gear instead of the store and bring the tire into focus. ★ | 2.8–3.3 · 221.051/20.011/-4.275 → 221.05/20.013/-4.275 |
| 02:02.292 | rc33 · B · Across the radome | 1572–1604 | Marshaller gestures across the fighter nose | reuse fl_signal · 93 | Keep the director in tension. Hold the angular separation of arms and jet. | 3.4–4.3 · 221.048/20.011/-4.275 → 221.028/20.021/-4.275 |
| 02:03.333 | rc34 · B · Passing the parked line | 1604–1627 | Crew and line equipment move past parked aircraft | reuse runner · 46 | Follow aircraft 3 across the starboard work area. Aircraft 2 holds off its path. ★ | 3.9–4.65 · 221.029/20.019/-4.275 → 221.031/20.013/-4.275 |
| 02:04.125 | rc35 · B · Red team heave | 1627–1642 | Red jerseys lean into a cart | reuse stores · 49 | Drop to weapons 2 at the knees. Weapons 0 and 1 stay outside the jet envelope. ★ | 4.32–4.71 · 221.028/20.022/-4.275 → 221.032/20.011/-4.275 |
| 02:04.625 | rc36 · B · Wheels at boot height | 1642–1660 | Low crossing cart wheels and feet | reuse steps · 43 | Lead aircraft 3 with the camera at shin height. Let a full stride cross the center. ★ | 4.8–5.342 · 221.031/20.013/-4.275 → 221.032/20.012/-4.275 |
| 02:05.208 | rc37 · B · Shoulder load | 1660–1712 | Backlit worker carries a tool | new crew:weapons 3 · 43 | Frame weapons 3 in profile. Keep weapons 4 at the next post. ★ | 5.1–6.467 · 221.028/20.023/-4.275 → 221.029/20.017/-4.275 |
| 02:06.958 | rc38 · B · Clear the point | 1712–1757 | Glove crosses the pointed nose | adapt fl_tracking · 33 | Track the director from tension into the jog. Leave room on the outboard side. | 5.58–6.79 · 221.028/20.021/-4.275 → 221.029/20.018/-4.275 |
| 02:08.458 | rc39 · B · Hands overhead | 1757–1777 | Pair of raised arms below wing | new crew:launch checker starboard · 33 | Look up from below the starboard checker as the hand comes up. ★ | 6.05–6.613 · 221.031/20.013/-4.275 → 221.031/20.012/-4.275 |
| 02:09.125 | rc40 · B · Securing pin | 1777–1793 | Glove and metal latch | adapt fl_gear · 46 | Revisit the launch fitting in profile, holding the pin end against the light. ★ | 3–3.367 · 221.051/20.018/-4.275 → 221.049/20.011/-4.275 |
| 02:09.625 | rc41 · B · Helmet salute | 1793–1834 | Helmet fills frame as hand rises | adapt fl_salute · 82 | Crop to the forward seat on acknowledgment. Keep the canopy rim below the visor. ★ | 5.45–6.783 · 221.031/20.014/-4.275 → 221.029/20.018/-4.275 |
| 02:11.000 | rc42 · B · One last reach | 1834–1852 | Crouched checker reaches away from nose wheel | adapt fl_under · 33 | Take the transition out of kneel into the clearing jog. ★ | 3.94–4.506 · 221.031/20.017/-4.275 → 221.028/20.021/-4.275 |
| 02:11.625 | rc43 · B · Canopy in profile | 1852–1875 | Two flight seats cross the light | reuse fl_canopy · 94 | Slide rearward past the forward seat. The crew are already outside the track. | 8–8.609 · 221.03/20.015/-4.275 → 221.03/20.015/-4.275 |
| 02:12.375 | rc44 · B · Rail breakaway | 1875–1889 | Low launch mechanism disappearing | new jet · 32 | Cut across launch release at 9.50. Hold focus on the shoe and moving bar. | 9.44–9.857 · 221.028/20.021/-4.275 → 222.29/20.004/-4.308 |
| 02:12.833 | rc45 · B · Backlit go | 1889–1907 | Thumb appears below the passing wing | new crew:launch checker starboard · 41 | Stay on the starboard hand through release. Use the accelerating fuselage for the wipe. | 9.7–10.254 · 221.374/19.984/-4.284 → 227.318/20.002/-4.44 |
| 02:13.458 | rc46 · B · Outside the lane | 1907–1920 | Two watchers, jet moving behind them | new crew:launch checker port · 48 | Hold the port checker at the edge of the frame and let the jet depart. ★ | 10.28–10.655 · 227.773/20.005/-4.452 → 236.294/19.997/-4.675 |
| 02:13.875 | rc47 · B · Fast across | 1920–1945 | Side blur clears into vapor | reuse fl_side · 20 | Carry the aft quarter along the track. Hold the director in brace on deck. ★ | 10.71–11.502 · 237.822/20.005/-4.715 → 268.155/19.993/-5.51 |
| 02:14.708 | rc48 · B · Bow exit | 1945–1997 | Rear quarter and aircraft lifting over bow | reuse fl_edge · 58→48→75 | Pan past the end of the catapult and into the dip beyond the edge. | 11.52–13.194 · 269.012/19.995/-5.532 → 376.817/19.712/-8.358 |
| 02:16.458 | rc49 · B · Control station | 1997–2023 | Aircraft recedes beyond low control windows | new deck · 35 | Look down the catapult from the shoulder of the control area. Keep the track above the lower third. ★ | 11.55–12.342 · 270.503/19.998/-5.571 → 317.026/20.028/-6.791 |
| 02:17.292 | rc50 · B · Over yellow shoulders | 2023–2052 | Inside booth behind yellow jersey | new crew:launch officer · 29 | Move behind the officer instead and frame the departure over the shoulder. ★ | 10.45–11.36 · 231.219/19.994/-4.542 → 261.606/19.999/-5.338 |
| 02:18.292 | rc51 · B · Over the lens | 2052–2078 | Fuselage wipes the lens at deck height | reuse fl_rail · 19 | Set the lens beside the line. The jet passes the fixed camera as its main gear reaches X265. | 10.88–11.672 · 243.043/19.998/-4.852 → 276.631/20.01/-5.732 |
| 02:19.125 | rc52 · B · Emptying track | 2078–2102 | Departure silhouetted against clouds | adapt fl_edge · 37 | From the port edge let the jet shrink toward the horizon. Keep the deck stripe static. | 12.1–12.892 · 301.235/20.007/-6.377 → 355.071/20.038/-7.788 |
| 02:19.958 | rc53 · B · Reset on deck | 2102–2124 | Crew pull a line and call out | reuse plane · 30 | Cut to aircraft 10 by D8. Keep aircraft 11 still at the adjacent position. ★ | 12.9–13.48 · 355.674/20.032/-7.804 → 397.827/19.329/-8.908 |
| 02:20.667 | rc54 · C · Turn home | 2124–2178 | Aircraft beside carrier on glittering sea | adapt return · 31 | Approach from aft starboard. Keep the angled deck and ship silhouette in one wide view. | 6.8–8.463 · -271.338/41.939/51.617 → -178.505/36.192/36.664 |
| 02:22.458 | rc55 · C · Watch the ball | 2178–2214 | Approach behind a headset silhouette | adapt paddles · 47 | Look over landing 3 toward the inbound jet. Landing 4–6 hold their platform. ★ | 9.4–10.473 · -126.195/32.885/28.201 → -66.151/29.188/18.601 |
| 02:23.667 | rc56 · C · Island and final | 2214–2262 | Descending jet framed alongside the island | new deck · 72 | Track along the angled approach from high above port. Allow the sea to separate wings from deck. ★ | 10.28–11.626 · -76.967/29.83/20.328 → -1.402/25.313/8.215 |
| 02:25.292 | rc57 · C · Hook first | 2262–2298 | Rear gear and hook descend toward the line | adapt hook · 39 | Frame both mains, let the shoe meet wire 2, then read the first compression. | 12.57–13.121 · 51.814/22.125/-0.353 → 82.784/20.363/-5.347 |
| 03:02.458 | rc58 · C · Wire two | 2298–2318 | A wheel flashes past a cable at deck level | reuse wire_line · 33 | Look along the resting wire. The shoe crosses X72 and starts pulling it forward. Replay from before engagement. | 12.994–13.107 · 75.677/20.748/-4.203 → 81.978/20.417/-5.218 |
| 02:27.125 | rc59 · C · Rolling out | 2318–2353 | Rear of jet moves away past observers | reuse brake · 54→36 | Pan from the port side as the nose settles. Keep observers on the far edge. ★ | 13.11–14.145 · 82.166/20.404/-5.248 → 132.175/20.065/-13.277 |
| 02:28.292 | rc60 · C · Heads turn | 2353–2384 | Deck crew watch the jet disappear in spray | reuse arrest · 46 | Cut to landing 1 and 2 beside the lane. Hold their feet outside the arresting area. ★ | 14.1–14.9 · 130.374/20.091/-12.981 → 157.102/20.057/-17.627 |
| 02:29.333 | rc61 · C · Inside the bight | 2384–2404 | Cable tightens near the deck | reuse wire_shoe · 38 | Replay the catch from beside the shoe. The wire lifts with the hook and starts to form a V. | 13.04–13.19 · 78.255/20.599/-4.618 → 86.625/20.157/-5.965 |
| 02:30.000 | rc62 · C · Two legs | 2404–2427 | Cable arches against the sea | reuse wire_draw · 32 | Travel with the hook and watch the two legs separate astern. Hold the shoe on center. ★ | 13.2–13.448 · 87.189/20.134/-6.056 → 100.398/20.053/-8.175 |
| 02:30.792 | rc63 · C · Cross deck pull | 2427–2455 | Pendant runs laterally away from camera | new rail · 34 | Stay just above pendant height. Track diagonally toward the shoe as payout increases. | 13.46–13.95 · 101.019/20.062/-8.275 → 124.11/20.179/-11.964 |
| 02:31.708 | rc64 · C · Fast pan | 2455–2503 | Side approach into touchdown and whip | reuse flare · 34 | Revisit the ramp crossing from port. Follow the wings through impact and the first second of braking. | 12.44–13.889 · 44.518/22.549/0.824 → 121.455/20.209/-11.538 |
| 02:33.292 | rc65 · C · Line snaps up | 2503–2518 | Taut line sweeps across a fixed horizon | new rail · 41 | Look forward along the port leg. Let the hook pull the pendant through frame. | 13.09–13.278 · 81.059/20.44/-5.07 → 91.43/20.009/-6.737 |
| 02:33.792 | rc66 · C · Square to the ramp | 2518–2535 | Head-on compression, nose light on center | adapt center · 106 | Replay the last few metres head-on. Let both mains take weight before the nose drops. | 12.85–13.218 · 67.594/21.215/-2.9 → 88.164/20.102/-6.213 |
| 02:34.375 | rc67 · C · Braking from above | 2535–2555 | Fast overhead pass along parked aircraft | reuse wire · 35 | Run aft and above the loaded cable. Keep the jet and both lines in the same moving view. | 14.36–14.985 · 140.27/19.995/-14.644 → 159.331/20.033/-18.022 |
| 02:35.042 | rc68 · C · Watch calls | 2555–2583 | Group calls across the deck | reuse paddles · 50 | Cut to landing 3 and platform partners as the jet slows through the last few metres. ★ | 15.1–15.914 · 162.185/20.008/-18.522 → 175.745/20.006/-20.777 |
| 02:35.958 | rc69 · C · Feet on deck | 2583–2625 | Boots in a cluster below the airframe | adapt steps · 29 | Hold at boot height on the landing team as C reaches rest. No crossing of the live cable. ★ | 15.99–17.173 · 176.398/20.01/-20.885 → 176.806/20.007/-20.976 |
| 02:37.375 | rc70 · D · Into the frame | 2625–2632 | A nose enters across open sea | adapt fl_rail · 21 | Begin a separate departure insert. Fixed camera on starboard, nose cuts across the line first. | 11.66–11.868 · 276.034/20.009/-5.716 → 287.353/20.002/-6.013 |
| 02:37.625 | rc71 · D · Tail wipe | 2632–2639 | Tail flashes away into clear sky | adapt fl_rail · 25 | Finish the same pass with a tighter view. Hold horizon level after the tail leaves. | 11.91–12.077 · 289.761/19.999/-6.076 → 299.753/20.005/-6.338 |
| 02:37.833 | rc72 · E · Another return | 2639–2669 | Approach between two moving deck workers | adapt ramp · 41 | Switch to a fresh landing setup. Pan from outside the stern to catch the gear descending. ★ | 12.07–12.99 · 23.642/23.786/4.186 → 75.448/20.762/-4.166 |
| 02:38.833 | rc73 · E · Out of the wash | 2669–2689 | Yellow worker shields face in haze | reuse runner · 46 | Follow aircraft 3 on the starboard side. E passes the wire out of frame. ★ | 13.1–13.663 · 81.63/20.436/-5.162 → 110.995/20.159/-9.866 |
| 02:39.500 | rc74 · E · Two hands meet | 2689–2710 | Two workers exchange a high five | reuse blue · 23 | Frame tow 4 and the next staging position outside the landing lane. ★ | 13.74–14.353 · 114.682/20.205/-10.455 → 140.042/19.994/-14.604 |
| 02:40.208 | rc75 · F · Length of the deck | 2710–2810 | High axial view into sunlight | adapt fl_reveal · 47 | Change to a fresh launch setup. Hold the bow and two tracks as F moves from rest to the end of the stroke. | 8.7–11.86 · 221.029/20.018/-4.275 → 286.893/20.003/-6.001 |
| 02:43.542 | rc76 · F · Below the wing | 2810–2843 | Kneeling crew frame the next launch | adapt fl_silhouette · 27 | Cut back to the officer going down as the director braces clear. Leave negative space beside the pointing arm. | 8.34–9.319 · 221.029/20.018/-4.275 → 221.029/20.018/-4.275 |
| 02:44.625 | rc77 · F · Final thumb | 2843–2858 | A raised thumb above the horizon | new crew:launch checker port · 37 | Isolate the checker holding clearance. Keep the helmet and raised hand side by side. | 7.8–8.235 · 221.03/20.015/-4.275 → 221.028/20.022/-4.275 |
| 02:45.125 | rc78 · F · Held breath | 2858–2903 | Fast pan resolves into a low green jersey | new crew:launch holdback · 36 | Hold the braced worker outboard before the launch. Align the background row behind the shoulder. ★ | 8.28–9.651 · 221.028/20.021/-4.275 → 221.202/19.999/-4.279 |
| 02:46.625 | rc79 · F · Under load | 2903–2933 | Tires and hardware pass close to deck | adapt fl_decklow · 44 | Stay beside the nose wheel across release. Let the gear unload as F starts moving. | 9.43–10.34 · 221.028/20.021/-4.275 → 228.916/20.008/-4.482 |
| 02:47.625 | rc80 · F · Across the stripe | 2933–2984 | Aircraft accelerates from profile into rear view | reuse fl_side · 20 | Ride parallel to F. Let the engines replace the nose in frame as the shoulder falls behind. | 10.37–12.037 · 229.498/20.006/-4.497 → 297.305/20.001/-6.274 |
| 02:49.333 | rc81 · F · From the stern | 2984–3027 | Jet recedes with standing workers either side | new deck · 88 | Look directly down the lane. Follow the receding exhaust while the team holds its brace. | 11.92–13.28 · 290.33/19.999/-6.091 → 383.063/19.599/-8.521 |
| 02:50.792 | rc82 · F · Clear the ship | 3027–3132 | Aircraft climbing behind a deck silhouette | adapt fl_edge · 104 | Pan above the bow. Keep the initial dip before the climb into clear sky. ★ | 13.34–16.798 · 387.484/19.517/-8.637 → 670.4/30.894/-16.052 |
| 02:54.292 | rc83 · E · Hull in gold | 3132–3364 | Wide carrier recedes against the sun, fade | adapt out · 30 | Return to the recovered deck. Pull back over the sea for the entire closing hold. ★ | 20–27.513 · 175.528/20.011/-20.816 → 175.5/20.014/-20.928 |

## Mechanical cue sheet

Shot 32 runs from 01:01.833 to 01:05.833 exclusive. Keep the fixed 27 mm camera at [78, 20.45, −10] aimed at [103, 21.8, −25]. Shield 3 reaches its stop at 3.32 s and shield 4 at 3.59 s.

Numbers refer to the nominal simulated pass. The local frame can fall between exposures. Multiple rows for the same action indicate replay coverage. Settings that change the flight solution may shift these marks.

| Output near | Shot / pass | Event | Simulation s | Frame in shot |
|---|---|---|---|---|
| 00:13.792 | rc04 · A | Stop on shuttle | 0 | 48.75 |
| 00:20.125 | rc07 · A | Stop on shuttle | 0 | 17.14 |
| 00:30.125 | rc13 · A | Director clears | 5.7 | 32.90 |
| 00:33.667 | rc15 · A | Director clears | 5.7 | 48.33 |
| 00:34.667 | rc16 · A | Director clears | 5.7 | 13.50 |
| 00:35.208 | rc16 · A | Officer cue | 6.15 | 27.00 |
| 00:36.292 | rc17 · A | Director clears | 5.7 | 1.46 |
| 00:36.875 | rc17 · A | Officer cue | 6.15 | 14.63 |
| 00:40.875 | rc21 · A | Director clears | 5.7 | 15.16 |
| 00:41.375 | rc21 · A | Officer cue | 6.15 | 26.53 |
| 00:42.583 | rc23 · A | Launch | 9.5 | 11.52 |
| 00:42.625 | rc24 · A | Launch | 9.5 | 1.44 |
| 00:46.000 | rc27 · A | Stroke ends | 12.269 | 20.14 |
| 02:05.958 | rc37 · B | Director clears | 5.7 | 18.00 |
| 02:06.542 | rc37 · B | Officer cue | 6.15 | 31.50 |
| 02:07.083 | rc38 · B | Director clears | 5.7 | 3.47 |
| 02:07.625 | rc38 · B | Officer cue | 6.15 | 16.48 |
| 02:08.583 | rc39 · B | Officer cue | 6.15 | 2.67 |
| 02:09.875 | rc41 · B | Director clears | 5.7 | 6.00 |
| 02:10.333 | rc41 · B | Officer cue | 6.15 | 16.80 |
| 02:12.417 | rc44 · B | Launch | 9.5 | 1.44 |
| 02:15.458 | rc48 · B | Stroke ends | 12.269 | 18.34 |
| 02:15.833 | rc48 · B | Off bow | 12.636 | 27.33 |
| 02:17.167 | rc49 · B | Stroke ends | 12.269 | 17.26 |
| 02:19.292 | rc52 · B | Stroke ends | 12.269 | 4.06 |
| 02:19.667 | rc52 · B | Off bow | 12.636 | 12.86 |
| 03:02.292 | rc57 · C | Wire 2 | 13.051 | 23.56 |
| 03:02.375 | rc57 · C | Mains | 13.098 | 25.86 |
| 03:02.792 | rc58 · C | Wire 2 | 13.051 | 7.60 |
| 02:27.042 | rc58 · C | Mains | 13.098 | 13.87 |
| 02:27.458 | rc59 · C | Nose settles | 13.42 | 8.09 |
| 02:29.375 | rc61 · C | Wire 2 | 13.051 | 1.10 |
| 02:29.583 | rc61 · C | Mains | 13.098 | 5.80 |
| 02:30.667 | rc62 · C | Nose settles | 13.42 | 16.00 |
| 02:32.375 | rc64 · C | Wire 2 | 13.051 | 15.60 |
| 02:32.417 | rc64 · C | Mains | 13.098 | 16.80 |
| 02:32.750 | rc64 · C | Nose settles | 13.42 | 25.02 |
| 02:33.292 | rc65 · C | Mains | 13.098 | 0.47 |
| 02:34.083 | rc66 · C | Wire 2 | 13.051 | 7.09 |
| 02:34.167 | rc66 · C | Mains | 13.098 | 8.75 |
| 02:36.417 | rc69 · C | Stop | 16.397 | 11.36 |
| 02:39.208 | rc73 · E | Nose settles | 13.42 | 8.53 |
| 02:41.042 | rc75 · F | Launch | 9.5 | 20.00 |
| 02:46.417 | rc78 · F | Launch | 9.5 | 31.15 |
| 02:46.708 | rc79 · F | Launch | 9.5 | 1.77 |
| 02:49.708 | rc81 · F | Stroke ends | 12.269 | 8.73 |
| 02:50.083 | rc81 · F | Off bow | 12.636 | 17.90 |

## Pickups and substitutions

These directions describe unimplemented details or optional plates. Positions are proposed only. All percentages run from the in point to the out point of the indicated shot. Secondary plates are isolated from the live deck. They must be checked for clearances before animation.

| Shot | Owner | Missing detail | Blocking for the pickup |
|---|---|---|---|
| rc02 | Taxi double | Second moving taxi layer | At the cut, substitute a second rig for H4 in an isolated background plate. Keep the fold. Move X295.3 to 298.6 on Z12.1. Settle by the last frame. |
| rc03 | launch officer | Synchronized second marshaller | Mirror the director from the officer post. Lift at 15%, beckon at 50%, return at 90%. |
| rc06 | launch director | Dedicated rear shooter two-hand reset | Start at shoulder height. Uncross wrists at 35%, open both palms toward A by 70%, hold through cut. |
| rc07 | A | Single-engine airframe substituted | Retain the two-seat F/A-18F silhouette in this version. A single-engine match would need a separate model and rig. |
| rc09 | launch holdback | Hand-to-fitting contact and finger closure | Plant both knees at the existing post. Turn the right wrist toward the fitting at 20%, seat fingers by 50%, release by 90%. |
| rc12 | Deck FX | Localized steam bank | Emit low drift near X227 Z−4 before the first frame. Open the exit side by 60%. Keep the green helmet legible. |
| rc17 | launch checker port + starboard | Paired low lunge | Stagger the knee drops at 10% and 24%, shift weight outboard by 65%, preserve the thumb signal. |
| rc19 | launch checker port | Isolated index finger | At 30% close three fingers. Extend the index above the helmet through 90%. |
| rc25 | launch officer | Yellow hand replaced with checker | Alternate insert only. Reframe on the yellow glove at the officer post without moving into the lane. |
| rc29 | launch catapult 1 | Partner seated stretch | At the existing post, sit into the left hip by 35%. Extend one boot parallel to the track and hold. |
| rc31 | Deck FX | Dense drift across lens | Move a translucent veil from X241 to X235 on Z−9, peaking at 45%. Clear the hands first. |
| rc32 | B | Suspended tank close-up | Mount the camera below the inboard store facing the wheel. Keep the store safely above the deck throughout. |
| rc34 | aircraft 3 | Rolling hose reel | Parent the reel handle to the near palm. Offset the hub 0.65 m to the side, start rolling on the first step. |
| rc35 | weapons 0 + weapons 2 | Cooperative push and wheeled cart | Stage a separate cart insert. Start at X229 Z25 and X229 Z26, bend at 20%, push 0.45 m forward by 90%. Lock both palms to its rail. |
| rc36 | aircraft 3 | Caster and cart roll | Continue the reel path, spin the caster by travelled distance over radius. Cut as the front shoe overtakes the hub. |
| rc37 | weapons 3 | Tool prop, shoulder grip and walking carry | From the assigned post walk 1.4 m forward along X. Rest a tool across the right shoulder and settle the elbow at 25%. |
| rc39 | launch checker starboard | Two-arm raised tool cue | Use a two-handed insert from the same mark. Raise the tool through 45%, brace at full extension through cut. |
| rc40 | launch holdback | Pin insertion and matching hand IK | Align thumb with launch fitting by 25%, insert pin by 65%, open hand before cutting. |
| rc41 | launch officer | Deck salute replaced with pilot | For a reverse salute, pivot at the officer station, lift by 30%, touch visor at 55%, pull away by 95%. |
| rc42 | launch holdback | Extended arm sweep | Reach sideways at 20%, sweep away from the tires by 65%, return to the clearing path. |
| rc46 | launch catapult 1 | Second watcher and handheld bottle | Stage the partner 1.25 m aft of the port checker on the same side. Keep the bottle vertical while tracking B with the head. |
| rc47 | Deck FX | Full steam curtain | Send one low plume aft along the cleared rail. Peak as B exits, decay over the final third. |
| rc49 | Set | Glazed control pod foreground | Place a glazed foreground sill at X214 Z−18, eye height 1.75 m above deck. Retain the same vanishing point. |
| rc50 | Control operator | Control booth interior and seated operator | Separate interior insert at X213 Z−18. Seated shoulder line 1.25 m, look down the track, turn head right by 15 degrees at 70%. |
| rc53 | aircraft 10 + aircraft 11 | Two-person line pull and radio hand | Isolated two-shot at X227 and X228 on Z28. Tension the line at 35%, release at 75%. The second worker brings a hand to the headset. |
| rc55 | landing 3 | Headset grip and directed gaze | At the existing post hold a hand on the ear cup. Follow C from the first frame with neck rotation limited to the last 20 degrees. |
| rc56 | Camera | Tower and approach in reverse depth | A reverse tower composition requires a second pass from the other side. Preserve C on the existing approach vector. |
| rc59 | weapons 1 | Foreground red spotter | Stage a separate foreground silhouette outside the lane at X135 Z−34. Keep feet planted and pan the head with C. |
| rc60 | landing 1 + landing 2 | Coordinated head follow | Look toward C. Lead with the nearest observer at 15%, delay the second head by three frames. |
| rc62 | Cable FX | Free travelling cable ripple | Propagate a small transverse displacement away from the shoe during the first third. Dampen by 90%. Pin both deck fittings. |
| rc68 | landing 3 | Hand mic and spoken call | Lift the mic before first frame, depress switch at 25%, release at 80%. Delay the partner response until after the cut. |
| rc69 | landing 4 + landing 6 | Group dispersal walk | Walk parallel to the platform edge toward the bow, 0.8 m each. Offset starts by four frames. Stay on the platform. |
| rc72 | aircraft 12 + aircraft 13 | Two foreground walkers | Composite a foreground-only crossing on the starboard side. X22 to X23.2 at Z28 and X24 to X25 at Z26. Keep both outside the landing lane. |
| rc73 | aircraft 3 | Face shielding and steam | Lift forearm across the visor at 20%. Drift a low plume across the boots by 60%. Clear the face before cutting. |
| rc74 | tow 4 + tow 5 | Synchronized high five with palms meeting | Isolated insert at X86 and X87.1 on Z15. Face each other. Meet palms halfway at height 1.8 m on frame 8, separate by frame 14. |
| rc78 | launch chocks | Moving foreground wipe | Move from X234.8 to X233.5 on Z6.6 during the opening half. Keep clear of F and settle before release. |
| rc82 | weapons 0 | Foreground red walk-on | Foreground plate only near X327 Z13. Walk from X327 to X323.5, turn toward F at 60%. Keep the aircraft visible above the shoulder. |
| rc83 | Edit | Final fade is an editorial cue | Fade the graded image to black across the last 18 output frames for a linear master. Preserve the clean hold for live looping. |

## Validation scope

The original 83-shot camera edit was exercised with the existing I57 standalone scene in Chromium with software WebGL. All 2,691 frame times and 60 crew keys were sampled. Crew coordinates refer to the actor root and clips report the dominant pose, not the blended bones or screen visibility. Numbers reflect the default scene. Camera math is tested at each frame. Each shot midpoint was rendered with one sample. No complete video was rendered. Final occlusion checks, the full integrated rebuild and hardware playback remain for the project checkout.
