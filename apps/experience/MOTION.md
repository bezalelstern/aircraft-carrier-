# Ship motion, wheels and wet deck

Rounds I13 and I18. The work comes from the branch `integration/i02-motion-contact`, rounds I06 to I10 there. It was moved by hand to the current viewer, because both had changed the same files. That branch is not needed any more.

| Part | What it does | File |
| --- | --- | --- |
| Ship | Six motions instead of three. The same 48 water samples along the hull now also push the ship along (up to 0.48 m) and sideways (up to 0.40 m), and turn her (up to 0.15 degrees), each as a damped spring | ../../Ocean/motion.js |
| Bow and side spray | Starts from the hull where it is now, also after she moved sideways | ../../Ocean/spray.js, impact.js |
| Wheels | After the struts are set, each wheel is measured and the aircraft is moved the last centimetres onto the deck. The rubber is pressed flat where it touches and bulges beside it, on every type and also on parked aircraft: see [Tires](../../Aircraft/Tires/README.md). A dark patch lies under each tire. In a gusty landing one main wheel touches first, and the aircraft comes level as the struts take its weight. The deck story uses the same step while it taxis | contact.js, ../../Ocean/tires.js |
| Wet deck | Wheels throw up spray. The amount follows how wet the deck is, the speed and the load. The wind carries it aft | runway.js |
| Touchdown | Smoke rises where the tires spin up, stays behind in two tracks, grows and drifts with the wind. A smaller puff follows when the nose comes down. It is thin on wet steel and dark at night. Two rubber marks grow from the point of touchdown. The F/A-18F and the E-2D share all of it, each at its own wheels | smoke.js, runway.js, flight.js |

The branch also had heat shimmer and a fix for missed catches. The viewer already has both in a newer form.

## Try it

Flight → Landing, camera **Landing gear**, pause near 13.5 s and step by frames. Repeat with Scene → Storm after the deck is wet.

## Checks

`tests/motion.test.mjs` tests the six motions from calm to storm. `tests/contact.py` looks at a launch, four landings and a missed catch, 60 times a second. It also checks the pressed tires of the E-2D and MH-60 and the smoke of both landings. A loaded wheel is never more than 1.6 mm below its pressed height and from half a second after touchdown all are within 1.2 mm of it.

## Limits

- The ship's response is a visual estimate, not a ship motion calculation. The flight model still works in deck coordinates.
- Aircraft on the tow bar, moved by hand, and the E-2D and MH-60 are not fitted to the deck.
- The marks fade after 12 m and go when the flight ends.
- Checked in software WebGL only, not on a real GPU or phone.
