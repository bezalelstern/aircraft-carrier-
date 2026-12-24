# Mechanics, motions and sounds

24 December 2026, integrated viewer I13, ship F02, F/A-18F G07, air wing W03, tractors Q01, crew C02. "In the viewer" means that it moves or is heard in [apps/experience](../apps/experience/README.md). One row counts each independent moving part of a type. The three MH-60 variants and all copies of an aircraft count once.

| Group | Exists | In the viewer | Missing there |
| --- | ---: | ---: | --- |
| Ship machinery | 42 | 16 | 9 weapon mounts, 3 barrel sets, 2 radars, 2 antennas, searchlight |
| F/A-18F | 15 | 15 | |
| E-2D | 10 | 10 | |
| MH-60R and MH-60S | 5 | 5 | |
| Tractor and tow bar | 5 | 5 | |
| Deck crew clips | 24 | 18 | `idle`, `salute`, turn left and right (2 hands, 2 wands) |
| Ship in the sea | 6 | 6 | |
| **Total** | **107** | **75** | **32** |
| Sounds before I12 | 24 | 22 | Computed landing blow and wire ping. Mixed clips replace them |
| Deck sounds of I12, approved by ear | 13 | 13 | |

## Ship machinery

| Part | Count | In the viewer |
| --- | ---: | --- |
| Aircraft lifts, with what stands on them | 3 | Yes |
| Blast deflectors | 4 | Yes |
| Catapult shuttles | 4 | Yes |
| Arresting wires, pulled out and wound back | 3 | Yes |
| Barricade | 1 | Yes |
| Ball of the landing aid | 1 | Yes |
| Weapon mounts, train and elevation: Phalanx 3, RAM 2, ESSM 2, Mk 38 2 | 18 | No |
| Phalanx barrels | 3 | No |
| Navigation radars | 2 | No |
| Folding antennas | 2 | No |
| Searchlight | 1 | No |

The last five run in the ship viewer `Web/Ford-F02-Viewer.html`. The parts are already in the ship file that the integrated viewer loads. Only controls are missing.

## Aircraft

- **F/A-18F, 15:** wing fold, canopy, hook, launch bar, landing gear, flaps, stabilators, ailerons, rudders, nose wheel steering, main struts, nose strut, rolling wheels, engine nozzles, afterburner.
- **E-2D, 10:** wing fold, landing gear, launch bar, flaps, ailerons, rudders, port propeller, starboard propeller, radar dome, rolling wheels.
- **MH-60, 5:** rotor and tail fold, blade flex, main rotor, tail rotor, tilt of the rotor disc.

## Tractor, crew and ship

- **Tractor, 5:** driving, front wheel steering, rolling wheels, tow bar lift, tow bar swing with the nose wheels.
- **Crew in use, 18:** three ways to wait, talk, walk, jog, kneel, crouch, come ahead (hands, wands), stop, tension and launch (both sides), thumbs up, arms, hands on hips.
- **Ship, 6:** heave, roll, pitch, surge, sway, yaw.

## Complete sequences in the viewer

1. F/A-18F catapult launch with a crew of 12
2. E-2D catapult launch
3. MH-60 take-off
4. Arrested landing
5. Missed wires (bolter)
6. Wave-off
7. Circuit from launch to approach
8. Taxi
9. Towing by hand
10. Automatic towing to a destination
11. The deck story, which joins them in a loop
12. People step aside and return

## Sounds on `main`

| Sound | In the viewer |
| --- | --- |
| Turbofan, afterburner (2) | Yes |
| Propellers, rotor (2) | Yes |
| Hits: nose wheel or gear thump, shuttle brake, clank, latch, tire chirp (5) | Yes |
| Running: catapult motor, shuttle track, deflector hydraulics, gear and flap motors, wheels, hook scrape, wire paying out, wind, sea, cabin air (10) | Yes |
| Mixed landing clips: approach, touchdown, cable (3) | Yes |
| Computed landing blow, wire ping (2) | No, only on the simulation page |

## Deck sounds of I12

Wind for each ear, whistling antennas, water along the sides, bow wave, wake, island fans, two F/A-18F at idle, tractor diesels, start unit, chains and tools, shuttle in its slot, recorded steel under the hits, echo from island and sea. In the cockpit, a push in the back at both ends of the launch. See `apps/experience/SOUND.md`.

## Not built anywhere

- **Motion:** hangar and its doors, weapons lifts, anchors, propellers and rudders of the ship, landing of the E-2D and MH-60, a catch in the barricade.
- **Sound:** lifts, barricade, deflectors moved by hand, announcements, voices, weapons.
