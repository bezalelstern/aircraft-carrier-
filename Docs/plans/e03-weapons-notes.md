# F02 weapons and sensors (planned as E03): working notes

**Built on 24 December 2026, on `main`, commit d1ecec0. Report: `Docs/Ford-F02.md`. The notes below are the references. Open: positions of the .50 caliber guns, true ESSM elevation (the model stops at 35°), Phalanx height (3.88 m in the photos, 4.7 m published), and weapon controls in the shared viewer.** The round is named F02, parent F01, because `tools/promote.mjs` picks the newest model by name and E03 would sort before E04. Work chat: the one that made E04 and F01.

## Added on 24 December

- **Phalanx Block 1B:** 4.7 m tall, elevation -25 to +85°, train ±150°, about 115° per second (Wikipedia and navweaps). Barrel 1.98 m. Photo 7791347 shows a white frame with X bracing around the barrels, six barrels with two clamps, and a perforated muzzle sleeve. The radome stands on a riveted white cylinder.
- **RAM Mk 49:** 21 cells in a box with rounded corners, train 360° (Navy fact file, elevation not read yet). Photos 8738425 and 8738399 show a tapered pedestal on a round base ring with cable coils, a side plate on each side, a round trunnion, and a folding loading platform that is not there at sea. Each cell cover is a disc with a red ring.
- **ESSM Mk 29:** two boxes with four cells each, two by two, riveted, framed doors with cross-shaped latches (photos 9184796 and 2486406). Round base plate with bolts.
- More photos: 1906500 to 1906504 (Phalanx installation on this ship, 2015), 8115264 and 8115266 (whole Phalanx on Nimitz), 7785408 and 7785444 (May 2023).
- The photo site is blocked in the shell. The image addresses open in the cloud browser.

Notes from 23 December 2026:

## What exists in the model (ship E02)

| System | Position x / y | Object names | Finding |
| --- | --- | --- | --- |
| Phalanx, stern | 2.5 / -17.3 | `Transom • dome mount` | 3.85 m tall. The real gun is about 4.7 m tall. Coarse shape |
| Phalanx, starboard bow | 268.0 / -24.8 | `Fore starboard • pedestal`, `Bow CIWS \| plinth` | Same shape |
| Phalanx, port | 169.0 / 38.9 | `Port • recessed unit` | Same shape |
| RAM, starboard aft | 10.0 / -34.0 | `RAM \| ...` | 21 cells, simple frame |
| RAM, port bow | 271.3 / 20.0 | `RAM \| ...` | Same |
| ESSM, port aft | 8.4 / 28.8 | `Aft port • box mount` | Two simple boxes |
| ESSM, starboard bow | 261.4 / -23.8 | `Fore starboard • twin level` | Two simple boxes |
| Small mounts | Quarters and sponsons | `Starboard aft • low mount`, `Port aft • low mount` | To be rebuilt as 25 mm Mk 38 or .50 calibre |
| Radar bars | 77.5 / -35.9 and -26.2 | `Yard \| radar bar`, `radar gearbox`, `radar pedestal` | Ready for a pivot |
| Whips | 78.1 / 40.4 and 123.4 / 39.3 | `Whip aft`, `Whip forward`, each with a hinge | Ready for a pivot |
| Searchlight | 67.7 / -29.0 | `Upper aft \| searchlight ...` | Ready for a pivot |

## References found (DVIDS, USS Gerald R. Ford)

- **Phalanx:** photo 7791347 (firing, 9 May 2023, clear view of the barrel frame and barrels), photos 9323626 and 5915747 (loading), video 574423 (test fire, 2017). Video not watched yet.
- **RAM:** photos 8738425 and 8738399 (whole launcher with its loading platform, 2024), 7432284 and 6604468 (open cells), 7432268.
- **ESSM:** video 793020 (launches of ESSM and RAM, April 2021), photo 2486404 (inside a launcher box), 9184793. Video not watched yet.
- **Small mounts:** captions of photos 8854238 and 9359784 confirm the 25 mm Mk 38 on this ship in 2025. Captions of 9362822 and 6341171 confirm .50 calibre M2 guns, one of them on the fantail. This settles an open point of the plan, except for which mount stands where.

Image address pattern: `https://d1ldvf68ux039x.cloudfront.net/thumbs/photos/YYMM/ID/1000w_q95.jpg`, where YYMM is the month of posting.

## Next steps

1. Watch the two videos and measure train and elevation speed.
2. Rebuild one detailed Phalanx, RAM, ESSM and Mk 38, then place copies.
3. Add pivots (train, then elevation, then barrels) with the E02 method: empties named `RIG | <node>` with the property `pivot`.
4. Sweep every mount and store the safe arcs in Motion.json.
