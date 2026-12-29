# Performance benchmark environment: plan

27 December 2026. Written against `main` 22d8656 (viewer I23). **Stage 1 is built** (round I25, branch `feature/benchmark`, pull request 26), not merged. Stages 2 to 4 are proposals. Tested with software graphics only: **no times from a real graphics card yet**. Reference: `apps/experience/BENCHMARK.md` in the repo.

Built differently from the plan below: the simulation follows the real clock instead of a fixed step, so every run covers the same seconds of the scene. The report records the viewer versions, not the commit. The run has 16 measurements and takes about four minutes.

## First results on a real graphics card (27 December 2026)

Viewer I25 on Bezalel's computer: Intel UHD Graphics (Direct3D11), 16 cores, inside the Claude desktop app, 1920 x 1080. This replaces "no times from a real graphics card yet" above. One run; drift between the first scenario and its repeat was 0.

| Quality | Frames a second | Median frame |
| --- | --- | --- |
| Medium | 14 to 22 (film 13.9) | 50 to 67 ms |
| Light | 20 to 25 | 33 to 50 ms |
| High | 15 to 17 | 50 to 66 ms |

Only the whole ship on Light meets the proposed target.

- The graphics card is the limit: median GPU time 36 to 66 ms, JavaScript 14 to 24 ms.
- Inference, not yet tested: pixel work dominates. The nose wheel (1.9 M triangles, 159 calls) takes 44 ms of GPU time, the launch (5.5 M, 1094 calls) also 44 ms. The next step is the "half resolution" switch.
- Single frames up to 233 ms in launch and landing. Cause unknown.

**Stage 2 is built, untested** (same branch, commit d3147f1): the **Find the limit** button. The deck, launch and night run as they are and then without one thing each: three quarters of the pixels, lens effects, sea reflection, sun shadows, aircraft and people. It reports the graphics card time saved. The "simulation paused" switch was left out, since JavaScript is not the limit.

**Find the limit, first results** (same computer, one run, no errors). Median graphics card milliseconds:

| Taken away | Deck | Launch | Night |
| --- | --- | --- | --- |
| Nothing | 50.4 | 59.8 | 57.8 |
| Three quarters of the pixels | 28.3 | 34.0 | 28.9 |
| Lens effects | 55.2 | 55.7 | 57.8 |
| Sea reflection | 55.9 | 56.4 | 57.9 |
| Sun shadows | 51.2 | 52.4 | 53.2 |
| Aircraft and people | 45.4 | 55.8 | 46.2 |

Pixel work is the limit (this confirms the inference above): at 960 x 540 all three reach about 30 frames a second. Lens and reflection show no gain beyond the run-to-run noise of about 5 ms. Next candidates to measure: antialiasing (MSAA), the sea and sky shaders, the ship's materials and lights. The automatic resolution in `Ocean/sharpness.js` already lowers to 0.7 on Medium in normal use.

**Full experiments** replaced the Find the limit button (commit 179bf74, built, untested): 24 runs for each of deck, launch and night, listed in `apps/experience/BENCHMARK.md`, plus an optional reload run without antialiasing.

**Full experiments, first results** (one run, 72 runs, no errors; antialiasing on). Graphics card milliseconds saved against about 55 to 58 ms as it is. Repeating a scene as it is moved by up to 3 ms.

| Change | Deck | Launch | Night |
| --- | --- | --- | --- |
| Width and height 75% / 66% / 50% | 15 / 20 / 27 | 13 / 19 / 26 | 16 / 21 / 28 |
| Sea hidden | 17 | 17 | 21 |
| Simple materials, no textures | 20 | 15 | 20 |
| Unlit materials, no textures | 25 | 18 | 24 |
| Ship hidden | 20 | 27 | 20 |
| Aircraft hidden | 13 | 9 | 12 |
| Light quality | 12 | 8 | 12 |
| Sun shadows off | 4 | 8 | 3 |
| 75% size, no sun shadows, simple materials | 33 | 30 | 33 |

No clear gain: lens, sea reflection, sky, anisotropic filtering, hard-edged shadows, surrounding light. Not comparable: "no people" and "time stands still" in the launch (the draw call count changed).

So the two targets are the **sea shader** and the **ship and aircraft materials**. The savings overlap and do not add up.

## I44 against pull request 53 (29 December 2026)

Same computer, 1920 x 1080, medium quality, one run of each build, the new one first. Pull request 53 keeps the shadow of the still ship parts and draws only what moves again.

| Scene | Frames a second | Graphics card, ms | JavaScript, ms | Draw calls |
| --- | --- | --- | --- | --- |
| Living deck | 14.8 to 16.9 | 59.4 to 48.4 | 26.2 to 19.1 | 1,383 to 844 |
| Launch | 15.1 to 16.8 | 56.4 to 51.1 | 24.7 to 17.8 | 1,177 to 635 |
| Landing | 12.3 to 12.8 | 80.7 to 75.9 | 22.7 to 20.4 | 1,341 to 802 |
| Film | 11.7 to 11.8 | 79.8 to 79.7 | 17.5 to 16.7 | 770 to 546 |

Still scenes did not change beyond the noise of up to 7%. The target of 30 frames a second is still far away on this computer. The next targets stay the sea and the materials.

## Goal

Answer three questions with numbers:

1. How fast is the viewer on Bezalel's computer (strong CPU, integrated Intel graphics)?
2. What limits a slow view: pixels, triangles, draw calls, or JavaScript?
3. Did a new round make it slower?

## Two tiers

| Tier | Where | Measures | When |
| --- | --- | --- | --- |
| **Timing** | Bezalel's computer. A rented GPU later, with its own baseline | Frame times | On demand, and before approving a round that touches rendering |
| **Counters** | Cloud and GitHub checks (no graphics card) | Triangles, draw calls, textures per program, programs, build size | Every pull request |

Times from software rendering are never compared or stored as performance.

## Test mode `?bench`

`?qa` cannot be used for timing: it stops the drawing loop, keeps the drawing buffer and fixes the pixel ratio from the address. `?bench` is a separate mode:

- The real `requestAnimationFrame` loop runs.
- Fixed render size of 1920 x 1080 and pixel ratio 1. The automatic resolution in `Ocean/sharpness.js` is off.
- Fixed random seed (as in `apps/film/render.py`) and fixed simulation step, so every run draws the same pictures.
- Saved quality choices are neither read nor written.
- `renderer.info.autoReset = false`, reset once per frame, so that counters include every pass.

## Scenarios

| ID | Scenario | Stresses |
| --- | --- | --- |
| B1 | Whole ship, golden camera | Ship, sea |
| B2 | Flight deck, 34 parked aircraft | Instances, people |
| B3 | Close-up of a nose wheel | Cost of things outside the picture |
| B4 | Launch with afterburner | Moving parts, shadows |
| B5 | Landing approach | Sea, wake, distance changes |
| B6 | Living deck at work | JavaScript and the handler worker |
| B7 | Night, all lights | Pixel work |
| B8 | Storm | Sea, spray, rain |
| B9 | The film, all eight shots | Lens effects, cuts |

Each runs 3 s of warm-up and 10 s of measurement. All run on Medium. B1, B2 and B4 also run on Light and High. That is 15 runs, a little over 3 minutes plus loading. B1 is repeated at the end: a gap above 10% means the computer heated up or was busy.

## What is recorded

- Frame time: median, 95th and 99th percentile, and frames over 100 ms
- JavaScript time of each frame
- Graphics card time, through `EXT_disjoint_timer_query_webgl2` where the browser offers it
- Triangles and draw calls
- Load time until the first picture, and JavaScript memory
- Graphics card name, browser, screen, quality, commit and versions

A run on software graphics is marked invalid.

The screen limits the loop to its refresh rate, so a fast scene reads as 60. JavaScript and graphics card time show the margin that is left.

## Bottleneck switches

For any scenario below target, repeat it with one change at a time:

| Switch | A large gain means |
| --- | --- |
| Half resolution | Pixels are the limit |
| Sea mirror off | The reflection pass |
| Shadows off | The shadow pass |
| Parked aircraft and people off | Triangles |
| Lens off | Post effects |
| Simulation paused | JavaScript |

## Proposed targets (Bezalel to decide)

Medium quality, 1920 x 1080, on Bezalel's computer:

| Use | Median | 95th percentile |
| --- | --- | --- |
| Interactive viewer | 33 ms (30 a second) | 50 ms |
| Film mode | 41.7 ms (24 a second) | 50 ms |

## How it is run

- **Stage 1:** a **Benchmark** button under Scene, Quality. It plays all scenarios and shows a table, with **Copy report** (JSON). Nothing to install.
- Before a run: charger connected, power saving off, other heavy programs and tabs closed, hardware acceleration on.

## Stages

| Stage | Result | Done when |
| --- | --- | --- |
| 1 | `?bench`, scenarios, button and report | Two runs on Bezalel's computer differ by less than 10% |
| 2 | Bottleneck switches | The limit of each slow scenario is named |
| 3 | Counter budgets in `tests/bench.py` and the GitHub checks | A round that adds more than 10% triangles or draw calls fails |
| 4 | History and old against new in the dashboard | A review shows both reports |

Stage 3 takes its budgets from the current `main`. Stage 1 also gives the baseline for `claude/film-performance-plan.md` (step 2, measure before P3 to P6).

## Where

New: `apps/experience/bench/`. Small changes in `Ocean/main.js` (flag, fixed size, counters) and one button in the panel. Claim a round ID first.
