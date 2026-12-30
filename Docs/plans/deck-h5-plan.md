# H5 plan: fuel, weapons and arming

25 December 2026. Bezalel asked for the plan at 10:22. **Nothing is built yet, it waits for his go-ahead.** He put the 3D view of the handler first (10:27), which is built as round I19. H5 now also has to show in 3D: hoses, loading crews and fuel at each aircraft.

## Goal

Today every aircraft is ready 45 min after its engines stop, whatever happened. After H5 it is ready when it has been fueled, loaded and checked, by crews that can be busy elsewhere. In the air it burns fuel, so waiting for a place on deck has a price.

Done when: nobody launches without enough fuel and its load, nobody lands below the minimum, and the page shows what held up a late wave.

## Published values to start from

| Value | Number | Source |
| --- | --- | --- |
| Pumping | about 1 min per 1,000 lb, slower with many hoses at once | CNA 1998, [1] [2] |
| Hose on and off | about 5 min | [1] [2] |
| Fuel taken by an F/A-18 (1997) | 10,100 lb in the middle, so about 15 min | [2] |
| Fuel crews | 6 to 8, one can serve two aircraft at once | [1] |
| In-deck fueling stations on Ford | 6: four along the fighter line, two farther forward | [3] |
| E-2D on Ford | fueled in 4 min, said by the captain | [4] |
| Loading an F/A-18 | about 14 min for a simple load, 20 for a medium one, 30 for guided weapons | [1] |
| Loading crews | one for each strike squadron, one aircraft after the other | [1] |
| Check by the plane captain | runs beside fueling and loading, usually no extra time | [1] |
| Internal fuel of an F/A-18F | about 13,760 lb | [5] |
| Fuel wanted on the approach | 4,000 lb | Proceedings 1998, [6] |
| Upper weapons lifts on Ford | 3. In our model at x 125.3, 156.5 and 198.0 | [7], `Source/D/d04.py` |

Rules from the flight deck manual (NAVAIR 00-80T-120, https://doksi.net/en/get.php?lid=34085):

- Fuel as soon as possible after the landing, crews stand by (8.531). Not while work is done on the aircraft (8.3).
- Fueling and loading may happen together. The hose never lies under weapons that are being loaded (8.3, 11.13).
- Loads with an electrical connection wait until the hose is off (CNA study [2]).
- Weapons are armed on the catapult, at a full stop, ahead of the raised deflector (11.14). They are made safe after landing, and taken off only with engines stopped (11.17).
- Weapons come off before an aircraft goes below, unless it is on the next launch or on alert (11.19).
- Fueling with engines running needs permission (8.73). Left out.

## Estimates, all adjustable on the page

| Value | Start value |
| --- | --- |
| Fuel at launch | 17,000 lb, internal plus one drop tank |
| Burn on the mission | 8,000 lb an hour |
| Burn while waiting for a landing | 4,800 lb an hour. Only a forum figure for the older Hornet, needs a better source |
| Lowest fuel for a landing | 4,000 lb wanted, 3,000 lb is an emergency |
| Reach of a hose | 45 m. The 150 ft are from an article on the older ships |
| Exact places of the six in-deck stations, and stations at the deck edge | From photos if possible, else an estimate |
| Loading crews | 4, as the air wing has four strike fighter squadrons |
| Making safe after landing, arming on the catapult | 30 s each |

## Work

| Part | What | Done when |
| --- | --- | --- |
| A. State | Every aircraft has fuel and a load. Fuel falls in the air. Flight plan gets a load: none, light, heavy | Fuel is right at every second, checked by hand for one flight |
| B. Service | Jobs on deck: make safe, fuel, load, check. Stations, fuel crews and loading crews are taken and given back. Replaces the 45 min block | An aircraft is ready only after its last job |
| C. Decisions | Who is served first: those for the next wave, then the longest job. No tow while a hose or a loading crew is on. Serve on the spot, or on the waiting place if the tow is late | Waves fly short only with a reason such as "202 is still being loaded" |
| D. In the air | Lowest fuel lands first. A place is cleared in time for whoever is low. Before a launch the handler checks how many can be parked, and cuts a wave that is too large | Plans with 10 to 16 aircraft end without anyone below 3,000 lb |
| E. Tanker | One F/A-18F in the wave goes up first, gives fuel to whoever is low, lands last | Only if he wants it, see below |
| F. Below deck | A loaded broken aircraft is unloaded before the lift | Shown in the list of steps |
| G. Page | Fuel and load at each aircraft, hoses and loading as lines, the bottleneck of each wave | Desktop and phone |
| H. Check | `tests/deckcheck.mjs` counts fuel, crews and stations again by itself. The 20 plans of last night run again, plus light and heavy loads | No contact, no launch before the last job, tests pass |

Order: A, B, C, D, then E, F, G, H. New rules are rows in `apps/deck/rulebook.js`. Branch `feature/deck-service`, on top of `feature/deck-engine` (pull request #17), so that the open review does not change.

## What to expect

- Eight aircraft with a light load and four crews need about 28 min of loading, with a heavy load about 60. The deck has about 45 min between the landing of a wave and the engine start for its next flight. So a heavy load should make waves late. That is a real effect, and four crews may turn out to be the limit.
- With 10 or more in a wave, some wait up to an hour today. At 4,800 lb an hour that is more than their reserve. Part D has to solve it, by smaller waves or a tanker.

## Questions for Bezalel

1. When a wave is too large for the deck: cut it before the launch (recommended), fly it and refuel in the air, or only warn?
2. Tanker now, or later with H8? Recommended: now, because it is how the real ship covers late landings.

## Not in H5

Real weapon types on the model, moving weapon carts as obstacles, people, fueling with engines running, an E-2D that stays up for two waves (H10), anything in 3D.

## Risks

- A tow has to wait for a hose, and a spot can then stay blocked longer. This can bring back dead ends that were solved last night.
- More decisions make a run slower. Limit: eight aircraft still under 30 s.

## Sources

1. CNA, carrier sortie capacity study: https://apps.dtic.mil/sti/tr/pdf/ADA359178.pdf
2. CNA, USS Nimitz surge of 1997: https://www.naval.com.br/blog/wp-content/uploads/2023/12/USS-Nimitz-and-Carrier-Airwing-Nine-Surge-Demonstration.pdf
3. Six in-deck stations: https://www.navalnews.com/naval-news/2022/12/video-aboard-uss-gerald-r-ford-cvn-78-part-2/
4. E-2D in four minutes: https://www.stripes.com/branches/navy/2022-11-14/ford-navy-first-deployment-8047788.html
5. Fuel capacity: https://aerocorner.com/aircraft/f-18-super-hornet/
6. Fuel on the approach: https://www.usni.org/magazines/proceedings/1998/may/super-hornet-sailors-aircraft-track
7. Weapons lifts: https://www.navy.mil/Press-Office/Press-Releases/display-pressreleases/Article/2238781/uss-gerald-r-ford-accepts-first-advanced-weapons-elevator

The numbers of 1 and 2 are for a Nimitz-class ship and older aircraft. They were read through extracts, not page by page.
