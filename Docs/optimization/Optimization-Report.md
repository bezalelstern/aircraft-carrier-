# Optimization report, round I56

30 December 2026, branch `perf/cheaper-pixels`. Base: PR #53 with main (55bb6e6) merged in. PR #51 is merged in as well.

## 1. Summary

- **Whether 30 frames a second is reached is not known.** This work was done without a graphics card. Everything below is a count or a picture comparison. The times have to come from Bezalel's PC (section 6).
- **The largest find:** the sea was drawn before the ship, and the hangar before the flight deck. A view across the deck worked out the sea, the most expensive part, on 50 to 80% of the picture where nobody sees it, and the ship on 1.2 to 1.9 layers. It explains why a wheel close-up cost as much as the whole ship.
- **Pictures:** 52 fixed views compared with the base. The most that differs in any view is 0.18% of the pixels by more than 16 of 255. The bar was 0.25%. By eye they are the same.
- **A bug that is on main now:** about a second after somebody sits down in the F/A-18F, the shader of the pilot's suit fails and his body disappears. Fixed. It probably is part of the 1.5 to 1.85 s pause at the first launch.
- **Tests:** 25 browser tests and 143 Node tests pass, locally, with software graphics.

### Proven by counting

Pixels worked on, as layers over the whole picture at 960 x 540. 1.00 means every pixel once. Solid parts only, without foam, glass and smoke.

| View | Sea before | after | Ship before | after | Sea, ship and aircraft together |
| --- | ---: | ---: | ---: | ---: | ---: |
| Whole ship | 0.64 | 0.56 | 0.15 | 0.12 | -14% |
| Parked deck | 0.50 | 0.08 | 1.19 | 0.42 | -62% |
| Wheel close-up | 0.68 | 0.04 | 1.82 | 0.71 | -55% |
| Aircraft close-up | 0.73 | 0.09 | 1.57 | 0.55 | -60% |
| Catapult | 0.77 | 0.12 | 1.93 | 0.70 | -65% |
| Bridge | 0.80 | 0.35 | 1.17 | 0.37 | -56% |
| From above | 1.00 | 0.87 | 0.29 | 0.15 | -20% |
| Bow | 0.58 | 0.48 | 0.45 | 0.45 | -6% |

One picture of the living deck, Medium, 960 x 540, all passes, `tests/budget.py` after the kept shadows have settled. "Before" is main at 55bb6e6.

| Moment | Draw calls before | after | In shadow and floodlight maps before | after | Triangles before | after |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Day, before the first launch | 609 | 304 | 455 | 163 | 3.51 M | 1.57 M |
| Night, the same moment | 1,283 | 556 | 1,128 | 414 | 6.68 M | 2.27 M |
| Night, first tows | 1,397 | 664 | 952 | 247 | 7.19 M | 3.11 M |

| Other counts | before | after |
| --- | ---: | ---: |
| Textures on the graphics card, living deck | 787 MB | 667 MB (about half of it from PR #53) |
| Launch camera, triangles in the picture itself | 1.77 M | 0.97 M |
| Draw calls of the reflection, whole ship | 196 | 129 |
| New shaders at the first look into the front seat | 8 | 0 |
| Page size | 53.4 MB | 53.5 MB |

How much of the sea that is still visible runs the expensive code now (before: all of it, for the wake everything behind the ship):

| View | Foam | Bow wave | Wake |
| --- | ---: | ---: | ---: |
| Whole ship, swell | 17% | 8% | 1% |
| Storm, low camera | 51% | 5% | 1% |
| From above | 22% | 13% | 6% |
| Wake camera | 27% | 10% | 20% |

### Still needs Bezalel's PC

Frames a second and milliseconds of every scene, the 30 (film 24) target, the first-use pauses, the load time, the saving of each change, and whether a cheaper sea saves the 5 ms of the checkpoint. **Expect the most in deck and close views** (parked deck, wheel, launch, living deck) **and the least where the sea is really in the picture** (whole ship, storm). If the whole ship still misses 30, a visible trade is left: see section 5.

## 2. Changes, in order

Gain "PC" means that only the benchmark can tell how many milliseconds it is worth.

| # | Change | Files | Counted gain | Commit |
| --- | --- | --- | --- | --- |
| 1 | **PR #53 with main** merged in: shadows of still ship parts kept, flights solved in the worker, a loop that survives errors, the budget test | many | See its own document | 59a33e4 |
| 2 | **Drawing order.** Small things on the deck, then the part of the ship that hides the rest (deck from above, hull from the side), the rest, the sea, the ship's bottom, the sky. The reflection is still drawn first | `Ocean/front.js`, `sea.js`, `carrier.js` | First table. Shader changes in a picture 129 to 147, a small cost for the processor | bfe9d31, f366783 |
| 3 | **Sea shader.** Foam, wake and bow wave only where they show. The reflection of the day sky is left out in the full evening and at night, the ship's shadow in the full storm by day. Reads inside a condition name their own steps: Direct3D otherwise works out both sides, so the conditions that were there already may have saved nothing | `foam.js`, `wake.glsl.js`, `contact.js`, `optics.js`, `shade.js`, `kelvin.js`, `sea.js` | Last table. PC | 6739988 |
| 4 | **Light on ship and aircraft.** The sun's shadow map is not read on sides that face away. Elsewhere 5 reads, and 12 more only where these disagree. The floodlights read their depth maps for the first beam that arrives. No rain drops without rain | `shadowreads.js`, `floods.js`, `wet.js` | 17 reads to 0, 5 or 17. PC | 3d5a71f |
| 5 | **Sky at night** without the day and evening that it replaces | `sky.js` | PC | 85ea6a9 |
| 6 | **Benchmark** names the milliseconds of each part: waves, floodmaps, sunmap, mirror, ship, sea, sky, glass, lens | `passes.js`, `bench/` | A tool | c4c5b96 |
| 7 | **PR #51** merged in: shaders and textures get ready behind the loading screen | `prepare.js` | Its own numbers: pauses of 0.5 to 1.0 s down to 0.1 to 0.18 s | c881499 |
| 8 | **Front seat** built and drawn once while loading. The suit gets the floodlight code once | `flight-suit.js`, `cockpit.js`, `index.js`, `main.js` | 8 new shaders to 0 | 9f93f72 |
| 9 | **Loading:** the driver gets all shaders at once and can use every core. PR #51 waited for four at a time | `prepare.js` | PC | 7945cbb |
| 10 | **Reflection on Medium** only with the ship parts that show in the water | `sea.js`, `quality.js` | 196 to 129 calls | ccd402b |
| 11 | **Shadows of what is parked are kept**, for the sun and the floodlights. A thing leaves the kept map when it moves and joins it after six pictures of rest | `still.js`, `suncast.js`, `floods.js`, `jets.js`, `wing.js` | Second table. The picture in which something joins or leaves costs one full redraw: 2 of 120 pictures in the living deck | 32fec17 |
| 12 | **Moving aircraft** cast parts that never move against each other as one shape | `caster.js`, `jet.js`, `airwing.js` | Second table | 6195a34, corrected in 1d871f6 |
| 13 | **Four nearly plain textures** at half size | `carrier.js` | 50 MB | aab9890 |
| 14 | **Every camera** leaves out aircraft and people outside the picture. Only the pilot's view did | `index.js` | Launch 1.77 M to 0.97 M triangles | 32109df |

## 3. Quality trades

None is visible by eye in the 52 views. Left is before, right is after.

| Trade | What it changes | Why it is worth it |
| --- | --- | --- |
| Foam below 0.019 and churn below 0.001 is dropped | The foam cap only starts far above this. The churn changes a dark pixel by about one step of 255 | Leaves out the longest part of the shader on most of the sea |
| Foam and wake textures are a little sharper far away | Largest in the wake view, 0.16% of the pixels | Allows the card to skip them |
| The bow wave ends 65 m beside and 23 m behind the ship | Crests under 3 mm | Leaves out five texture reads |
| Sun shadow with 5 reads where they agree | A thing thinner than the gap between the reads could lose part of its edge. Not seen in the pictures | 12 reads less on most of the ship |
| Rain drops start at wetness 0.08 | Under it they turned the surface by less than half a degree | Two reads less in good weather |
| The light shape of parked aircraft casts in the floodlight maps, as it does for the sun | Small spots on aircraft near an amber lamp, at most 0.18% | Fewer triangles at night |
| Wear_Island, Paint_BaseColor, HullPlate_ORM and E2D_Dome_Tail_Gear_Normal at half size | At most 0.07% of a texture's own pixels change by more than 16 of 255 | 50 MB |

| View | Pixels over 16 of 255 | RMS | Largest |
| --- | ---: | ---: | ---: |
| MH60-night | 0.177% | 1.15 | 138 |
| wake-day | 0.159% | 1.22 | 106 |
| markings-night | 0.119% | 1.04 | 101 |
| trail-sunset | 0.106% | 1.20 | 79 |
| stern-sunset | 0.088% | 0.71 | 58 |
| wheel-day | 0.059% | 0.60 | 47 |
| markings-sunset | 0.058% | 0.44 | 43 |
| wake-night | 0.057% | 0.68 | 59 |
| deck-night | 0.056% | 0.71 | 96 |
| MH60-sunset | 0.055% | 0.56 | 60 |
| deck-storm-night | 0.049% | 0.62 | 93 |
| markings-storm | 0.048% | 0.42 | 38 |
| the other 40 views | at most 0.037% | at most 0.96 | at most 101 |

![Sunset](pictures/ship-sunset.jpg)
![Storm](pictures/ship-storm.jpg)
![Deck by day](pictures/deck-day.jpg)
![Deck at night](pictures/deck-night.jpg)
![Wheel](pictures/wheel-sunset.jpg)
![F/A-18F](pictures/F18-day.jpg)
![MH-60 at night, the largest difference](pictures/MH60-night.jpg)
![E-2D](pictures/E2D-sunset.jpg)
![Wake](pictures/wake-day.jpg)
![Markings at night](pictures/markings-night.jpg)

The comparison is against the base, which contains PR #53. PR #53 has its own small differences from main, at most 0.25% by its own document.

## 4. Tried and rejected, or left out on purpose

**Tried**

| Idea | Reason |
| --- | --- |
| Drawing order by exact distance | 408 shader changes in a picture against 147, and it hid no more |
| Hull, island and platforms only in the reflection of Medium | The stern lost its fittings: 0.69% of the pixels |
| Leaving parked aircraft out of the floodlight maps | Their shadows on the deck disappeared at night: 1.8 to 2.9% |
| Joining all fixed-looking meshes of a moving aircraft for its shadow | Flaps, rudders, doors and loads would cast from their rest place. The safe version saves less |

**Not tried, with the reason**

| Idea | Reason |
| --- | --- |
| KTX2 with UASTC | About 100 million texels become roughly 140 MB before packing, in a page of 53 MB. That is an estimate. It breaks the rule that loading must not get slower, and saves memory more than time. It fits a build of several files |
| Merging the ship's static meshes by material | Fewer calls, but parts outside the picture could no longer be left out, and the order of change 2 needs them apart. The processor was not the limit |
| Separate shaders for day and night | Every scene of the benchmark starts at sunset or at night, where the floodlights burn. Changing shaders at dusk would bring new pauses. Worth measuring if `ship` stays the largest part by day |
| Reflection every second picture | Still pictures cannot judge it. At 15 to 20 frames a second it would lag visibly |
| Switching the sea off where none is seen | The film plan found that a thin line of sea is nearly always there. With the new order hidden sea costs little |
| Fast Fourier step of the waves at a lower rate | The waves move in every picture. The part `waves` in the benchmark shows whether it is worth it |
| Film drawn at 24 pictures a second | Changes nothing while the PC draws 13 |

**Not done:** a simplified ship for distant cameras, a build of several files with lazy loading, three.js after r180 (`shadowreads.js` changes two of its shader parts and stops with a clear error if they are different), cheaper antialiasing, half-size transparent effects. They need times from the PC first.

**Night in PR #53, "5% slower":** no cause found in the code. A still night picture makes the same draws with it and without it: 311 calls and 2.16 M triangles on the screen, 156 in the reflection. It keeps two more maps in memory at night. The single run in its own document says 13.7 against 13.8. The new per-part times will show whether it is real.

## 5. What is left, ranked

1. **Run the benchmark** (section 6) and read `passes`. The next step depends on it.
2. **If `sea` is still large in the whole ship and storm views:** a cheaper far sea. This is the visible trade that is left.
3. **Antialiasing.** Four samples for each pixel at 1920 x 1080 are heavy for a card that shares its memory. The report has a button "Test without antialiasing". If it saves 5 ms or more, a cheaper method is the next thing to build.
4. **Lens.** The benchmark uses Cinema on Medium, which reads the picture 13 times for each pixel. `lens` shows its cost.
5. Smaller steps when a parked thing joins the kept shadows, so that this picture costs less.

**Decisions for Bezalel**

- **Automatic resolution.** Today it lowers the picture to 70% as soon as a picture takes longer than 27 ms, so it aims well above 30 frames a second. Aiming at 30 with a floor of 75% would be sharper but less smooth on phones and faster computers. Not changed. The numbers are in `Ocean/sharpness.js`: 27 and 18 ms, the goal of 20 ms, and `FLOOR`.
- **Merging.** This branch contains #53 and #51, so one approval covers all three.
- **Round.** I56 is claimed after I51. The open PRs claim I53 and I55, so the parent may have to change. The Timelapse checkpoint, `config/versions.json` and a phone test are left to Bezalel's agent.

## 6. Measure it again

On Bezalel's PC, before and after:

1. Build main and this branch: `npm ci --prefix Ocean`, then `node Ocean/experience.mjs`. Keep both `Ocean/dist/Ford-Experience.html` under different names.
2. Charger in, other programs closed, browser window full screen.
3. Open the first page with `?bench` at the end of the address. Wait about 4 minutes and press **Copy report**. Do it twice, then the same with the other page. Start with main once and with the branch once, because the PC gets warm.
4. On the new page also press **Test without antialiasing**.
5. Compare `fps`, `gpu`, `cpu` and `loadSeconds`. Under about 7% a difference is not proven. The new page also has `passes`.
6. By hand: open the page normally, start a launch, look out of the cockpit and down at the pilot for some seconds. There should be no pause, and his body has to stay.

The pictures, on any computer:

```sh
CHROMIUM=/path/to/chrome python3 tests/pictures.py draw OLD.html before
CHROMIUM=/path/to/chrome python3 tests/pictures.py draw NEW.html after
python3 tests/pictures.py compare before after sheet.png
```

Run at most two browser tests at a time on a computer with 8 GB. With three, pictures lose their textures or the browser stops.
