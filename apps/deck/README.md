# Deck map

![The deck from above](../../Previews/Deck-Map.jpg)

The flight deck without a picture of the ship: the same code that moves tractors, aircraft, catapults and wires in the viewer, with a measured map in place of the model. A round of the deck story, 6 min 7 s, takes about one second. Software WebGL needs minutes for it, and a picture there takes a second or more.

It is the place to build and test deck work with several aircraft. What works here works in the viewer, because both run the same files.

The page opens with [eight aircraft](DECK-CYCLE.md): launch, recovery and respot. The second program takes orders: tap an aircraft, tap a place, and it finds its way there while everything else moves. The third is the story with one aircraft.

## The handler

`handler.js` runs a whole wave by itself: who launches when and from which catapult, where each one parks after landing, who is towed to which spot, and who has to make room. It decides at every event, from how the deck looks then. Nothing is planned from start to end, and no place or order is written by hand.

It follows `rulebook.js`, which is data. **To teach it a rule, a convention or a limit, add a row there:**

- `LIMITS`: a number, such as the seconds between two launches.
- `RULES` with `kind: 'must'`: returns the reason why something may not happen yet, and who is in the way. The handler then tries to move them.
- `RULES` with `kind: 'prefer'`: returns how many seconds worse this choice is than another.
- `ZONES`: where aircraft may wait after landing.

Every row says where it comes from: published, measured or estimate. The page shows the rulebook under "Rules", where rows can be switched off and numbers changed for the next run.

## A deck that takes orders

Nothing is prepared for it. `way.js` searches with the real turning circle, wheelbase and outline, forwards only for an aircraft on its own engines, and with the tractor as it follows for a tow. `live.js` lets each start as soon as the way is free, and sends a tractor when an aircraft cannot do it alone. `desk.js` runs both in a worker beside the page. When there is no way it names the neighbour that would have to leave.

On the full deck an order takes about 0.1 s here, a refusal 0.2 to 1.7 s, a tow up to 6 s. In 274 random orders on six decks nothing touched.

## Use

```sh
npm ci --prefix Ocean
node tools/deck-page.mjs            # Ocean/dist/Ford-Deck-Map.html, one offline page
node --test tests/deck.test.mjs     # rounds, faults and refusals, a few seconds
node tools/deck-cycle.mjs           # plan the eight aircraft again, about 12 seconds
node --test tests/cycle.test.mjs    # contact, times and rules of that plan
node --test tests/handler.test.mjs  # two waves of the handler, looked at again
node --test tests/live.test.mjs     # ways and traffic, sent at random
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
| `handler.js`, `rulebook.js` | The handler, and the rules it follows |
| `pattern.js` | The flight to the wires |
| `way.js`, `turns.js` | Finds a way for an aircraft, a tow or a tractor |
| `live.js`, `desk.js`, `worker.js` | The deck that takes orders |
| `livepage.js` | Plays its answers on the map |
| `draw.js`, `page.js`, `index.html` | The map as a page |

After a new ship, tractor or layout: `node Ocean/experience.mjs && python3 tools/deck-map.py`. `tests/deckmap.py` fails while the map is old.

The viewer was split for this. `apps/experience/shapes.js` (outlines), `flightplan.js` (solved flights) and the coordinator use numbers only. `obstacles.js` measures the model once and then works with rectangles.

## Limits

- The eight aircraft follow a plan made before. They do not decide anything while it runs.
- The handler runs one wave of F/A-18F. No second wave, no other types, no fuel or weapons, no missed wires, no lifts. E-2D and MH-60 stand still.
- It takes one to two minutes for eight aircraft and up to about five for sixteen. The page plays what is decided already.
- Which aircraft returns to which spot is free. Real decks also plan by squadron and by the next flight.
- An order already given is not changed when a new one comes. Ways can be longer or more winding than a person would choose.
- People are not in it. Lifts are in the map, but nothing rides on them yet.
- The ship lies still. In the viewer an aircraft on final approach follows her motion, so its place differs there by a few centimetres.
- The outlines of aircraft are rectangles for the collision check. Two parked pairs overlap by them (207 and 214, 210 and 215), and a coordinator may only refuse contact that is new. The drawn silhouettes are simplified.
