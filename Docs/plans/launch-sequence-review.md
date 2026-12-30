# Launch sequence review

27 December 2026, on `main` 8b6461d (I32, ship F04, aircraft G08). Read the code, computed the launch for five weight and wind settings, and looked at 21 captured frames in software WebGL. Nothing was changed. Times are seconds of the launch clock: 0 is the stop on the shuttle, the catapult fires at 9.5.

## Fine as it is

- 26 t, 25 kn wind: 2.5 g, 156 kn airspeed at the end, 2.77 s, sinks 1.4 m after the bow. Flat acceleration fits an electric catapult.
- Nose strut goes down under tension and extends on release. Deflector, burner, crew, wheels and wet deck follow the launch.

## Wrong or missing

| No. | Now | Real | Where |
| --- | --- | --- | --- |
| 1 | Salute at 4.9, before full power (5.2), burner (5.4 to 6.2) and control check (6.3 to 9.0). At night the lights come on at the same moment. The E-2D shares it | Tension, full power, control check, burner, instruments, then salute or lights | `approval.js` SALUTE, `sim.js`, `takeoff.js`, officer row in `posts.js` |
| 2 | Launch bar stays up while rolling in, drops at 2 to 3, after the stop | Bar goes down first, the aircraft creeps until it drops over the shuttle | `sim.js` bar, `flight.js` TAXI |
| 3 | No holdback bar. The man kneels with empty hands, nothing joins nose gear and deck | Holdback holds the aircraft at full power and releases as the catapult fires | New small part, `aircraft` or equipment track |
| 4 | Shuttle stops in 3.2 m (94.2 m). By hand it brakes over 12.2 m to 103.6 m, as in `Motion.json`, measured from the slot | Motor of 103 m, powered stroke 91 m | `sim.js`, `takeoff.js` shut |
| 5 | Single launch: the shuttle never returns | It returns for the next aircraft. The living deck does this in 15 s (estimate) | `flight.js` |
| 6 | Single launch flies straight on in full burner, still climbing at about 11 degrees when it ends. The deck story always turns to starboard | Clearing turn, starboard from the bow and port from the waist, then level at 500 ft along the ship's course at 300 kn | `sim.js`, `circuit.js` |
| 7 | Burner at every weight | Military power unless weight needs burner. No weight limit found | `sim.js` |
| 8 | Launch does not look at the ship's motion | Idea: the officer waits for the bow to rise. Not checked in a source | `flight.js`, `Ocean/motion.js` |

## Proposed rounds

- **A, order and mechanics:** 1, 2, 4, 5. The launch gets about 3 to 4 s longer. The film plan uses the 9.5 s clock, so its table needs new times. Sound events and `tests/crew.py` have fixed times too.
- **B, holdback bar:** 3, with hands on it.
- **C, after the bow:** 6, 7, then 8 if wanted.

## Sources

- Pilot steps: https://navyflightmanuals.tpub.com/P-1211/Catapult-Procedures-Continued-56.htm (T-45 training guide)
- Salute and lights after full power and burner: https://navyaviation.tpub.com/14001/css/Safety-Precautions-210.htm and https://navalsafetycommand.navy.mil/Portals/100/Hand_signals-Chart2.pdf
- Departure: https://navyflightmanuals.tpub.com/P-1211/Departures-P-12110058-58.htm and https://navyaviation.tpub.com/14342A/Table-11-10-Departure-Procedures-386.html
- Motor length: https://spectrum.ieee.org/a-hightech-launchsystem-for-carriers

Status: proposal, waits for Bezalel.
