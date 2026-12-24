# The event of eight aircraft

Eight F/A-18F launch, come back 75 minutes later, land, wait where there is room, and are towed back to their spots. It runs on the deck map only. The viewer still shows the story with one aircraft.

| Phase | Time from the first launch | What happens |
| --- | --- | --- |
| Taxi | −15:00 | The first four taxi out. The others follow as the row opens, and wait behind the raised deflector |
| Launch | 0:00 to about +6 min | Catapults 2, 3 and 4, at least 45 s apart. Catapult 1 is covered by parked aircraft 222 to 226 |
| In the air | to +1:15:00 | Left out on the map |
| Recovery | +1:15:00 to +1:22:00 | In at 800 ft, break ahead of the ship, 600 ft downwind. One landing every 60 s |
| Respot | to about +1:38:00 | Three tractors tow and push all eight back |

The exact times are in `Cycle.json`, and beside the map.

## Where the times come from

| Value | Used | Source |
| --- | --- | --- |
| Taxi to the catapults | 15 min before the launch | [Carrier air operations](https://en.wikipedia.org/wiki/Modern_United_States_Navy_carrier_air_operations) |
| Between two launches of the ship | 45 s or more | Research page: 30 to 60 s |
| Between two launches of one catapult | 45 s or more | [EMALS](https://en.wikipedia.org/wiki/Electromagnetic_Aircraft_Launch_System) recharge time |
| Launch to recovery | 75 min | Cycles of 60 to 105 min are published |
| Between two landings | 60 s | Research page: 55 s planned, 76 s measured on USS Nimitz in 1997 |
| Wires ready again | 37 s | Research page, a Nimitz-class value |
| Taxi and tow | 2.2 and 2 m/s | Walking pace, as published for towing |
| Pattern | 800 ft in, 600 ft downwind | [CNATRA](https://navyflightmanuals.tpub.com/3740.9Dwch1&2&3&4/3740.9Dwch1&2&3&40078.htm) |

**Estimates:** 25 s of checks on the catapult, 60 s to take off the chains and hook up a tractor, 30 s to unhook, 60 s from stop to engines off, 4 m/s out of the landing area, 1 m/s when pushed, 15 s for the shuttle to return. The research page is linked in the project documents.

## How it is planned

`cycle.js` plans one movement after the other. Each finds a way around everything that stands there, then waits until nothing that moves comes near it. `node tools/deck-cycle.mjs` takes about 12 seconds and writes `Cycle.json`. Run it again after a new `Map.json`.

`tests/cycle.test.mjs` does not trust the planner. It reads the table every half second and checks contact with aircraft, tractors, island and raised deflectors, wheels on deck, the times above, a clear deck before every landing, and that all end where they began.

The aircraft were also compared as full 3D shapes, folded wings only. The smallest distance is 0.84 m. That is the gap of the parked layout.

## Not real yet

- No people, and so no signals. Rules that depend on them are not checked.
- No wave-offs or missed wires, no fuel, no weapons, no lifts, no other types.
- Which aircraft waits where was chosen by hand until all ways were free. A real handler has his own plan.
- The row at the landing area has to fill from forward to aft. With 0.9 m between two aircraft there is no other way in.
