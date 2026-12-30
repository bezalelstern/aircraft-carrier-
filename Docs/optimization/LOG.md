# Performance round I56: running log

Branch `perf/cheaper-pixels`, 30 December 2026. Worked in a Linux sandbox with software graphics (SwiftShader). **No time in this log is a frame rate.** Counters and pictures are exact there, speed is not. Read [Optimization-Report.md](Optimization-Report.md) for the result.

| Step | What | Checked with | Result |
| --- | --- | --- | --- |
| 0 | Base: PR #53 (5283a5b) with main (55bb6e6) merged into it. Two conflicts: `Ocean/jets.js` (both sides kept) and `promote-models.yml` (main kept) | Node tests | 143 pass |
| 1 | `tests/pictures.py`: 52 fixed views, share of changed pixels and RMS | Two runs | Views repeat |
| 2 | Counted how often each pixel is worked on. The sea was drawn first and the ship by material number | Overdraw counter | 50 to 80% of a deck view was hidden sea |
| 3 | Order from near to far, sea after the ship, ship's bottom after the sea | Counter, pictures | Kept, then replaced by step 9 |
| 4 | Sea shader: foam, wake, bow wave, day reflection, ship shadow only where they show | Pictures | Kept |
| 5 | Ship and aircraft: sun shadow 5 reads in place of 17 where they agree, none on sides that face away; floodlight maps only for a beam that arrives | Pictures | Kept |
| 6 | Sky at night without the hidden day sky | Pictures | Kept |
| 7 | Benchmark reports milliseconds for each part of the picture | Run in the sandbox | Kept |
| 8 | PR #51 merged (three conflicts). Found and fixed: the pilot's suit got the floodlight code twice, its shader failed about a second after sitting down, on main too. Front seat built behind the loading screen. Shaders handed to the driver all at once | Count of new shaders at first use | 8 to 0 for the front seat |
| 9 | Order by group in place of distance | Counters | Distance changed the shader 408 times a picture, groups 147, before 129. Groups hide as much or more |
| 10 | "Simple" reflection on Medium | Pictures | Rejected: the stern lost its fittings (0.69%). A version with every part that shows was kept |
| 11 | Shadows of parked aircraft, tractors, weapons and carts kept | Counters, pictures | Kept |
| 12 | Left out the near shapes of parked aircraft in the floodlight maps | Pictures | First try wrong: the shadows on the deck disappeared at night (1.8 to 2.9%). Fixed: the light shape casts for all versions |
| 13 | Moving aircraft cast as joined shapes | Pictures, `tests/casting.py` | First try wrong: flaps, rudders, doors and loads would have cast from their rest place. Fixed: only parts that never move are joined |
| 14 | Four nearly plain textures at half size | Error of each texture, pictures | 50 MB less |
| 15 | Filter for aircraft and people outside the picture for every camera, not only the pilot's | Counters, pictures | Kept |
| 16 | Full comparison found parked tractors missing in a picture that draws the shadows again. Cause: three.js sends instance places once for each picture number and a shadow map uses up the next number | `tests/casting.py` | Fixed in `Ocean/caster.js` |
| 17 | Budget limits lowered to the new numbers | `tests/budget.py` | Pass |
| 18 | All tests, one or two at a time | 25 browser, 143 Node | Pass. With three browsers at once the sandbox ran out of memory: some tests stopped and were run again alone |

## Next

1. Benchmark on Bezalel's PC, before and after (instructions in the report).
2. Read the new `passes` numbers and choose the next step from the list in the report.
