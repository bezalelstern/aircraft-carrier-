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

## Web export

- Textures are 2048 pixels for color and normals and 1024 for roughness and metalness, in WebP.
- Gear parts are reduced to 55% of their triangles and wheels to 33%.
- Every moving part stays a separate node, so the model needs 173 draw calls. [Versions.md](Versions.md) plans the reduction.
