# Flight model

[sim.js](../Web/sim.js) calculates each run in steps of 1 ms and stores 60 samples per second. The page and the Blender file read the same result.

**Scope:** three degrees of freedom: distance along the track, height and pitch. There is no roll, yaw, crosswind or ship motion. It is made for believable motion, not for training or engineering.

## Forces

| Force | Model |
| --- | --- |
| Lift | CL = CL0 + 4.2 × angle of attack. CL0 is 0.62 for launch and 0.77 for landing flaps. Limited to 1.9 |
| Drag | CD = CD0 + 0.12 × CL². CD0 is 0.085 for launch and 0.09 for landing |
| Thrust | Two engines together: 196 kN with afterburner, 125 kN without, 12 kN idle |
| Struts | Gas spring that stiffens with travel, plus damping that grows with speed squared. Hard stop at full travel |
| Flight controls | Pitch command with limited authority that grows with airspeed |
| Catapult | Constant acceleration. The shuttle supplies what thrust does not |
| Arresting wire | Two cable halves pull from the deck edge sheaves. Force = 2 × tension × run / √(run² + 16.67²) |

Strut travel against wheel height was measured on the rigged aircraft, so the drawn wheels meet the deck.

## Launch

1. The blast deflector rises to 56°, the launch bar drops and the nose squats under tension.
2. Afterburner lights and the pilot checks the controls. The stroke starts at 9.5 s.
3. The end speed is chosen so that the wing carries the weight at a lift coefficient of 1.4. Heavier aircraft therefore leave faster. Wind over the deck lowers the speed the catapult must give.
4. The shuttle releases after 91 m. The nose strut springs back and raises the nose.
5. The aircraft sinks up to 1.4 m below its deck height, then climbs. The gear retracts from 1.6 s after the bow.

## Landing

1. Approach on a 3.5° slope relative to the ship, at an angle of attack of 8.1°. Airspeed follows from weight.
2. No flare. The hook touches between wires 1 and 2, then the main wheels take the load.
3. The first wire ahead of the hook is caught. The pilot adds full power until the aircraft has clearly slowed.
4. Cable tension is solved so that every weight and speed stops after 100 m.
5. The wire pulls the aircraft back 1.6 m, the hook rises and the wings fold.

If the hook lands past wire 3, the aircraft uses afterburner, leaves the angled deck and climbs.

## Positions on the ship

Measured on model D14 with [measure_ship.py](../Source/measure_ship.py). The same measurements on D18 give the same positions. Metres, +X forward, +Y port.

| Item | Value |
| --- | --- |
| Catapult 2 | 1.50° to the ship axis. Shuttle at X 228.18, Y 4.46 |
| Bow edge on this track | 113.5 m ahead of the aircraft's start position |
| Landing line | 9.09° through X 60.83, Y 1.83, the middle of wire 1 |
| Wire spacing | 12.39 m and 12.91 m |
| Angled deck edge on this line | 183 m after wire 1 |
| Blast deflector 2 hinge | X 205.76, center Y 3.3 |

## Tests

[test.mjs](../Source/test.mjs) passes all 16 checks. The main ones:

| Check | Result |
| --- | --- |
| Speed at release against the target | 129.6 of 130.6 kt over the deck |
| Landing run | 100.0 m |
| Recorded deceleration added up against the speed lost | 55.8 of 56.4 m/s |
| Wire caught for touchdown at -10, -4, 0, 10 and 22 m | 1, 2, 2, 3, none |
| Half the time step | 0.3 cm less sink after the bow, 0.01% change in peak deceleration |

Results across the sliders:

| Launch weight | Wind | End airspeed | Mean load | Lowest point after the bow |
| ---: | ---: | ---: | ---: | ---: |
| 20 t | 25 kt | 136 kt | 1.8 g | -0.7 m |
| 26 t | 10 kt | 156 kt | 3.1 g | -1.4 m |
| 26 t | 25 kt | 156 kt | 2.5 g | -1.4 m |
| 30 t | 25 kt | 167 kt | 3.0 g | -1.8 m |

| Landing weight | Wind | Approach | Sink rate | Peak load | Time to stop |
| ---: | ---: | ---: | ---: | ---: | ---: |
| 16 t | 25 kt | 122 kt | 3.1 m/s | 1.9 g | 3.6 s |
| 19.5 t | 10 kt | 135 kt | 3.9 m/s | 2.7 g | 2.9 s |
| 19.5 t | 25 kt | 135 kt | 3.5 m/s | 2.2 g | 3.2 s |
| 21 t | 25 kt | 140 kt | 3.6 m/s | 2.3 g | 3.1 s |

## Where the numbers come from

| Source | Values |
| --- | --- |
| Measured on our models | Track positions, wheel heights, hook and launch bar geometry |
| Commonly quoted figures, not checked against a primary source | Wing area 46.45 m², thrust, 91 m stroke, 3.5° slope, 8.1° approach angle of attack |
| Estimates | Lift and drag coefficients, pitch inertia, center of gravity, strut damping, engine response, launch bar pull direction, 100 m landing run, tension profile, deflector angle, all timings |

## Visual shortcuts

- The page cuts the deflector, shuttle and wires out of the merged web ship when it loads.
- The sea moves aft at 20 kt. Waves and foam are drawn in the shader and do not affect the ship.
- The afterburner and tire smoke are simple effects without physics.
- On the page, the cable is drawn thicker than the real wire so that it stays visible.
