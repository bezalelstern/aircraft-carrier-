# Aircraft layouts on deck (pointer)

**Status, 23 December 2026: both layouts are done and on GitHub `main`, commit e2085df.** Reference: `Aircraft/Layout/README.md` in the repo. Original plan: https://claude.ai/artifact/4mVVimmthMumz3Gw1uXFAR, tab "Aircraft layout".

- Built on ship E02 with the Q01 tractors. At sea the aircraft are **G07** and **W02** since S46, 24 December. The ship film round D21 still shows G06 and W01.
- Layout A: 34 parked. Layout B, the default: 22 parked, one on catapult 2, one behind the deflector.
- Construction film: D19 is layout A, D20 is layout B, S42 shows them at sea. S44 adds sunset, the G06 lights and clear canopies at sea. The rebuilt parked and catapult files also have the clear canopy, but the D19 and D20 film snapshots keep the earlier light version. D21 and S45 add the parked E-2D and MH-60 and use the clear canopy.
- Clearance test: no contact, except the launch bar on its shuttle.
- Interactive page with a switch between layouts: https://claude.ai/artifact/8pcChqRRh1S3i8hVSCrwKT

## For the chat that builds the next ship round

The latest model round in the film is **D21**, not E02. The film needs the full model, so the next ship round must carry the aircraft:

1. Build the round on the ship as before. `Models/Ford-E02.blend` has no aircraft.
2. Tag it, then run `Aircraft/Layout/place.py NEW-SHIP.blend PARKED.blend CATAPULT.blend AIRWING.blend B OUT.blend`. The first two are `F18F-G07-Parked.blend` and `F18F-G07-Catapult.blend` in `Aircraft/F18F/Models`, the third is `Aircraft/AirWing/Models/AirWing-W02.blend`.
3. Record OUT.blend with parent D21.

Aircraft are in collection 52, which the ship exporter skips. Snapshots with aircraft are for non-commercial use only.

## Decided by Bezalel, 23 December 2026

- Layout B is the default. Layout A stays available.
- Aircraft stay in a separate file from the ship, because of the non-commercial airframe license. The film snapshots are the exception.
- E-2D and Seahawk: parked only, in both layouts since D21 and S45, see `claude/air-wing-models.md`.

## Known limits

- Aircraft numbers 200 to 241 are invented. In Blender every aircraft still reads 202.
- No tie-down chains on the aircraft.
- The full version with fewer draw calls does not exist yet. It is needed before aircraft move at sea.
- The flight simulation still uses ship D18 and aircraft G05.
