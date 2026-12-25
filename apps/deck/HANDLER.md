# The handler

`handler.js` runs the flight deck by itself. It gets a flight plan and a deck, and decides who starts engines, who launches when and from which catapult, where each aircraft parks after landing, who is towed to which spot, who goes below, and who has to make room. It is the job of the aircraft handling officer in Flight Deck Control.

```js
import { deck } from './tools/deck-bundle.mjs'
const D = await deck()
const h = D.createHandler(D.map, { waves: [{ F18F: 8, E2D: 1 }, 8], preset: 'day', rescue: true, exchange: 1 })
while (h.next()) {}
h.report() // launches, landings, tows, faults
h.decisions // every order with its second and its reason
```

## How it decides

One order at a time, at every moment when something changes. It looks at all that could be done now, drops what a rule forbids, tries the best few for real, and takes what costs least time. Nothing is planned from start to end, and no place or order is written by hand. Another layout, plan or rule gives another day without a change in the code.

| Phase | What it does |
| --- | --- |
| 45 min before a launch | Picks who flies, one after the other, so that each has a way out once the ones before it are gone |
| 20 min | Engines start, closest to the catapults first |
| 15 min | The rescue helicopter starts. Aircraft taxi, one on each catapult and one waiting |
| Launch | Bow and waist take turns. Somebody who is blocked is replaced by another aircraft |
| Landing | The next wave is up first. The bow fills from the front |
| After that | Tractors bring everyone to a spot. In a row the innermost empty spot is filled first |
| Broken aircraft | Towed onto a lift, tied down, lowered. A ready one comes up |

When a tow finds no way, it looks once more and much longer. When nothing is possible any more it moves whoever blocks, and whoever blocks that one. Quiet hours between two waves are used the same way, to bring home whoever still stands about. Rules marked `bends` may then be broken, and the reason is written down. If that does not help either, `report().fault` says why.

## The rulebook

`rulebook.js` holds every number and rule, apart from the code that follows them. **A new rule, convention or limit is a row there.** The page shows them under "Plan and rules", where rows can be switched off and numbers changed.

| Kind | Meaning |
| --- | --- |
| `LIMITS` | A number: seconds, metres, how many |
| `must` | Returns why something may not happen yet, and who is in the way |
| `after` | Returns the second from which it is allowed |
| `prefer` | Returns how many seconds worse this choice is |
| `PRESETS` | Numbers for day, night and surge |
| `ZONES` | Where aircraft may wait after landing |

Each row has a grade: P published, M measured on our models, E estimate. The sources are in the research page that the project documents link.

## How it is checked

`tests/deckcheck.mjs` looks at a finished run from the outside, every half second, and trusts none of the rules that made it: contact between everything on deck, wheels on deck, raised deflectors, a clear landing area, an open lift, the helicopter in the air, the order of the waves, and the times. `tests/handler.test.mjs` runs it on several plans.

## Limits

- Fuel and weapons are one block of 45 minutes for now.
- No missed wires, wave-offs, stopped launches or broken tractors.
- The handler sees the hangar as a number of ready aircraft. What moves there while a lift is down comes from [hangar.js](hangar.js). It has room for two exchanges at the forward lift and one at each of the others.
- The MH-60R 701 stays parked. The flight of the rescue helicopter is a simple path, not the solved flight of the viewer.
- The turning circles of the E-2D are estimates.
- When the deck is full, the last aircraft down stays in the landing area. With ten or more in one wave the ones before it wait in the air for a place, `report().waited` says how many seconds. Fuel is not counted yet.
- There is one E-2D on board. When it is still in the air the next wave goes without it, which `report().short` says.
- No people, so nobody checks whether enough directors or chock crews are free. There is a number for tractor crews.
- Aircraft return to any free spot of their type, not to one of their own squadron.
