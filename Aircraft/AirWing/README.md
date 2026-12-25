# E-2D Hawkeye and MH-60 Seahawk

Three types of the air wing: **E-2D** of VAW-124, **MH-60R** of HSM-70 and **MH-60S** of HSC-9. Current round: **W05**, with the [shared tires](../Tires/README.md). Apart from the tires the parked models are those of W02, at sea since film round S46. W03 added a full rig for all three types and their exterior lights. W04 adds the tail hook, elevators and main struts of the E-2D and the turning tailplane of the MH-60. Take-offs and landings run in the [integrated viewer](../../apps/experience/README.md#e-2d-and-mh-60).

![Wing fold in four steps](Previews/E-2D-Wing-Fold.jpg)

## Files

| File | Content |
| --- | --- |
| [E2D-Wing-Fold.html](E2D-Wing-Fold.html) | **Start here.** Fold and spread the wings with a slider. Works offline, 4.7 MB |
| `Models/E2D-W02.blend`, `MH60R-W02.blend`, `MH60S-W02.blend` | Full detail |
| `Models/AirWing-W02.blend` | Near and light versions |
| `Web/AirWing-W02-web.glb` | The same for Three.js, 4.0 MB, needs the meshopt decoder |
| `Web/E2D-W02-web.glb`, `Web/E2D-rig.json` | E-2D with moving wings and its pose table. 96,426 triangles, 24 draw calls |
| `Web/E2D-W02-Geometry-web.glb` | The same E-2D without images, with all three numbers. The integrated viewer uses it with the textures of the parked models |
| `Models/E2D-W05.blend`, `MH60R-W05.blend`, `MH60S-W05.blend` | Rigged, with one property on the root empty for every movement |
| `Web/*-W05-Geometry-web.glb`, `Web/*-W05-rig.json` | The same for the integrated viewer: geometry without images, and pose tables with spin axes, blade discs and lamps. 118,406, 84,591 and 76,482 triangles |
| `Models/AirWing-W05.blend`, `Web/AirWing-W05-web.glb` | Near and light versions with the new tires |
| Files with W03 and W04 | Earlier rounds. W04 is the source of W05 |
| `Web/AirWing-Lamps.json` | Lamps for both parked poses of each type |
| `Source/build.sh` | Rebuilds everything from the source files |
| `Models/E2D.blend`, `MH60R.blend`, `MH60S.blend`, `AirWing-W01.blend` | Round W01. `E2D.blend` is also the source of W02, because the original download is not stored here |

| Triangles | Near | Light |
| --- | ---: | ---: |
| E-2D, wings folded | about 47,900 | about 10,600 |
| MH-60R and MH-60S | about 41,000 | about 6,300 |

Near and light share the origin, pose and textures. The sea viewer swaps them by size on screen: near above 32 pixels per metre, light below 27.

## Wing fold

Property `wing_fold` on the empty `E2D`: 0 is spread and locked, 1 is folded. The action `E2D_Fold_Demo` plays it in frames 1 to 370. `E2D-rig.json` has the same format as the [F/A-18F rig file](../F18F/Docs/Rig.md).

| Share of travel | What moves |
| --- | --- |
| 0 to 0.12 | Door at the wing root opens |
| 0.10 to 0.86 | The panel turns 125.7° about one fixed, skewed hinge at the rear spar. The cylinder extends from 0.85 to 1.46 m |
| 0.84 to 1 | A door opens in the lower skin near the tip, and the jury strut swings out onto the outer fin |

- **Why the wings looked detached:** W01 placed the folded panels by eye, 0.53 m away from any real hinge line. W02 unfolds them again exactly and turns them about one axis, so the root stays joined through the whole travel.
- **Hinge:** the flight manual, read through search excerpts, describes a skewed hinge on the rear spar and jury struts from the lower wing surface to the outer fins. The axis was then solved from three Navy photos. Points agree within 1.3 pixels, except one at the front of the root with 5.8.
- **Size:** 24.56 m spread. The folded panels are 9.20 m apart, against a published 8.94 m.
- **Clearance:** the panel touches the root door early in the travel, and a corner of about 5 cm between 0.425 and 0.475. The hinge, cylinder and strut fittings were left out of this test.
- **Estimates:** the root door, the shapes of ribs, cylinder and strut, and the timing of the steps.

## Rig, round W04

| Type | Properties | Turning parts |
| --- | --- | --- |
| E-2D | `wing_fold`, `gear`, `launch_bar`, `flaps` (take-off is 0.66), `roll`, `rudder`, `pitch` (elevators), `hook`, `strut` (main gear, 0 parked, 1 hanging, -1 pressed in) | Two 8-blade propellers at 1,106 rpm, radome at 5.5 rpm |
| MH-60R, MH-60S | `rotor_fold` moves the four blades and the tail, `cone` bends the blades up or down by 5°, `stabilator` lowers the trailing edge of the tailplane by 40° | Main rotor at 258 rpm, tail rotor at 1,190 rpm |

- **Gear of the E-2D:** the nose leg swings aft, the main legs swing forward and turn the wheel flat. The doors open first. Direction and timing are estimates.
- **Lights:** red and green at the wing tips or fuselage sides, white at the tail, green formation strips, red beacons and one landing light. Their places are measured on the model where it has a lens. The rest are estimates.
- **Tail hook of the E-2D:** the A-frame of the model, hinged at its two front ends. It swings 62°. Length 1.93 m, measured on the model. The end of the travel is an estimate.
- **Main struts of the E-2D:** 11 cm out and 12 cm in, with folding torque links. The travel is as far as the links of the model allow.
- **Not moving:** the nose strut of the E-2D and the struts of the MH-60. Narrow gaps remain around the closed aft main gear doors and the nose door.

## Colors

W02 adds color and wear in the style of the F/A-18F: navy and gold on the E-2D dome, fins and propeller hubs, red propeller tips, walkways, soot behind the exhausts, stains and panel lines. The MH-60R has a charcoal and red tail, the MH-60S navy and gold, both with yellow blade tips. **The scheme is invented.** It does not copy a real squadron.

## What changed from the downloaded models

- **E-2D:** scaled to the published length of 17.60 m. The propellers were 10% too small and the span 3% too short, both corrected. Landing gear settled on the deck. VAW-123 and USS Enterprise markings replaced by VAW-124, AJ and USS Gerald R. Ford.
- **MH-60R:** old markings replaced by HSM-70, AJ and NAVY. The folded version has all four blades aft on support poles and the tail turned to port.
- **MH-60S:** made from the Army UH-60A of the same author. Navy gray, red crosses and Army lettering removed, infrared turret added under the nose, HSC-9 markings.

## Checks

- [E-2D against photo 7694418, round W01](Previews/E-2D-Photo-Comparison.jpg): the points used to solve the position agree within 1.5 pixels, and the outline of the folded wings matches.
- [All positions against the overhead photo 7694421](Previews/Overhead-Photo-Comparison.jpg).
- [Clearance test](../../Checks/S46/aircraft-clearance.txt): no contact with the ship, the tractors or other aircraft in both layouts. Wheels stand within 6 cm of the deck.
- `python3 tests/airwing.py`: take-offs and landings from every catapult and deck spot, lights, and every control on deck.
- Moving parts in the web file keep their hinge positions: `pack.mjs` needs the word `rig` for models that move, otherwise compression shifts the pivots.
- The GLB passes the Khronos validator without errors. The meshopt extension itself is outside its scope.

## Estimates

- Aircraft numbers 601, 602, 610, 613, 701 and 704 are invented. Number 600 is in the photo.
- The overhead photo does not show which helicopters are MH-60R and which are MH-60S. The folded one is an MH-60S, because its tail wheel sits at the end of the boom. The other three are assumptions.
- One helicopter in the photo has a dark blue tail with yellow marks. The pattern here is simplified and the squadron is assumed.
- The fold angle of the tail and the shape of the blade poles are estimates.
- The MH-60S keeps the Army fuselage of its source. Smaller Navy differences, such as the rescue hoist, are missing.

Sources and terms: [LICENSE.md](LICENSE.md).
