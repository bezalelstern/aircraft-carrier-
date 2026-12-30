# Ship lights (pointer)

Round I07, 24 December 2026, commit 6fb114e. Full table with sources: `Docs/Ford-Lights.md` in the repo. Data: `Ford/Data/Lights.json`.

**Confirmed for CVN-78 herself**

- Masthead light 31.57 m to starboard of the keel, side lights 0.13 m below the flight deck with an arc of 115.6° (81 FR 36463, 32 CFR 706.2)
- Island: amber and cyan floodlights, blue-violet glow in primary flight control, dark bridge, amber lamp above the 78 (DVIDS 9559710, 9461176, video 557155)
- Landing area: warm white lights that face aft. Deck edge: small blue lights. Landing aid: green rows, amber center (DVIDS 9559695)
- Red lights along the starboard foul line, about 13.7 m apart (video 557155)

**From Navy texts, mostly about the Nimitz class**

- 17 center line lights, 45 ft apart, flashing in sequence toward the bow
- Red drop line on the stern, a row of lights across the ramp

**Still estimates**

- Spacing of edge lights, number of drop line and ramp lights, brightness, flash speed
- Position of the side lights and stern light along the ship
- Meaning of the red foul line lights and the three red lights on the island front

**Not lit, because no source showed them:** lift lights, homing beacon, long-range line-up light, lens arrays on the aft roof.

After a change to the island or deck paint, run `Source/D/ship_lights.py` on the new ship file. The script expects the object names of E04.
