# Cinematic mode: performance plan

25 December 2026, 16:40. Measured on round I21, commit 6f5bf1c. **Proposed by Claude, nothing is built.** Tasks: `tasks/p01` to `p07` in the dashboard.

Bezalel's idea: what a camera does not see should not be there, for example the sea. The measurement confirms it, and shows that the sea is not the largest part.

## What was measured

Software rendering, quality medium. Triangles and draw calls are exact. Times on a real graphics card are unknown, and shares of time will differ there.

| Shot | Triangles in the picture | Sea fills at most | Parked aircraft fill at most | Ship parts seen, of 63 |
| --- | ---: | ---: | ---: | ---: |
| 1 Nose wheel | 2.37 M | 3% | 2% | 5 |
| 2 Director | 2.20 M | 3% | 3% | 4 |
| 3 Launch bar | 2.30 M | 2% | 0% | 3 |
| 4 Burner | 2.20 M | 14% | 0% | 1 |
| 5 Pilot | 2.39 M | 47% | 0% | 1 |
| 6 Officer | 2.02 M | 4% | 1% | 2 |
| 7 Launch | 2.26 M | 6% | 2% | 4 |
| 8 The ship | 2.29 M | 32% | 1% | 5 |

On top of every frame come the mirror picture of the sea (0.28 M triangles, 52 to 60 draw calls) and the shadow map (0.79 M triangles, 361 draw calls), because the aircraft moves.

**Findings**

1. **Every shot costs the same**, a wheel as much as the whole ship.
2. **Parked aircraft are the largest part: 0.39 to 0.87 M triangles.** In the pilot shot they take 0.87 M and fill nothing. Detail is chosen by distance and lens only, not by direction. A long lens therefore gives full detail to aircraft beside and behind the camera. People have the same fault, up to 0.40 M.
3. **The sea takes 15 to 38% of the time** (surface and mirror), measured in four shots. In the launch bar shot it takes 26% and fills 2%.
4. **The sea is never quite gone in these eight shots.** A thin line stays at the horizon. A rule "off when it is not seen" would never apply. A cheap sea for thin lines is needed too.

## Steps

| ID | Change | Expected effect | Risk |
| --- | --- | --- | --- |
| P1 | **24 pictures a second.** The film is made for 24, so do not draw 60 | Up to 2.5 times less work on a 60 Hz screen | Slight judder, as in every film on such a screen |
| P2 | **Draw only aircraft and people inside the picture**, and give detail only to them. Also for all normal cameras | Removes about 0.5 to 1.2 M of 2.3 M triangles | Shadows of things outside the picture must stay |
| P3 | **A list of visible things for each shot.** A tool plays every shot, notes what is seen, and saves it. The viewer hides the rest. This is Bezalel's idea for the whole scene | Ship drawn with 5 to 10 parts, not 63. Far fewer draw calls | List has to be made again after a change of ship or shot. A test checks that |
| P4 | **Three seas: none, line, full** (below) | Most of the 15 to 38% in six of eight shots | A jump at a cut |
| P5 | **Shadows only for the shot.** The ship's shadow is drawn once, only moving things again, and the map covers just the picture | Removes most of 0.79 M triangles and 361 calls. **Also sharper: removes the stepped shadows in close-ups** (task M07) | Medium work, several shaders read the map |
| P6 | **Cheaper lens.** Haze and wide blur at a quarter of the pixels. Lower the resolution by itself when frames take too long | Large on weak graphics. Also calms the grainy haze | Soft edges need care |
| P7 | **Prepare all shots before the start**, so that no cut stutters | No pause at the first cut | A second of black before the film |

### The three seas

| Sea | When | What runs |
| --- | --- | --- |
| None | Not one pixel is seen | Nothing: no surface, waves, mirror, spray or foam |
| Line | Thin, far away or out of focus. Shots 1, 2, 3, 6, 7, and 4 to try | A coarse surface with the color and sun path. No mirror, spray or new foam. Waves every third frame |
| Full | The sea is part of the picture. Shots 5 to try, 8 | As today |

- The film decides from the list of P3. A shot can also say it itself in `Shots.json`.
- The full sea starts half a second before its cut, so that waves and foam are ready.
- For free cameras the graphics card can count whether any sea is seen, and the answer comes one or two frames later. If none is seen, mirror and waves stop. The sea comes back at the first pixel.
- The ship keeps moving in the waves in every case. That is computed apart from the picture.

## Order

1. **P1, P2 and P7.** Small, safe, and P2 helps every camera.
2. **Measure on Bezalel's computer.** A button plays the film once and shows the time per frame of each shot. Without it the next choice is a guess.
3. **P3 and P4.** The largest change.
4. **P5**, together with M07.
5. **P6**, if the measurement shows that pixels are the limit.

## Expected result

An estimate, not a measurement: a close-up falls from about 3.4 M triangles in all passes to about 0.5 to 0.8 M, and from about 730 draw calls to under 200. The ship shot stays the heaviest, with perhaps half of today.

The film renderer gains too, because it draws the same scene 10 to 16 times for each frame.

## Done when

- Every shot looks the same with and without the savings: a test compares both pictures.
- No visible jump at a cut.
- The time per frame of each shot is known on a real graphics card. Proposed target: 24 pictures a second on Bezalel's computer in 1920 x 1080.

## Where

P1, P3 and P7 are in `apps/film` and `apps/experience`. P2, P4 and P5 change `Ocean/jets.js`, `Ocean/wing.js`, `Ocean/sea.js`, `Ocean/suncast.js` and `Crew/Web/crew.js`, so no other chat should edit these at the same time. All of it stands on I21, which waits for approval.
