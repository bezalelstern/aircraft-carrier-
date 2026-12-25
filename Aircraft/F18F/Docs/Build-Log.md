# F/A-18F build log

All rounds were made on 23 December 2026.

## G02: calibration

**Goal:** real size and a correct ground plane, so the aircraft sits on the ship without adjustment.

- **Scale:** set by the published length of 18.31 m.
- **Method:** the camera of each photo was solved from landmarks on the airframe. The wheels were then measured in the solved view.
- **Fit:** 1.34 pixels RMS over seven landmarks in the side photo, about 2 cm at the aircraft.
- **Result:** ground plane 1.985 m below the original datum, within about 4 cm. Parked wheelbase 5.80 m, wheel track 3.21 m, height 4.99 m. The published height is 4.88 m.

![Solved cameras: red is the model outline, green is the measured gear](../Previews/F18F-Calibration-Side-Front.jpg)

**Corrected on the way:** the first gear study used the wheel track of the older Hornet, 3.11 m. That led to the rules in [Variants.md](Variants.md).

## G03: landing gear, doors and wheel bays

The base model has fixed gear in the extended position. G03 replaces it with 28 moving gear parts and new wheel bays.

- **Main gear:** the leg turns about 81° on a skewed trunnion. A constant-length link twists the wheel by about 90°, so it lies flat in the bay. A folding side brace, a trailing arm and a shock absorber follow the motion.
- **Nose gear:** steering, launch bar, drag brace, torque links and sliding piston.
- **Doors:** cut from the original model and hinged where its open and closed poses meet.

![G03 parked](../Previews/F18F-G03-Parked.jpg) [Motion video](../Previews/F18F-G03-Motion.mp4)

| Check | Result |
| --- | --- |
| Joints stay connected, 150 random poses | Within 0.1 mm |
| Gear parts against each other, 10 retraction positions, plus steering, launch bar and full strut travel | No new contact |
| Gear against doors, bays and airframe | Small contact remains between the brace and its mount, the wheel and the airframe at one position, and neighboring doors |

**Estimates:** door timing, the extra door swing while the wheels pass, the small belly door beside each main leg, the position of the planing link and the bay interiors.

## G04: moving surfaces, wing fold, canopy and hook

The base model had no moving surfaces. G04 cuts and hinges them.

| Part | Travel | Notes |
| --- | --- | --- |
| Outer wings | 100° | Fold at 4.622 m from the centerline, with closed ribs and hinge parts |
| Trailing edge flaps | 40° | |
| Leading edge flaps | 34° | Inner and outer panels |
| Ailerons | 42° droop, ±25° roll | |
| Tailplanes | ±20° pitch, ±6° roll | |
| Rudders | ±30° | |
| Canopy | 48° and 0.07 m up | Moves with its frame, mirrors and actuator |
| Arresting hook | 68° | Meets the deck at about `hook` 0.82 when parked |

[Motion video](../Previews/F18F-G04-Motion.mp4)

**Known differences and issues**

- Hinge lines and travel limits are estimates.
- Folded width is 9.64 m. The published figure is 9.32 m.
- At full flaps the inner leading edge flap cuts slightly into the pylons.
- When folded, the outer wing skin overlaps the inner skin by up to 1.8 cm at the hinge.

**Repaired:** a black strip on the upper tailplanes came from one missing panel on each side of the original model.

## G05: VFA-213 markings

The aircraft is now **202 of VFA-213 "Blacklions"**, with tail code AJ of Carrier Air Wing 8. Only the color texture changed. Geometry and rig are the same as in G04.

![Two Navy photos beside the model seen from the same camera](../Previews/F18F-G05-Photo-Comparison.jpg)

Two U.S. Navy photos from CVN-78 in 2023 set the size and position of the markings: aircraft 202 from port and aircraft 212 from starboard. The camera of each photo was solved from landmarks on the airframe. The error is 4.4 pixels for port and 2.7 for starboard. Positions read from the two photos agree within about 0.2 m along the fuselage.

| Marking | Placement | Source |
| --- | --- | --- |
| Number, black | Nose, 0.27 m high. Fin tips, 0.21 m high | Both photos |
| VFA-213, gray | Upper fuselage behind the canopy | Both photos |
| AJ, gray | One letter above the other, ahead of the rudder | Both photos |
| Lion, gray | Lower front of the outer fin faces | Position and size from photos. **The drawing is original** |
| Number on the flaps | 0.40 m high | Kept from the base model, not confirmed by a photo |
| NAVY, gray | Rear fuselage | Kept from the base model, not confirmed by a photo |

**Removed:** the number 112 and the dark fin caps of the base model. The photos show neither.

**Known differences**

- The lion is a new silhouette, not a copy of the squadron emblem.
- The lettering is a new block alphabet that imitates the Navy style.
- The national insignia is about 0.95 m wide. The photos suggest about 0.79 m.
- Both photographed aircraft carry external fuel tanks. The model has none.

To paint another number, run `python markings/build.py OUT.blend 212`.

## G06: lights, nozzles and afterburner

38 lens patches for 22 lights, two nozzles that open and close, the inside of the exhaust, and a jet for Blender and Three.js. Details, estimates and sources are in [Lights-and-Afterburner.md](Lights-and-Afterburner.md).

- The nozzle flaps moved from `F18F_Airframe` to the new object `F18F_Nozzle`. Every other existing object keeps its name, shape and origin.
- The pose tables of all older controls are unchanged. The rig file only gained two sections.
- The viewer was tested in headless Chromium at phone and desktop sizes. It was not tested on a real phone. It lowers its resolution when frames are slow.

## G07: heavier landing gear, engine interior and calmer lights

![Gear, intake and nozzles](../Previews/F18F-G07-Gear-Engine.jpg)

**Landing gear.** The gear looked thin and white on deck for two reasons. The medium and light versions had been reduced automatically, which tore the thin parts, and the paint was one plain white.

- Legs and braces are thicker and the tires wider: 0.30 m for the main wheels and 0.17 m for the nose wheels
- Added tie-down rings, brake discs, hub caps, red slip marks between tire and rim, and junction boxes
- Paint is a warm gray-white that gets darker in recesses, computed from how much sky each point sees
- Medium and light gear are now drawn with fewer sides instead of being reduced
- Joints agree with G06 within 0.1 mm in all poses. Small contacts remain: a strut barrel against the edge of the belly (about 3 cm), nose wheels against the doors when stowed, and a main wheel against the airframe near `gear` 0.6

**Engine.** The intake used to end in a dark wall, and the versions on deck had nothing behind the nozzle. Now the duct bends in to guide vanes, a spinner and the first fan stage. Medium and light have the same parts with fewer sides, and the flame holder and turbine at the back. Duct shape behind the visible part and blade shapes are estimates.

**Lights.** Every lamp has a strength `k`. The red and green wing tip lights keep 1.0. The others are 0.22 to 0.45: see [Lights-and-Afterburner.md](Lights-and-Afterburner.md).

## G08: new tires

The tires were plain black, the parked ones had straight edges, and all stood about 5 cm deep in the deck. They are now the shared tire of [Aircraft/Tires](../../Tires/README.md): grooves, worn ribs, letters on the side wall, and a flat footprint with bulged sides. Everything else is G07. The main tire is 1 cm larger in radius (32 x 11.5-15), so the stowed main wheel is a little closer to the airframe. That was not checked again for contact.

## Web export


- Textures are 2048 pixels for color and normals and 1024 for roughness and metalness, in WebP.
- Since G07 the gear is drawn with fewer sides for the web, not reduced afterwards.
- Plain materials share one small palette texture, so the model needs 101 draw calls. Every moving part is still a separate node.
