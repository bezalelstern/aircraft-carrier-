# Living deck plan

24 December 2026. Tasks 705, 904 and 905 of the dashboard. Bezalel agreed to build a fast test place first, at 21:10.

## Steps

| Step | Work | State |
| --- | --- | --- |
| 1. Deck map | The deck story runs without a renderer, and is seen from above | Merged. Also a Map screen in the dashboard |
| 2. Plan the day | Bezalel chose eight aircraft, real behaviour and real times, for now only in 2D | Done |
| 3. Several aircraft | A plan for eight F/A-18F on the map, without contact | Merged |
| 4. Into the viewer | The handler's plan in 3D, running from the start of the page | Merged into main on 25 December (round I19, pull request #18, with all rounds before it). Reference: `apps/experience/LIVING-DECK.md` |
| 5. Four open points | People walk instead of appearing, nobody inside a moving aircraft, dark deck at night, hangar | Asked for on 25 December, 11:38, and built: branch `feature/deck-polish`, rounds F04 (ship) and I20 (viewer), pull request #19, waits for approval. Preview: https://claude.ai/artifact/MD6BsYCGyJSYAPJ5tum4tF |

A handler runs flight plans by itself, by a rulebook. See `claude/deck-engine-plan.md`.

## People, lights and hangar (I20, F04)

- `apps/deck/people.js` plans the ways of 74 people from the movements of the handler, `apps/experience/follow.js` turns them into steps. Test: `tests/people.test.mjs`.
- With automatic lights an aircraft on deck is dark from sunset to sunrise. The lights come on 4.6 s before the catapult fires.
- `apps/deck/hangar.js` moves the aircraft below deck while a lift is down. The forward lift can work twice a day, the other two once. Test: `tests/hangar.test.mjs`. Ship report: `Docs/Ford-F04.md`.
- Still missing: people beside a towed aircraft and in the hangar, doors that close, fuel and weapons (H5).

## The event of eight aircraft

- Reference: `apps/deck/DECK-CYCLE.md`. `tools/deck-cycle.mjs` plans it in about a minute, the map plays the result.
- Taxi from 15 min before, eight launches in about 6 min from catapults 2, 3 and 4, 75 min in the air (skipped), a landing every 60 s, then three tractors bring all back until about 1:38:00.
- After landing: two wait on the bow, two forward of the lift, two over catapult 2, one beside the landing area, the last in front of its spot. The row 207, 210, 211, 212 has to fill from forward to aft.
- Checked by a separate test every half second. Smallest real distance between two aircraft 0.84 m, which is the gap of the parked layout.
- Missing: people, wave-offs, missed wires, fuel, weapons, lifts, other types.

## The deck map

- Page: https://claude.ai/artifact/LpbL9qcmKEmrhjfJw1EEBK . Reference: `apps/deck/README.md`.
- 6 min 7 s of the story take about 1 s. The viewer in software WebGL draws a picture in a second or more.
- It uses the files of the viewer (machinery, tractors, tow bar, obstacles, story) with `apps/deck/Map.json`, measured on the model by `tools/deck-map.py`. After a new ship, tractor or layout this file has to be measured again. `tests/deckmap.py` fails until then.
- Checked: same 16 steps, same times, same places on deck as in the viewer.

## Known

- The deck story in the viewer is built for one aircraft, one tractor and catapult 2. Its coordinator is not made for more.
- In the flying layout five aircraft (222 to 226) stand on the track of catapult 1, so catapult 1 cannot be used in it.
- The collision outlines of two parked pairs overlap: 207 and 214, 210 and 215. The aircraft do not touch, the smallest distance between parked F/A-18F is 0.80 m. Only new contact may be refused.
- Not in the map yet: people, and aircraft on a moving lift.
- Timing values: `claude/flight-deck-operations.md`.

## Sizes, checked 24 December

- `tests/dimensions.py` compares 22 sizes with published ones. Table and sources: `Docs/Dimensions.md` in the repository.
- 17 agree. Known differences: folded F/A-18F 9.64 m wide (published 9.32), folded E-2D 9.20 m (8.94), folded MH-60R 13.04 m long (12.47), MH-60S 39 cm too low and 33 cm too short because its tail rotor is too small.
- The folded models are larger than the real aircraft, so gaps in the plan are on the safe side.
- Bezalel decided on 24 December: small differences are not important. The models stay as they are.
- The published 12.47 m for the folded MH-60R probably belongs to the older SH-60B, without the camera on the nose. Another, less official source gives 13.06 m, which fits the model.
- If the helicopters are reworked one day: the folded tail stands out to port and is too high (published folded height about 4.1 m, model 5.1 m), and the tail rotor of the MH-60S should be 3.35 m, not 2.65 m.
- Five collision outlines were up to 10 cm too small and are corrected.
- Estimates: deck height above the sea, lift travel, tow bar, pull-out of the wires, width of the folded MH-60.
