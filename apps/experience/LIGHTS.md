# Lights of every model

Round I15. **Lights** in the rail. Each model has Auto, On and Off, and the arrow beside its name opens the single circuits. The dot of a circuit has the color of its lens and glows while it burns.

| Model | Circuits | Auto |
| --- | --- | --- |
| Ship | Navigation, deck edge, landing area, landing aid, foul line and island, amber floodlights, cyan floodlights, searchlight | Evening, night, bad weather. The searchlight only when it is switched on |
| F/A-18F | Position, formation strips, strobes, taxi light, approach light | The same. Strobes flash only with running engines |
| E-2D | Position, formation strips, beacons, taxi light | The same |
| MH-60R, MH-60S | Position, formation strips, beacons, landing light | The same |
| Tractors | Head lamps, tail lamps | In the dark, on a tractor that drives, tows or is selected |
| Deck crew | Wands of the yellow shirts | At night |

- **On** also works by day, and strobes and beacons then flash on every aircraft of the type.
- Taxi, landing and approach lights still follow the aircraft: they burn when it rolls or approaches. Their circuits can keep them dark.
- A single aircraft under control in the Aircraft tab keeps its own switches. When its exterior lights are off there, it follows this tab. Until I14 it went dark.
- On the [living deck](LIVING-DECK.md) Auto keeps aircraft on deck dark from sunset to sunrise. They show their lights for the launch and the landing.
- The settings stay in the browser.

## Files

`Ocean/lightset.js` holds the settings, `panels/lights.js` the tab, `decklamps.js` the lamps that were missing: tractor head and tail lamps and the beam of the searchlight. Lens places come from `Source/D/tractor.py` and the ship file.

## Limits

- Color, brightness and reach of tractor lamps and searchlight are estimates.
- These lamps add light to the picture. They do not light the models around them, and the beam passes through what stands in its way.
- `tests/lights.py`, `tests/layout.py` and `tests/lightset.test.mjs` cover them in software WebGL. Not tested on a phone.
