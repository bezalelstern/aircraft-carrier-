# Dimensions

Measured in the built viewer on 24 December 2026, against published sizes. `python3 tests/dimensions.py` repeats it, and fails when a size leaves its tolerance. The published values and their sources are in [Published.json](../Ford/Data/Published.json).

## Agree with the published size

| Size | Published | Model |
| --- | --- | --- |
| Ship, length overall | 337.11 m | 337.11 m |
| Flight deck, greatest width | 78.03 m | 78.09 m |
| Hull, width at the waterline | 40.84 m | 40.85 m |
| Hull, draft | 11.89 m | 11.89 m |
| F/A-18F, length | 18.31 m | 18.31 m |
| F/A-18F, span without missiles | 13.05 m | 13.05 m |
| F/A-18F, height parked | 4.88 m | 5.04 m |
| E-2D, length | 17.60 m | 17.65 m |
| E-2D, span | 24.56 m | 24.56 m |
| E-2D, height | 5.58 m | 5.59 m |
| E-2D, radar dome | 7.32 m | 7.31 m |
| MH-60R and S, main rotor | 16.36 m | 16.40 m |
| MH-60R, length with turning rotors | 19.76 m | 19.79 m |
| MH-60R, height over the tail rotor | 5.18 m | 5.12 m |
| Tow tractor, width | 1.86 m | 1.87 m |
| Catapult, powered stroke | 91 m | 91.4 m |

The 16 cm in the height of the F/A-18F depend on how far the struts are pressed in.

## Known differences

| Size | Published | Model | Cause |
| --- | --- | --- | --- |
| MH-60S, height | 5.18 m | 4.79 m | The tail rotor is 2.65 m across. The one of the MH-60R is 3.35 m |
| MH-60S, length with turning rotors | 19.76 m | 19.43 m | The same tail rotor |
| MH-60R, length folded | 12.47 m | 13.04 m | The fold angle of the tail is an estimate |
| F/A-18F, width folded | 9.32 m | 9.64 m | The hinge is about 16 cm too far out on each side |
| E-2D, width over the folded wings | 8.94 m | 9.20 m | 13 cm on each side |

The folded models are larger than the real aircraft. Traffic on the deck keeps clear of the drawn shape, so nothing passes through anything, but a gap can look up to 16 cm tighter on each side.

## Measured in photos, no published value found

The landing angle (9.1°), the places of catapults, wires, lifts and deflectors, and the island are fitted to overhead photo DVIDS 7694421. They are within 1 m of it, most within 0.7 m. See [Audit-C08.md](Audit-C08.md).

## Estimates

- Height of the flight deck above the sea, 20 m.
- Lift travel, 10.52 m in 15 s.
- Tow bar, 6 m.
- Pull-out of the wires, 105 m.
- Width of the folded MH-60.
- The Navy gives the ship two lengths, 1,092 and 1,106 ft. The model uses 1,106.

## Outlines for collisions

Traffic is checked with rectangles, not with the drawn shape. The test compares both, one metre at a time: nothing may stick out by more than 2 cm. On 24 December these were too small and are corrected in [shapes.js](../apps/experience/shapes.js):

| Outline | Stuck out |
| --- | --- |
| Tractor, front | 7.5 cm |
| F/A-18F, nose between 6 and 7 m | 10 cm |
| E-2D, folded wings and propellers | up to 3 cm |
| MH-60R, folded tail | 3 cm |
| F/A-18F, folded wing tips | 2 cm |

The rectangles of parked aircraft 207 and 214, and 210 and 215, overlap. The aircraft do not: the smallest distance between any two parked F/A-18F is 0.80 m.
