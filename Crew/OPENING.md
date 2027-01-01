# Clips for the opening match and the deck story

All 57 items of the opening list: 63 crew clips with their other side, nine things that move and one tool. They lie in new files. The motion library of the crew, `rig.js`, `team.js` and `gait.js` are not changed, and **no scene loads these files yet**.

| File | Contents |
| --- | --- |
| `Web/Crew-Opening.bin`, `.json` | The clips, packed like `Crew-Motion.bin`: 30 rows a second, 432 bytes a row, 3.3 MB |
| `Web/Opening-Moves.json` | Cables, bars, carts and the hose as tables over time, 0.4 MB |
| `Source/opening.py`, `opening_rig.py` | Key poses of every clip and the solver behind them. `python3 opening.py` writes both clip files again in about 20 seconds. Needs NumPy, SciPy and Pillow |
| `Source/opening_moves.py` | The same for the things that move |
| `Source/opening_preview.py`, `opening_draw.c` | Pictures and films of the packed files, with the real C01 model. No browser |
| `Review/opening/` | One sheet a clip and the measured values |
| `../tests/opening.test.mjs` | Plays every clip through the rig of the viewer |

**Source of the motion:** key poses made for this project after the description of each shot. No capture and no third-party file is in it, so no licence comes with it.

![Six moments from the side of the film, six from its right angle, six against the light](Review/opening/kneelSweep.webp)

## How the movement is made

Hips, chest, head and each arm have their own keys and their own delay: the hips lead, the hand comes last. Boots and knees are nailed to their marks and the legs follow. Gloves are nailed to what they hold. Everything runs through a damped spring, so nothing starts or stops at once.

## Using a clip

`tests/opening.test.mjs` does all of this in about 20 lines and can serve as the pattern for a loader.

1. **Join the libraries.** Put `Crew-Opening.bin` behind `Crew-Motion.bin` and add the frames of the first to every `start`.
2. **Second 0** of the film is `zero` seconds into the clip. Before it lies the way in.
3. **Play with `airborne: true`.** Otherwise the rig pulls kneeling, sitting and running people to the deck in its own way.
4. **`hold: [from, to]`**, in seconds of the film, may repeat as often as needed. Its end meets its start. After it comes the way back.
5. **Loops** have their ways apart: `wayIn` and `wayOut`, each with `start` and `frames`.
6. **`in` and `out`** say how a clip begins and ends: `stand` is close to `wait`, `kneel` is the first pose of `kneelSweep`, `kneelR` its mirror. `walk`, `run` and `gait` need a person in motion, `overlay` is laid on top of any pose and `film` has no way at all.
7. **`path`**, a row of x, z and turn for every frame, or `speed` moves the person. The rows themselves stay in place.
8. **`mirror`** marks the other side. It has no rows: swap left and right, change the sign of y and z of each turn, of x of the hips and of x and turn of the path. `kneelSweepR` is the exception and has rows of its own, because it rises more slowly.
9. **`pair`** names the partner, `gap` the distance, `late` a delay in seconds.

`kneelDown`, `kneelSweep` with a hold of any length and `kneelUp` join without a blend.

## The crew, 1 to 45, 56 and 57

Measured on the model at every frame. **Slide** is how far a boot or a knee on the deck leaves its mark, **deep** how far anything goes into the deck, **short** how far a glove stays from what it holds, all in millimetres. The last column says what was judged by eye.

| No. | Clips | Film | Hold | In and out | Other side | Slide | Deep | Short | By eye, and what to know |
| ---: | --- | ---: | --- | --- | --- | ---: | ---: | ---: | --- |
| 1 | `kneelSweep`, `kneelSweepR` | 0.9 s | 1.0 to 3.0 s | kneel → kneel | yes | 0 | 3 | 0 |  |
| 2 | `kneelThumb`, `kneelThumbSwing` | 1.4 s | 1.5 to 3.5 s | kneel → kneel | yes | 0 | 3 | 0 | forward bend of the body |
| 3 | `lungeThumb` | 0.9 s | 1.0 to 2.6 s | stand → stand | yes | 1 | 1 | 0 | how far the body leans away |
| 4 | `walkInThumb` | 2.2 s | 2.3 to 4.3 s | walk → stand path | yes | 1 | 2 | 0 | moment the head turns |
| 5 | `thumbHip` | 0.6 s | 0.7 to 2.7 s | stand → stand | yes | 1 | 0 | 0 |  |
| 6 | `thumbHigh` | 0.5 s | 0.6 to 2.6 s | stand → stand | yes | 1 | 0 | 0 |  |
| 7 | `thumbOver` | 0.6 s | 0.8 to 2.2 s | stand → stand | yes | 2 | 1 | 0 | push of the wind |
| 8 | `fingerUp` | 0.9 s | 1.0 to 2.6 s | stand → stand | yes | 2 | 1 | 0 |  |
| 9 | `pushLow` | 1.1 s | loop | gait → gait 1.20 m/s | yes | 1 | 0 | 16 | lean of the body |
| 10 | `pushSide`, `pushUpright` | 1.1 s | loop | gait → gait 1.20 m/s | yes | 1 | 1 | 0 | `pushSide` lays the palm on the bomb. `pushUpright` needs a load of about 1.0 m, the bombs of our cart are 0.71 m high |
| 11 | `pullHose` | 0.8 s | 1.3 to 2.7 s | stand → stand path | yes | 4 | 6 | 8 | pull of the hose on the body, which leans back by 17 degrees. A hand stops at most 8 mm short of the hose, the right wrist bends up to 88 degrees |
| 12 | `handset` | 4.0 s | loop | stand → stand | yes | 0 | 1 | 0 | place of the handset at the ear |
| 13 | `handsetCord` | 0.7 s | 0.8 to 2.4 s | stand → stand | yes | 2 | 0 | 0 | the cord itself is not there |
| 14 | `blastSit` | 1.3 s | 1.5 to 2.9 s | kneel → kneel | yes | 1 | 5 | 0 | timing of the two arms |
| 15 | `blastKneel` | 1.3 s | no | kneelR → kneelR | yes | 3 | 2 | 0 |  |
| 16 | `fistsClose` | 0.7 s | 0.8 to 2.4 s | stand → stand | yes | 2 | 1 | 0 | meaning as a signal, see below |
| 17 | `highFiveA`, `highFiveB` | 0.7 s | 0.8 to 2.4 s | stand → stand | yes | 1 | 0 | 0 | 0.90 m apart, face to face |
| 18 | `handPassA`, `handPassB` | 1.2 s | no | stand → stand | yes | 1 | 0 | 0 | 1.04 m apart, face to face |
| 19 | `fistSwing` | 0.7 s | no | stand → stand path | yes | 1 | 1 | 0 |  |
| 20 | `barShoulder` | 1.8 s | 1.9 to 3.7 s | walk → stand path | yes | 2 | 1 | 0 | bar lies on both shoulders behind the neck |
| 21 | `waveSalute` | 1.4 s | no | stand → stand | yes | 1 | 1 | 0 |  |
| 22 | `beckonOne` | 2.0 s | no | stand → stand | yes | 0 | 0 | 0 | meaning as a signal, see below |
| 23 | `pointBeckon`, `pointBeckonW` | 3.2 s | loop | stand → stand | yes | 2 | 1 | 0 | meaning as a signal, see below |
| 24 | `armHigh` | 3.0 s | loop | stand → stand | yes | 2 | 9 | 0 | meaning as a signal, see below |
| 25 | `handsUp`, `handsUpOne` | 4.0 s | loop | stand → stand | yes | 2 | 1 | 0 | meaning as a signal, see below |
| 26 | `dropKneel` | 0.7 s | 0.9 to 2.0 s | run → kneelR path | yes | 21 | 2 | 8 | turn while running. The knee cloth rolls 21 mm on the way back, the knee itself stays |
| 27 | `touchPoint` | 0.5 s | 0.6 to 2.0 s | kneelR → kneelR | yes | 3 | 2 | 0 | `launch` at double speed was tried: it bends forward for 1.1 s and comes from standing, so it does not fit |
| 28 | `squatReach` | 0.6 s | 0.7 to 2.2 s | stand → stand | yes | 2 | 0 | 0 | place of the wheel |
| 29 | `barPull` | 2.2 s | 2.3 to 3.7 s | stand → kneelR path | yes | 23 | 2 | 14 | knee cloth rolls 23 mm on the way back, the knee itself stays |
| 30 | `barFit` | 0.5 s | no | kneelR → kneelR | yes | 3 | 2 | 0 | height of the fitting |
| 31 | `gearHand` | 3.0 s | loop | kneel → kneel | yes | 0 | 3 | 0 | the palm of PR 60 was compared: another height and another arm |
| 32 | `shuttleReach` | 2.3 s | no | walk → walk path | yes | 2 | 1 | 15 | hand ends 15 mm above the shuttle |
| 33 | `leanBar` | 4.0 s | loop | stand → stand | yes | 2 | 3 | 0 |  |
| 34 | `riseWalk` | 0.8 s | no | stand → walk path | yes | 1 | 1 | 0 |  |
| 35 | `runLow` | 0.7 s | loop | gait → gait 4.50 m/s | yes | 0 | 0 | 0 | bent arms and stride, no capture behind it |
| 36 | `walkPoint` | 1.0 s | no | walk → walk path | yes | 1 | 1 | 0 |  |
| 37 | `walkPairA`, `walkPairB` | 1.1 s | loop | gait → gait 1.50 m/s | yes | 1 | 1 | 0 | `walk` was tried: both people would swing in step and overlap at this distance |
| 38 | `stepAcross` | 0.9 s | no | film → film path | film only | 1 | 1 | 0 | legs only |
| 39 | `armIn` | 0.8 s | no | film → film | film only | 0 | 0 | 0 | arm only |
| 40 | `signalLeave` | 1.1 s | no | stand → walk path | yes | 1 | 1 | 0 |  |
| 41 | `watchArms`, `watchVest`, `watchSides`, `followJet` | 6.0 s | loop | stand → stand | yes | 2 | 1 | 0 | three standing versions and a turn of the head to lay on top |
| 42 | `crouchPairA`, `crouchPairB` | 4.0 s | loop | stand → stand | yes | 1 | 3 | 0 | 0.72 m apart, one behind the other |
| 43 | `sitDeckA`, `sitDeckB` | 6.0 s | loop | stand → stand | yes | 2 | 6 | 0 | gloves slide about 20 mm while the person sits down and gets up |
| 44 | `sitConsole` | 1.0 s | no | film → film | film only | 0 | 0 | 0 | desk and seat are stand-ins |
| 45 | `pilotLook`, `pilotGlance` | 1.2 s | no | overlay → overlay | yes | 0 | 0 | 0 | for a seated pilot: only spine, neck and head move |
| 56 | `kneelDown` | 1.2 s | no | stand → kneel | yes | 3 | 3 | 0 |  |
| 57 | `kneelUp` | 1.3 s | no | kneel → stand | yes | 1 | 3 | 0 |  |

## Things that move, 46 to 55

| No. | Name | Kind | Film | What it does |
| ---: | --- | --- | ---: | --- |
| 46 | `wireLift` | line | 0.7 s | The wheel crosses at 0.35 s and presses the cable down, the cable jumps up behind it, the hook takes it at 0.43 s and pulls it out as a flat curve. |
| 47 | `wireCurl` | line | 0.8 s | The end with the fitting lifts 25 cm, turns over and falls back within 0.65 s, over a sharp bend 40 cm behind the end. |
| 48 | `wireWave` | line | 0.8 s | One wave stands almost still and grows to 0.30 m height over 1.5 m, then the tip folds over at 0.6 s. |
| 49 | `wireDrag` | line | 0.9 s | Heavy cable with a connector, pulled across at 6 m/s; it hops up to 5 cm, each piece when it comes over the same rough places. |
| 50 | `wireDrop` | line | 1.0 s | Slack in loops, pulled straight within one frame at 0.2 s, then a line at 15 degrees that sinks to 11 and trembles for a moment. |
| 51 | `barDrop` | body | 1.1 s | The red holdback bar lets go of the nose gear at 0.35 s, falls on the deck, bounces once and lies still. |
| 52 | `toolBar` | model | 1.0 s | A bar of 1 m with a thick end. Which hand holds it, where and at which angle, for `barShoulder`, `shuttleReach` and `runLow`. |
| 53 | `cartRoll` | carts | 4.0 s | Two carts with bombs at 1.2 m/s: way, wheel turn and a load that shakes by 3 mm. |
| 54 | `hoseDrag` | line | 3.8 s | The hose lies flat ahead, rises to the hands in a curve and slides away behind. It goes with the hands, so its length stays. |
| 55 | `barLower` | numbers | 2.2 s | The launch bar comes down by 40 degrees in 0.7 s into the shuttle, then the shuttle creeps 10 cm until it is tight. |

Rows are 30 a second and begin `zero` seconds before the film. `line` has 40 points x, y, z in metres, `body` a place and a turn, `numbers` and `carts` say in `columns` what they hold. Cables and hose keep their length within 1.5 percent. `wireLift` is the exception, because the hook pulls more cable in from the side. The shape of every curve is judged by eye.

## What the viewer needs before the clips can play

- A loader for the second library with the nine points above.
- `rig.js` knows kneeling only by the name `kneel`. The new clips need `airborne: true` or the same rules.
- `runLow` runs at a pace of its own. `gait.js` needs a running gait for it.
- Carts, hose and cables need code that moves the models along the tables, and a way that nobody crosses.
- Signals 8, 16 and 22 to 25 follow the look of the film. They have **not** been checked against P-1211. That has to come first where a pilot or a driver would obey them.
- People for tow, taxi and landing. The deck story has a crew for the launch only.

A good first step is the two checkers at every launch: 56, 1 and 57 in place of the present `thumb`.

## What disturbs the movement that is there today

Measured in `Crew-Motion.bin`, nothing in it was changed.

| What | Now | In the new clips |
| --- | --- | --- |
| **Restless head** in signals such as `come`, `turnL`, `salute`, `thumb` | in its fastest moments (95th percentile) 87 to 95 degrees a second | 20 to 25 in the standing ones |
| **Same body in every signal.** Weight shifts come from one captured person | `turnL` and `turnR` sway by exactly the same 8.4 cm | each clip has its own |
| **Blends instead of steps.** Standing goes over into kneeling within 0.55 s | halfway the toe joint lies 6 cm under the deck, before the rig corrects it | `kneelDown` and `kneelUp`, 1.2 and 1.3 s |

**Proposal, in this order:** first the checkers with 56, 1 and 57. Then a calm version of the head for the signal clips and a different starting moment and side of the sway for each person. Last, new versions of `tension` and `launch` with the solver used here. Each of these is a change to accepted motion and therefore a round of its own.

## Limits

- **Not tested in a browser.** The build machine has none. The pictures and films come from a small renderer of our own, with the real model and the packed files but without the light of the ship
- The joins between the new clips and `wait`, `walk` or `jog` were measured as poses, not watched in the viewer
- The tests run through `rig.js` with one body size. Other heights and widths come from the viewer and move hands by a few centimetres against a fixed object
- Wheel, bar, desk and cart in the films are simple stand-ins with the measures of the models
