# Performance: measurements and plan

**Round I56 (30 December 2026)** is described in [Docs/optimization/Optimization-Report.md](../../Docs/optimization/Optimization-Report.md): drawing order, sea and ship pixels, kept shadows of everything parked. It covers items 1, 2 and 6 of the list below in part. Its times are not measured yet. The numbers below are from before it.

Counts of draw calls, triangles and memory come from software WebGL, where they are exact. Times come from one computer with an integrated Intel UHD card. **No phone and no separate graphics card has been measured.** `tests/budget.py` counts the living deck on every pull request and compares it with `tests/budget.json`.

## Times on an Intel UHD card

Benchmark button, 1920 x 1080, medium quality, 29 December 2026, one run of each build. The new build ran first. Views where nothing changed differ by up to 7%, so small gains are not proven.

| Scene | Frames a second, I44 | this branch | Graphics card, ms | after | JavaScript, ms | after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Living deck | 14.8 | 16.9 | 59.4 | 48.4 | 26.2 | 19.1 |
| Launch | 15.1 | 16.8 | 56.4 | 51.1 | 24.7 | 17.8 |
| Landing | 12.3 | 12.8 | 80.7 | 75.9 | 22.7 | 20.4 |
| Film | 11.7 | 11.8 | 79.8 | 79.7 | 17.5 | 16.7 |
| Parked deck | 14.1 | 14.4 | 68.0 | 65.6 | 15.3 | 14.7 |
| Night, nothing moves | 13.7 | 13.8 | 68.0 | 68.3 | 14.7 | 14.5 |

- The kept shadow maps help where something moves. A still scene did not redraw its shadows before either.
- **The pixels are the limit, not the draw calls.** The nose wheel takes 50 ms with 171 calls. The living deck takes 48 ms with 844.
- An experiment with 72 runs on the same computer on 27 December (viewer I25) says where the time goes. Of 55 to 58 ms, half the width and height saved 26 to 28, no sea 17 to 21, simple materials 15 to 20, no sun shadows 3 to 8. Lens and reflection gave no clear gain.

## One picture of the living deck

Medium quality, 960 x 540, all passes. "Before" is main at f8be05c (I44), "after" is the branch `fix/review-performance`, December 2026.

| Moment | Draw calls before | after | Of these in shadow and floodlight maps before | after | Triangles before | after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Day, 6 s before the first launch | 609 | 376 | 455 | 222 | 3.5 M | 2.9 M |
| Night, the same moment | 1,283 | 718 | 1,128 | 563 | 6.7 M | 4.9 M |
| Night, first tows | 1,397 | 834 | 952 | 389 | 7.2 M | 5.4 M |

- The shadow maps were the largest part of the draw calls by far, not the reflection. They were not the largest part of the time, see above. The reflection takes 56 to 103 calls: the deck, the aircraft and the crew are on layer 2, which the mirrored camera does not see.
- Textures on the graphics card, night: 787 MB before, 717 MB after. The 717 include 50 MB for the kept shadow maps. Their depth buffers, about 50 MB more at night and 17 MB by day, are not in this number.
- These numbers cannot be compared with those of I02 below, which leave out the shadow pass, nor with the 1,848 calls of `LIVING-DECK.md`, which were counted at another moment.

## What was done

- **Shadows** (`Ocean/still.js`, `suncast.js`, `floods.js`). The parts of the ship that stand still are drawn once into a kept map. Each redraw copies it and adds what moves. A part that starts to move leaves the kept map. The shadows still follow every picture. Compared picture by picture with I44, wide and close to the F/A-18F, MH-60, E-2D and the hull, by day, at sunset and at night: at most 0.25% of the pixels differ by more than 16 of 255, mostly thin shadow edges. By eye the pictures are the same.
- **Paint** (`Ocean/carrier.js`, `jets.js`). Eight pictures of almost one color are used smaller. The rigged F/A-18F wears the paint of the parked ones, which differs from its own by 1.9 to 2.8 of 255 (root mean square).
- **Flights** (`livedeck.js`, `apps/deck/worker.js`). The next flight is solved in the worker. A landing took 200 to 300 ms in the page here, 16 times in the recorded day.
- **Resolution** (`Ocean/sharpness.js`). A phone that holds the page at 30 pictures a second is recognized and gets its sharp picture back. A ratio that was too slow is tried again after a while.
- **Lens** (`lens.js`). "High" without rain or hot air multiplies its dark rim into the picture instead of copying it. "Cinema", the start value on a computer, always needs the copy. "Mobile", the start value on a phone, draws no lens.

## Next, in order

| # | Change | Where | Expected effect | Effort |
| --- | --- | --- | --- | --- |
| 1 | Cheaper sea: less work for each pixel far away, no `discard`, no sea where none is seen | `Ocean/sea.js` | The sea took 17 to 21 of 55 to 58 ms | Medium |
| 2 | Cheaper materials of the ship and the aircraft: the floodlight, wear, wet and grit code runs for every pixel, also by day and far away | `floods.js`, `grit.js`, `wet.js`, `deflectorwear.js` | Simple materials saved 15 to 20 ms | Medium |
| 3 | Compressed textures (KTX2), for memory more than for speed. The wear maps of the ship, the MH-60 and E-2D paint, the tractor and the crew are the large ones | Exports, `parseModel` | Perhaps 717 MB to 200 to 300 MB. Has to be looked at on a phone | Medium |
| 4 | Merge the full jet by material inside each rig node (stage 5b of the aircraft plan) | Aircraft export | It has 105 primitives and is drawn in the picture, the shadow map and both floodlight maps | Medium |
| 5 | Merge static ship meshes by material at load time, leaving moving nodes alone | `Ocean/carrier.js` | 147 of 253 primitives never move | Medium |
| 6 | Leave small parts of the jet out of the shadow maps | `jet.js` | Fewer of the calls that are left there | Small |
| 7 | Simplified ship for distant cameras | Ocean | Fewer triangles | Large |
| 8 | Several files with lazy loading where a server exists | Build | Faster start. The single offline file stays | Medium |

Looked at and left alone: the work in JavaScript for one step of the living deck is 0.4 ms (median) here, so fewer allocations there would gain little. Taking a parked tractor out of its batch takes 1 to 10 ms, once for each tractor.

## Measured on I02

At 1280 x 720. Draw calls and triangles come from `renderer.info`: the main and mirrored passes, **without** the shadow pass.

| Case | Draw calls | Triangles |
| --- | ---: | ---: |
| Whole ship | 294 | 1.44 M |
| Deck view | 279 | 1.50 M |
| No aircraft, deck view | 259 | 1.15 M |
| 34 parked aircraft, deck view | 279 | 1.71 M |
| One jet under control | 434 | 1.55 M |

- The parked aircraft are cheap in calls because they are instanced.
- The full F/A-18F file has 196 draw primitives and 28 materials. The plan's budget for it is 80.
- The ship file has 158 primitives and 35 materials. It is drawn again for the reflection.
- The build is 27.3 MB, 15.3 MB gzipped. Embedded models are 18.5 MB before base64.

## Done in I02

- Deck support is a grid built once. Ray tests made the first Launch block for 2.1 s. It now takes 0.06 s on the same machine, and driving needs no ray test.
- Only the tractor that moves leaves the instanced set.
