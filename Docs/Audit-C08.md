# CVN-78 model audit, revision C08

2026-12-23

## Summary

C08 has the right main dimensions, deck outline and overall layout, but it is not yet a close likeness of CVN-78. The island is 8–9% too short and its bridge 5 m too narrow. Three large features on the stern and starboard edge are missing, short or misplaced.

The audit found 47 geometry and finish corrections (5 P0, 22 P1, 20 P2) and 4 export or file issues.

**Fix these five first (P0, visible in ordinary views):**

| ID | Problem | Reference | Model C08 |
| --- | --- | --- | --- |
| T-01 | Whole island too short | Crown roof 21.9 m, top disc 44.45 m above deck | 20.2 m, 40.9 m |
| T-03 | Navigation bridge too narrow | Balcony 19.7 m wide | 14.7 m |
| H-01 | Starboard stern CIWS sponson missing | Gun at Y -17.7 on its own platform | Gun at Y -10.2 on a ledge |
| H-02 | Port-aft sponson too short | Side panel 37 ± 2 m | 23.7 m |
| H-03 | Auxiliary tower misplaced and built twice | At the deck edge, dome near X 56–58 | Box inboard, dome at X 42.6 |

**The earlier QA report should not be used as a work list.** Of its 63 checkable claims, 23 are confirmed, 16 are partly right, 19 are wrong and 5 cannot be verified. Several of its fixes would make the model worse: narrowing the bridge, shortening the catapults and lengthening only the mast.

**Target state:** match the ship as photographed in March 2023. The current model mixes features from 2013, 2016, 2017 and 2023.

Severity: **P0** is wrong at first glance, **P1** is a clear error in a matched view, **P2** is detail or finish. Ship coordinates are in metres: +X forward from the stern, +Y port, Z 0 at the waterline, flight deck at Z 20.

## Hull, stern, sponsons and flight deck

The deck plan is close, but the stern and hull sides need the most new modelling. Deck positions are accurate to about ±0.7 m in X and ±0.8 m in Y. Side positions are accurate to ±2 m, or ±4 m where marked.

### P0

| ID | Photo shows | Model has | Correction |
| --- | --- | --- | --- |
| H-01 Stern CIWS sponson | Cantilever platform at X -0.8 to 5.5, Y -14.7 to -22.7. Gun near (1.5, -17.7), floor at Z 7–8, sloped shield plates and a lower railed walkway | No platform. `Transom • dome mount` at (2.9, -10.2) on a ledge mirrored from port | In `Ford-B02-B04/Source/gallery.py` line 240, move the unit to x 1.5, y 17.7. Build a platform of about 6 × 8 m with a sloped underside, 2 m shields and rails. Cut back the starboard `Wing balcony` |
| H-02 Port-aft sponson | One flat side panel, 37 ± 2 m long, running under the deck overhang to X ≈ 44. Nine windows of varying width at X 21–40 | 23.7 m long, X 5.3–29.0. Nine nearly regular windows at X 9.4–25.8 | Extend the outer face, bed and underside to X ≈ 44. Keep the open working deck ending near X 30. Re-space windows over X 21–40, sill Z 12.3, head Z 13.6 |
| H-03 Auxiliary tower (also T-02) | Tower hung on the starboard deck edge: windowed station below deck level, open V-braces, railed top at Z ≈ 24–24.5, one dome, one cylinder and a whip. Dome near X 56–58, Y -37.5 to -38.6, top Z 27.9 | Plain box at X 44.1–48.9, Y -31.2 to -36.1, with its dome at X 42.6. A second small dome sits at the correct station, (56.6, -40.5), but only at Z 18.5–20.6 | Delete the four objects in collection 09 and the `Island • aft blister` dome. Build one tower up from `Balcony 06`. Sources: `ship.py` lines 220–222, `gallery.py` line 278. Free the reserved deck area in `bplan.py` |

Stern: the CIWS platform is missing, and the port sponson and fenders are incomplete (H-01, H-02, H-19).

![Stern photo from 2023 above the model from the same camera](Audit-C08/hull-03_stern_quarter.jpg)

Starboard quarter: the real auxiliary tower hangs on the deck edge, and the aft sponson has no windows (H-03, H-08, H-12).

![Starboard quarter photo from 2017 above the model](Audit-C08/hull-04_starboard_quarter.jpg)

### P1

| ID | Photo shows | Model has | Correction |
| --- | --- | --- | --- |
| H-04 Landing angle | 9.1 ± 0.2° | 8.33°, up to 3 m off sideways at the forward end | In `bplan.py` and `bmain.py`, change the frame `(0,-7.63),(240,27.5)` to `(0,-7.9),(240,30.5)`. Regenerate `layout5.json`. Shift the blocks from `5.2+22.75*j` to `0.3+23.0*j` |
| H-05 Arresting wires | Cross the centreline at X 60.8, 73.0 and 85.7 | X 50.9, 62.9 and 75.0 | Change `[51.4,63.6,75.8]` to `[61.6,74.0,86.9]` in `bmain.py` and `bplan.py` |
| H-06 Arresting-gear tracks | Three diagonal strips per side, running forward as they go inboard, with white domes outboard | One pair (`Angle cue`) with the slope reversed, no domes | Model six strips. Add domes at (58, 18), (70, 20), (84, 21), (86, 21), (65, -15), (90, -10) and (92, -10) |
| H-07 Aircraft lifts | Centres at X 104.0, 179.7 (starboard) and 61.0 (port) | 106.8, 183.9 and 62.7 | Move aft 2.8, 4.2 and 1.7 m in `ship.py` line 111, together with openings, guides, sills and markings. Move weapons elevators to X 125.3, 156.5 and 198.0 |
| H-08 Launcher types | RAM Mk 49 at starboard aft (10.2, -35.3) and port bow | Box-cell launchers at both | Replace the two `rackhead(...)` calls with a RAM launcher. ESSM stays at port aft and starboard bow |
| H-09 Port CIWS | X 169, Y ≈ 40, floor Z ≈ 14 | X 135.8 | `gallery.py` line 267: x 169, with `Raised plinth` and the half landing |
| H-10 Port openings (±3 m) | Small opening X 205–210, large bay 172–184, aft bay 96–102, all near Z 9–13 | Large bay 163–175, aft bay 90–96, an extra bay at 136–142, all near Z 11–14 | Move the `Recess •` groups, delete the extra bay, add the forward opening and lower all by about 2 m |
| H-11 Starboard side (±4 m) | Windowed box X 147–159 with three small windows beside it, open bay 204–223, deep box 219–226, radome at (122.4, -42) | Small recesses at 63–69, 127–135 and 156–162, plain side ahead of the forward lift | Add the missing features. Replace the 156–162 recess with the windowed box. Move the aft recess to X 72–81 |
| H-12 Starboard-aft sponson | Plain side with a ladder and a small gallery | Eight windows mirrored from port | Rebuild the face without openings. Cause: `gallery.py` lines 55–60 |
| H-13 Running gear | Four shafts, 21 ft (6.4 m) propellers, bilge keels | None | Add four shafts with five-blade propellers, two rudders and bilge keels. Shaft and rudder positions still need a stern dry-dock photo. Optional if the ship is only shown afloat |
| H-14 Anchors | Anchor on a projecting bolster at each bow, X ≈ 322, Z 12 | Flush rings at (320.2, ±7.9) | Add bolsters about 3 m across and an anchor on each side |
| H-15 Bulb | 4.9 ± 0.4 m wide, tall teardrop faired into the stem | 5.8 m at X 333, 8.2 m at X 325, with a crease at Z 0 | Cut half-breadths ahead of X 320 by about 35% and blend the sections across Z 0 |

Deck plan: cyan is measured in the photo, orange is the model (H-04, H-07, H-16).

![Rectified overhead photo above the model at the same scale](Audit-C08/hull-01_deck_plan.jpg)

Arresting gear: the wires sit 10–11 m too far aft (H-05, H-06).

![Arresting wires in the photo and in the model](Audit-C08/hull-02_arresting_gear.jpg)

Port side: CIWS, openings and aft sponson (H-02, H-09, H-10).

![Port side photo above the model](Audit-C08/hull-05_port_side.jpg)

Starboard side: missing bays, boxes and radome (H-11).

![Starboard side photo above the model](Audit-C08/hull-08_starboard_mid.jpg)

Bow: anchors, bulb and waterline paint (H-14, H-15, H-22).

![Dry-dock bow photo beside the model](Audit-C08/hull-06_bow_bulb.jpg)

### P2

| ID | Correction |
| --- | --- |
| H-16 Jet blast deflectors | Set all four square to the ship. JBD 1 and 3 are rotated 4.6° and 5.0°. Photo centres: (203.5, -19.4), (203.4, 3.3), (111.7, 18.9), (93.3, 32.4) |
| H-17 Catapults | Lengthen from 103.7–105.8 m to about 106.8 m. End points: (226.9, -17.7)–(333.0, -7.9); (225.8, 4.4)–(332.8, 7.2); (131.8, 20.5)–(238.4, 28.8); (113.5, 32.5)–(220.3, 32.4) |
| H-18 Transom details | Reverse the order of the six windows so the narrow one is to starboard. Remove the port copy of `Upper service deck` |
| H-19 Stern fenders | Add two large horizontal cylinders. Use eight vertical guards in two groups of four instead of six |
| H-20 Round-down | Slope the aft deck edge. The angle was not measured |
| H-21 Edge masts | Add a lattice mast near X 245 to starboard, about 13 m high, and two 10 m whips to port near X 78 and 124 |
| H-22 Waterline paint | Add a black boot-top up to Z 2.0–2.6 and a red bottom |
| H-23 Bow number 78 | Move 0.8 m to port and widen by about 10% |
| H-24 Bow deck | Widen from ±12.05 to ±12.8 m at X 335 |
| H-25 Floating parts | Attach five life-raft racks: P 81, S 199, P 178, P 104 and S 220. Gaps are 0.13–0.88 m. Six `Toe •` pairs near X 259–264 are also detached |
| H-26 Deck markings | Markings are stacked in 1–2 mm steps, which may shimmer in real time. Merge them into one layer or use decals for the web export |

## Island and mast

The island has the right parts in the wrong proportions. Correct height and width first, because every later detail depends on them. Coordinates in this section are local to the island: x forward, y port, z above the flight deck. The origin is ship position (77.2, -26.25, 20). Point accuracy is about 0.1–0.3 m, and ±0.5 m at the masthead.

### T-01 (P0): island height

Remap heights piecewise with these values. A single factor of 1.085 works as a first pass.

| Level | Model z (m) | Target z (m) |
| --- | ---: | ---: |
| Deck | 0 | 0 |
| Underside of forward radar face | 6.8 | 7.65 |
| Level 2 underside | 9.7 | 10.3 |
| Navigation level underside | 11.8 | 12.8 |
| Flight control underside | 14.1 | 15.4 |
| Crown roof | 20.2 | 21.9 |
| Lower yard | 24.8 | 27.35 |
| Upper yard | 32.4 | 35.9 |
| Main radome top | 38.65 | 41.65 |
| Truck crossbar | 39.0 | 42.8 |
| Truck top disc | 40.9 | 44.45 |

Move doors, rails, ladders, windows, domes and arrays without stretching them. Apply the change in a new C09 script after `islandD.py save()`, which already contains an earlier remap. Do not lengthen the mast alone.

Port view at the same scale and camera: every level sits too low in the model, not only the mast.

![Island height in the port photo and in the model](Audit-C08/island-01_port_heights.jpg)

### Other structure

| ID | Photo shows | Model has | Correction |
| --- | --- | --- | --- |
| T-03 Navigation bridge (P0) | Balcony y -10.55 to +9.15, 19.7 ± 0.4 m | y -7.28 to +7.41, 14.7 m | In `islandD.py`, move the `p1` edges to about +9.1 and -10.5. Widen `p0` and `p2` to port by about 2 m. Remove the 0.889 width factor added in C04 |
| T-04 Aft lower arrays (P1) | Port-aft array at z 11.1–15.0, 2.7 m above the forward one | All three at z 7.5–11.5 | Aft faces from z 10.35 to 16.6, array centres at z 13.1 |
| T-05 Crown front (P1) | x 10.65 at z 15.5, x 9.3 at z 21.9 | x 5.90 to 4.99 | Extend the starboard two thirds of the crown forward by 4.3–4.8 m. Keep the port part behind flight control |
| T-06 Forward radar face (P1) | Flush with the base sides, array centre y 0, lower edge x 12.7 | Shifted 1.5 m to starboard, array centre y -1.9, lower edge x 11.4 | `forward` polygon y -4.6 to +4.6, x 12.7 at the bottom and 11.4 at z 12.9 |
| T-07 Starboard galleries (P1) | One recess and one lower shield at z 10.2–11.9 | Two recesses and two shields | Delete the lower gallery and move the upper one to z 10.2–11.9. Keep the present depth, y -7.3. Use a plain back wall |
| T-08 Starboard 78 (P1) | z 5.2–9.8, x 2–7, 5.2 × 4.6 m | z 2.9–6.8, x -1.1 to 2.9, 4.0 × 4.0 m | Move about 4 m forward and 2.4–3 m up, and enlarge. Move the ladder about 2.9 m forward |
| T-09 Port 78 (P1) | 5.3 × 4.85 m, z 2.6–7.45 | 4.2 × 4.2 m, z 1.7–5.95 | Enlarge and raise. Its x position is right |
| T-10 Service shelter (P1) | Present in the August 2016 construction photo only. Absent in 2017, 2020, 2022 and 2023 | Visible in collection 32 | Hide by default in a “2016 yard state” collection |
| T-11 Aft platforms (P1) | Two domes. Separate port and starboard platforms about 1.3 m apart in height, the starboard one with a solid fascia | Three domes. One thin deck wraps the corner | Delete `Return • curved cover.001`, split the deck and rebuild the starboard platform as a chamfered box. Dome tops: (-11.55, -0.1, 14.7) and about (-11.7, -4.0, 11.05) |
| T-12 Front windows (P1) | Navigation bridge: 8 panes, main pitch about 2.1 m, glass about 0.7 m high. Flight control: 3 panes, glass about 1.0 m | 11 panes at 1.04 m, glass 1.04 m. Flight control: 4 panes, glass 1.33 m | Replace the `1.19` pitch rule with explicit pane lists. Use frames about 0.35 m wide |
| T-13 Mast and yards (P1) | Faceted column at y ≈ -1.5. Lower yard 22.8 m and longer to port. Upper yard 19.65 m. Tapered box girders | Round column at y -0.13. Lower yard 20.5 m and symmetric. Upper yard 17.8 m. Constant-width walkways | Move the axis about 1.4 m to starboard. Extend the yards to 12.3 m port and 10.5 m starboard (lower) and 19.65 m (upper). Taper them and remove the inspection deck at z 23 |

From ahead: bridge, yard and radar face (T-03, T-06, T-13).

![Bridge width from ahead in the photo and in the model](Audit-C08/island-02_bow_widths.jpg)

Starboard bow: crown, aft array level and number 78 (T-04, T-05, T-08).

![Island from the starboard bow in the photo and in the model](Audit-C08/island-03_starboard.jpg)

Starboard galleries in 2013, in 2017 and in the model (T-07).

![Starboard galleries in two photos and in the model](Audit-C08/island-08_starboard_galleries.jpg)

Port quarter, March 2023: aft domes, auxiliary tower and shelter (H-03, T-10, T-11).

![Island from the port quarter in the photo and in the model](Audit-C08/island-04_port_quarter.jpg)

### P2 details

| ID | Correction |
| --- | --- |
| T-14 Aft masthead arm | The arm is real. Extend it 0.8 m and replace the 1.5 m railed walkway with a thin tapered gaff |
| T-15 Domes | Main radome 4.2 m wide with a straight lower skirt (now 3.8 m). Crown domes 3.75 and 3.45 m (now 3.5 and 3.2 m). Upper-yard domes 1.6 m on conical feet |
| T-16 Upper arrays | Reduce frames by about 20% to 1.95 × 2.6 m. Tilt the upper aft arrays about 9°. Raise centres from z 17.05 to 19.9 |
| T-17 Roof lights | Add the raised lamp housing aft and floodlight rows along the forward edge |
| T-18 Deck control booth | Add the booth with sloped windows at x 6.4–9.2, 2.2 m high, forward port corner |
| T-19 Warning text | Use a block stencil, lines 6.3 and 7.1 m long at z 5.9–7.1. The model’s lines are 4.5 and 4.7 m |
| T-20 Wings insignia | Leave out for 2023. It appears in the 2017 photos only |
| T-21 Flags | Optional. Halyards exist, flags do not |
| T-22 Coplanar faces | 61 overlaps, mostly hidden. Offset the exposed ones by 5–10 mm, starting with the aft ledges (16.5 m²) and `Wing • intermediate` with `Wing • shield` (13.3 m²) |

Two clearances need checking when these fixes meet the deck fixes. The corrected forward radar face overhangs to ship X 89.9, and the aft starboard lift moves to start at X 91.0. The widened bridge reaches Y -36.8, just past the deck edge at Y -36.4.

## Verification of the earlier QA report

The earlier report is reliable on file statistics and unreliable on proportions. It took several dimensions from old `ship.py` geometry that is hidden in C08, and it judged weapons and fenders without finding the objects in the file.

### Recommendations not to follow

| Earlier recommendation | Why not | Do instead |
| --- | --- | --- |
| Narrow the bridge by 12–15% | The 16.4 m it cites is a hidden object. C08 measures 14.7 m and the real bridge 19.7 m | Widen by 5 m (T-03) |
| Shorten catapults to 92–95 m and move the deflectors 8–10 m forward | 300 ft is the EMALS motor length, not the visible track. The photo tracks are about 105–107 m | Keep, with small corrections (H-16, H-17) |
| Add 3 m to the upper mast | The total shortfall is real, but the whole island is short | Remap the island (T-01) |
| Narrow the lower yard by 15–20% | C08 has 20.5 m, not 17.5 m. The real span is 22.8 m | Lengthen and slim the section (T-13) |
| Start the landing centreline at y -9.2 | The photo gives about -7.9 | Rotate to 9.1° (H-04) |
| Raise dome height-to-width ratio by 18–25% | Proportions already match within about 5% | Enlarge slightly (T-15) |
| Narrow the starboard 78 | The real number is larger | Enlarge and move (T-08) |
| Reduce gallery depth to 5.5–5.8 m | The present depth matches the photos | Remove one level (T-07) |
| Reconnect `Stem gallery` through `Prow bracket` | Nothing is detached. The contact test skipped that collection | No action |
| Build all weapons from scratch as P0 | Four launchers, three CIWS and five small mounts already exist | Correct types and positions (H-01, H-08, H-09) |

### Wrong claims

| Claim | Evidence |
| --- | --- |
| `Stem gallery` is disconnected | It touches 36 stem parts within 2 mm |
| Radar panels lack frames | Each has four nested border layers |
| Weapons are cubes and cylinders only | Simplified but recognisable mounts are visible in collection 20 |
| Phalanx positions as listed | Four positions are given for three mounts. Photos show starboard bow, port midships and starboard stern |
| Weapon source is `ship.py` | Visible mounts come from `gallery.py` |
| Bridge wings are 16.4 m, and the real ones are 13.8–14.5 m | 14.7 m in the model, 19.7 m on the ship |
| Flight control is also 16.4 m wide | 5.9 m, offset to port |
| Galleries have six louver bars | Two solid shields and four thin guard rails |
| Real tracks are 91–94.5 m, and Cats 1 and 2 run too far aft | About 105–107 m. The real aft ends lie slightly further aft than the model’s |
| Lower yard is 17.5 m and too wide | 20.5 m and too short |
| Roof domes are too squat and identical | Height-to-width ratio is 1.25 in the photo and 1.30 in the model, and the two sizes differ |
| Service shelter never existed | It is clear in reference 332, August 2016 |
| Naval Technology supports 337.1 m | It lists 333 m |

These rows cover 15 of the 19 wrong claims. The other four are recommendations in the first table: the centreline start, the mast-only extension, the narrower 78 and the Stem gallery repair.

### Partly right

| Claim | Correct part | Correction |
| --- | --- | --- |
| Real landing angle is 9.1–9.5° | The model is about 0.8° shallow | The photo supports 9.1 ± 0.2°. No published CVN-78 figure was found, and 9.5° is unsupported |
| Missing materials are P0 | There are no materials | The project README declares this out of scope. The real defect is X-02 |
| Deck height of 20 m is exact | A solved port photo supports it | The project calls it a working assumption |
| Three glazing tiers are too tall | The glass is too tall | There are four tiers |
| Aft masthead arm is heavy and too long | It is too heavy | It is 0.8 m too short |
| Stern fenders are missing | The two large cylinders are missing | Six guards and small rollers exist |
| Winged emblem is missing | It was there in 2017 | It is absent in 2023 |
| Add whips, life rafts and nets | Whips are missing | Rafts and nets exist |
| Elevators are exact | Count and size are right | All three sit 1.7–4.2 m too far forward |
| Overall length split | The 337.11 m total is right | The deck slab is 333.45 m, not 335.45 m |
| Waterline length is 317.0 m | The model measures 316.99 m | No CVN-78 source was found. 1,040 ft is published for the Nimitz class |
| Weighted mean is 7.4 | The plain mean is 7.42 | No weights are given |
| Shelter code quote | The quote is exact | It points to a hidden object. The visible shelter is in collection 32 |
| Cited files and code | The files exist | Several describe superseded geometry |
| Listed URLs support the claims | Most do | The cited Seaforces ship page has no dimensions |
| NAVSEA 2022 PDF is unavailable | It was refused for that audit | It could be read this time |

### Confirmed and unverifiable

**Confirmed (23):** mesh, triangle and file-size counts; regression and visibility figures; gallery offsets; model catapult lengths; model landing angle of 8.33°; the 3.06 m total height shortfall; 78.03 m deck width, 40.84 m waterline beam and 11.89 m draft; island base; published armament counts; three wires; missing anchors, running gear, yellow stern ladder and crash crane; commissioning date.

**Unverifiable (5):** the individual view scores; “upper tower too wide”; the 5.5–5.8 m gallery target as a real dimension; the internal boat crane; the claimed starboard offset at the aft end of the centreline, which is smaller than the measurement error.

## Export and file issues

The GLB is valid, but over half of its triangles are barely visible deck fittings.

| ID | Severity | Finding | Correction |
| --- | --- | --- | --- |
| X-01 Tie-downs | P1 | Collection 17 uses 578,820 of 1,070,254 triangles (54%) for fittings about 3 cm high | Instance them, add a level of detail, or bake them into a normal map |
| X-02 No export material | P1 | No primitive names a material, so Three.js applies metalness 1. A test render came out darker than with metalness 0 | Write one shared material with `metallicFactor` 0 in `export.py` |
| X-03 File size | P2 | 62.6 MB uncompressed | Meshopt compression gave 7.8 MB in a test. Compare visual quality before adopting it |
| X-04 Hidden archives | P2 | 2,666 of 8,617 scene objects are hidden superseded parts. They misled the earlier QA report | Keep them out of the release file |

glTF Validator reported no errors or warnings, and no visible mesh tested in either audit had open edges.

## Confirmed correct: leave unchanged

- **Main dimensions:** 337.11 m overall, 78.03 m deck width, 40.84 m waterline beam, 11.89 m draft.
- **Deck outline:** starboard edge, angled-deck tip and knuckles agree with the photo within about 1 m.
- **Counts:** four catapults, four deflectors, three wires, three aircraft lifts and three weapons elevators.
- **Lift shape and size:** 25.9 m wide outboard, 15.85 m deep, tapering inboard.
- **Marking scheme:** double borders, solid blocks and an alternating white and yellow centreline.
- **Starboard bow sponson:** ESSM, CIWS and twin round ports are in the right place.
- **Stern opening:** the stepped outline is right.
- **Island base:** 18.29 × 9.14 m, in the right position within ±3 m.
- **Radar layout:** six arrays facing three directions about 120° apart, with the right lower-array size.
- **Port side of the bridge:** four levels with four window bays each.
- **Starboard gallery:** the feature is real and its depth is right.

## Work order

The full plan, with targets and tests for each round, is in Correction rounds. The order is baseline, island envelope, stern, deck plan, lifts and hull sides, bow, island faces, mast, then web export.

File and line references in this report show where each value came from. Apply the new values in a script on top of C08, because edits to the old scripts do not reach the current model.

## Method and limits

- **Three separate reviews** covered the hull and deck, the island, and the earlier report. Key results were then checked again.
- **Overhead photo:** rectified from 1,449 tie-down fittings, with a residual of about 0.08 m. The landing angle was tested two more ways. Wires square to the centreline gave 8.8–9.2°, and round E-2 radar domes gave 9.0–9.8°.
- **Earlier estimates of 8.7–8.9° were rejected.** They were scaled from the model’s own deck outline. If the published 256 ft width includes the nets, the angle would be 8.7°.
- **Island:** ten photos solved together from 41 points, scaled only by the published 60 ft base. A photo left out of the solution gave a bridge width of 19.9 m, against 19.7 m.
- **Overall height:** the photos give 76.3 m from keel to top disc, using the project’s assumed 20 m deck height. Wikipedia lists 250 ft (76.2 m) without defining the end points.
- **Rendering:** C08 was opened in Blender 5.1.2, not the project’s 4.3.2. No model file was changed, and no fix was test-built.

**Still open:** round-down slope, bulb length, underwater sections, rudder and shaft positions, starboard-aft array height, and identity of small antennas. No CVN-78 deck plan or official landing angle was found. Dates of two reference photos (`z37.jpg`, `dry8.jpg`) are inferred.

## Sources

- [HII, island lift](https://hii.com/news/aircraft-carrier-gerald-r-ford-cvn-78-topped-off-with-555-metric-ton-island): 60 × 30 ft base, position further aft
- [HII, propellers](https://hii.com/news/photo-release-newport-news-shipbuilding-installs-30-ton-propellers-on-aircraft-carrier-gerald-r-ford-cvn): four, 21 ft diameter
- [U.S. Navy fact file](https://www.navy.mil/Resources/Fact-Files/Display-FactFiles/Article/2169795/aircraft-carriers-cvn/): length, deck width, beam, shafts
- [DVIDS, dual band radar](https://dvidshub.net/news/194234/dual-band-radar-look-into-navys-newest-technology): three arrays, 120° each
- [DVIDS 7694421](https://www.dvidshub.net/image/7694421): overhead photo, March 2023
- [DVIDS 7694418](https://www.dvidshub.net/image/7694418/transit): port quarter, March 2023
- [Seaforces, Ford class](https://www.seaforces.org/usnships/cvn/Gerald-R-Ford-class.htm): length, armament, lifts
- [Naval Technology](https://www.naval-technology.com/projects/gerald-r-ford-class/): 333 m, three elevators
- [NAVSEA 2022 brief](https://www.navsea.navy.mil/Portals/103/Documents/Exhibits/SAS2022/1400_PMS%20378%20Sea%20Air%20Space%20Brief%20April%202022_PEOApproved.pdf): three elevators
- [Wikipedia, Ford class](https://en.wikipedia.org/wiki/Gerald_R._Ford-class_aircraft_carrier), [EMALS](https://en.wikipedia.org/wiki/Electromagnetic_Aircraft_Launch_System) and [Nimitz class](https://en.wikipedia.org/wiki/Nimitz_Class): armament, 300 ft motor, comparison figures

Photographs are U.S. Navy images held in the project. Their origins are listed in `Ford/Data/Photos.csv` and `C08/References/Sources.txt`. Their use does not imply endorsement.
