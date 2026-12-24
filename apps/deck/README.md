# Deck map

![The deck from above](../../Previews/Deck-Map.jpg)

The flight deck without a picture of the ship: the same code that moves tractors, aircraft, catapults and wires in the viewer, with a measured map in place of the model. A round of the deck story, 6 min 7 s, takes about one second. Software WebGL needs minutes for it, and a picture there takes a second or more.

It is the place to build and test deck work with several aircraft. What works here works in the viewer, because both run the same files.

The page opens with [eight aircraft](DECK-CYCLE.md): launch, recovery and respot. The story with one aircraft is the second program.

## Use

```sh
npm ci --prefix Ocean
node tools/deck-page.mjs            # Ocean/dist/Ford-Deck-Map.html, one offline page
node --test tests/deck.test.mjs     # rounds, faults and refusals, a few seconds
node tools/deck-cycle.mjs           # plan the eight aircraft again, about 12 seconds
node --test tests/cycle.test.mjs    # contact, times and rules of that plan
python3 tests/deckmap.py            # map against the built viewer
```

GitHub runs only the short Node tests for this folder. The long browser tests are for the viewer. Run `tests/deckmap.py` here before a review.

In a script:

```js
import { deck } from './tools/deck-bundle.mjs'
const { createDeck, run, map } = await deck()
const { frames, log, fault } = run(createDeck(map))
```

## Files

| File | Content |
| --- | --- |
| `Map.json` | Deck surface on a half metre grid, island, deflectors, lifts, catapults, wires, tractors and the 24 parked aircraft of the flying layout. Measured, never edited by hand |
| `host.js` | Joins machinery, tractors, tow bar, obstacles and story without a renderer. `run()` and `play()` record a moment every quarter second |
| `flight.js` | Plays the solved flights of `apps/experience/flightplan.js` |
| `cycle.js`, `Cycle.json` | The planner for eight aircraft and its result |
| `tracks.js` | Writes and reads that result |
| `draw.js`, `page.js`, `index.html` | The map as a page |

After a new ship, tractor or layout: `node Ocean/experience.mjs && python3 tools/deck-map.py`. `tests/deckmap.py` fails while the map is old.

The viewer was split for this. `apps/experience/shapes.js` (outlines), `flightplan.js` (solved flights) and the coordinator use numbers only. `obstacles.js` measures the model once and then works with rectangles.

## Limits

- The eight aircraft follow a plan made before. They do not decide anything while it runs.
- People are not in it. Lifts are in the map, but nothing rides on them yet.
- The ship lies still. In the viewer an aircraft on final approach follows her motion, so its place differs there by a few centimetres.
- The outlines of aircraft are rectangles for the collision check. Two parked pairs overlap by them (207 and 214, 210 and 215), and a coordinator may only refuse contact that is new. The drawn silhouettes are simplified.
