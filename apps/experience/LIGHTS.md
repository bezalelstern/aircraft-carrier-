# Lights of every model

Round I15. **Lights** in the rail. Each model has Auto, On and Off, and the arrow beside its name opens the single circuits. The dot of a circuit has the color of its lens and glows while it burns.

| Model | Circuits | Auto |
| --- | --- | --- |
| Ship | Navigation, deck edge, landing area, landing aid, foul line and island, amber floodlights, cyan floodlights, searchlight | Evening, night, bad weather. The searchlight only when it is switched on |
| F/A-18F | Position, formation strips, strobes, taxi light, approach light | The same. Strobes flash only with running engines |
| E-2D | Position, formation strips, beacons, taxi light, approach light | The same |
| MH-60R, MH-60S | Position, formation strips, beacons, landing light | The same |
| Tractors | Head lamps, tail lamps | In the dark, on a tractor that drives, tows or is selected |
| Deck crew | Wands of the yellow shirts | At night |

- **On** also works by day, and strobes and beacons then flash on every aircraft of the type.
- **Auto** follows the rules below. **On** overrides them: parked aircraft, the landing area and the taxi light of a rolling aircraft are lit as well.
- A single aircraft under control in the Aircraft tab keeps its own switches. When its exterior lights are off there, it follows this tab. Until I14 it went dark.
- The settings stay in the browser.

## When they burn

Since round I32 the same rules hold in the free flight, the deck story and on the [living deck](LIVING-DECK.md). They are in `lightrules.js`.

| Lights | Auto | Based on |
| --- | --- | --- |
| Position, strips, strobes of an aircraft on deck | Dark from sunset to sunrise and in bad weather | Manual [1], 3.8 |
| The same at the launch | On at full power, 4.6 s before the catapult fires. That is the salute | Manual [1], 4.8 and 4.53. The moment is an estimate |
| The same at the landing | On until 1 s after the stop in the wire | Checklist for the F/A-18C made for a simulator. The second is an estimate |
| Approach light, F/A-18F and E-2D | In the air with the gear down, day and night: green slow, amber on speed, red fast. **Flashes while the hook is not down** | Flight manuals [2] [3]. Flash rate is an estimate |
| White identification strobe, F/A-18F | In the air with the gear down while the exterior lights are off, so by day | Flight manual [2]. One flash a second is an estimate |
| Taxi light | Never on deck | Deduced: the manual names no use aboard, and it would blind the crew |
| Landing area, drop line, landing aid | Only for landings in the wires: during the approach and until 6 s after the stop. On the living deck from 120 s before the approach begins | Manual [1], 3.8 and 5.12. The seconds are estimates |
| MH-60 | From the rotor start on, all steady | Not by the book yet: position lights should flash, and the lower beacon goes off on final |

- See the approach light flash: Fly, Land, Wave off. The hook goes up about 6 s later. Or Aircraft, take control, choose an approach light and move the hook.
- The strobes of the F/A-18F during a night landing are deduced from its master switch.
- The lamps of the E-2D approach light are added to the scene, under the nose. Their exact place is an estimate.
- Windows of the island: primary flight control has a faint blue-violet glow, as in a photo of the ship (DVIDS 9559710) but much weaker, and the other rooms a dim yellow. Both are set by eye at Bezalel's request. On the real ship the bridge is dark at night.

Sources: [1] Flight deck manual NAVAIR 00-80T-120, read in [extracts](https://doksi.net/en/get.php?lid=34085). [2] F/A-18E/F flight manual, [search extracts](https://www.scribd.com/document/487987436/). [3] C-2 and E-2 manual, [search extracts](https://www.scribd.com/document/777470587/C2E2FlightManual), and a [modeler forum](https://forum.finescale.com/t/e-2c-hawkeye-detail-questions/139916) for the place of the lamps. All lights with sources, also those that are still missing: project document `claude/lights-when-lit.md`.

The landing aid shows each camera its own ball, see [Ship lights](../../Docs/Ford-Lights.md). Its four green cut lamps ask for power while the ball is low.

## Files

`lightrules.js` says when an aircraft and the landing area are lit, `Ocean/lightset.js` holds the settings, `panels/lights.js` the tab, `decklamps.js` the lamps that were missing: tractor head and tail lamps and the beam of the searchlight. Lens places come from `Source/D/tractor.py` and the ship file.

## Limits

- Color, brightness and reach of tractor lamps and searchlight are estimates.
- These lamps add light to the picture. They do not light the models around them, and the beam passes through what stands in its way.
- `tests/lights.py`, `tests/layout.py`, `tests/lightset.test.mjs` and `tests/lightrules.test.mjs` cover them in software WebGL. Not tested on a phone.
