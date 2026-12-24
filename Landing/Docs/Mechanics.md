# Landing mechanics

[recovery.js](../Web/recovery.js) calculates one pass in steps of 1 ms and stores 60 samples per second. It extends the [flight model of the simulation](../../Simulation/Docs/Flight-Model.md) and keeps its aircraft data, landing gear and hook geometry. [wire.js](../Web/wire.js) draws the wire. An aircraft is one object, `JET` for the F/A-18F. The integrated viewer passes the numbers of the E-2D instead (`HAWK` in `apps/experience/touchdown.js`).

It is made for believable motion. It is not for training or engineering.

## The pass

| Part | Model |
| --- | --- |
| Approach | The aircraft starts 13 s out with a random error in height and line-up, and flies freely from there |
| Pilot | Sees the ball with a short delay. The flaps correct the lift directly, pitch and power follow. This imitates the Navy's PLM landing mode |
| Air | Gusts that change with every pass, and the ship's wake: air sinks close behind the stern and rises farther out |
| Deck | Heave, pitch and roll from two waves each. At the roughest setting up to 1.2 m, 0.65° and 1.2° |
| Landing officer | Waves the aircraft off below 0.75° or above 0.95° on the ball, with less than 1.7 m of predicted height over the stern, or when it is too far off center |
| Hook | Strikes the moving deck, may bounce, and catches a wire only when its point passes lower than 15 cm |

## The wire

1. **Strike.** A hook at 56 m/s stretches the rope by 0.3%. This gives 155 kN of tension and sends two bends along the rope at 162 m/s. They reach the housings after 0.1 s. Until then, the outer part of the wire lies still.
2. **Pull-out.** The arresting engine holds a tension that falls slightly along the run. The page finds the value that stops each weight and speed in 100 m.
3. **Direction.** Each half pulls toward its own housing, so the braking force grows as the wire straightens. Off center, the two halves pull unequally and turn the aircraft.
4. **Vibration.** The rope vibrates at the frequency of a string with its current tension and length: about 5 Hz at first, under 1 Hz at full run. It sags with its weight.
5. **Stop.** The remaining tension rolls the aircraft back about 2.5 m, until the pilot brakes. The hook rises and the engine winds the wire back in 20 s.

## Tests

`node Source/test.mjs` passes all 18 checks. The main ones:

| Check | Result |
| --- | --- |
| Pull of the struck wire against the momentum given to the rope | 102.2 and 102.2 kN |
| Run for 9 combinations of weight and wind | Within 0.23 m of 100 m |
| Recorded deceleration added up against the speed lost | 56.3 of 56.8 m/s |
| Touchdown -8, 0, 10 and 22 m from the target | Wire 1, wire 2, wire 3, none |
| 150 calm passes | No wave-off |
| 150 passes at the roughest setting | 124 catches, 24 wave-offs, 2 bolters. The hook cleared the stern by at least 0.78 m |

## Estimates

Rope stiffness (50 MN) and weight (5.3 kg/m), wake and gust strength, pilot gains, wave-off limits, tire grip, yaw inertia, tension profile and rollback. The aircraft estimates of the first model also apply.

## Not modeled

Crosswind, a pilot who makes gross errors, tire or wire failure, and the inside of the arresting engine. The deck motion does not change the drawn waves.
