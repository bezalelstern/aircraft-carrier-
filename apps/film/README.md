# Cinematic mode and film renderer

Use [Shots.json](Shots.json) for the original launch or [Angles.json](Angles.json) for the ten-camera reel. See [camera coverage and integration](Camera-coverage.md).

| Use | Where | Picture |
| --- | --- | --- |
| **Cinematic mode** | In the viewer: **Film** in the rail, or Scene, Cinematic | Live, one picture a frame |
| **Film renderer** | `render.py` | Mean of 10 to 16 pictures a frame, saved in 16 bit |

![The last shot in the viewer](../../Timelapse/Frames/I21.jpg)

## In the viewer

For the optional low sun, per-shot exposure, haze and flare controls, see [Cinematic Golden Hour](Golden-Hour.md).

- **Play the film:** one launch in eight shots, 15 seconds, in a loop. Picture 2.39 to 1. It sets sunset, switches the lamps off, and puts everything back at the end.
- **Film look:** focus, motion blur, haze and glow on every other camera. The gold color comes with the evening. Focus follows the flying aircraft while it is in the picture.
- Keys in the film: space pauses, left and right change the shot, Escape ends. The controls fade after 2.6 seconds.
- Lens quality (Scene, Picture and sound) sets the work: Mobile, High or Cinema.

## Render the film

```
node Ocean/experience.mjs
python3 apps/film/render.py OUT --size 1920x804
python3 apps/film/cut.py OUT film.mp4
```

Needs Python with playwright, numpy and opencv, Chrome (`CHROMIUM`) and ffmpeg. `FILM_GPU=1` uses a graphics card, which is not tested yet.

- `--shots gear,ship` renders only these. `--still ship:36` renders one frame. `--samples 3 --size 320x134` is quick.
- It continues where it stopped. A frame is made again only if its shot, the size, the samples or the viewer changed.
- `Manifest.json` in OUT holds the versions, commit, graphics card, shot list, and for each frame the settings, time and SHA-256.
- `grade.py OUT` changes only the color of finished frames, in seconds.

## A shot

| Field | Meaning |
| --- | --- |
| `mode`, `start`, `frames` | Which flight, its second at the first frame, length at 24 frames a second |
| `space` | What the places refer to. `jet`: metres ahead, up and to starboard of the flying aircraft. `deck`: from the ship's origin, X forward, Y up, Z starboard. `crew:launch director`: from a person's feet |
| `look` | Another space for `to` |
| `eye`, `to`, `mm`, `buzz` | A value, or keys `[[second, value], …]`. `mm` is for a 36 mm wide picture |
| `focus` | `[space, place]`. Without it the lens is sharp at `to` |
| `iris` | Radius of the lens opening in metres. Larger than in a real lens |
| `mount`, `buzz`, `shake` | Camera fixed to the aircraft, its vibration, and the hand of a camera operator |
| `fill`, `sun` | Sky light and sunlight as a share of the viewer's |
| `haze`, `puff`, `wind`, `grade` | Thin haze, haze near the deck, its height, its reach. Exhaust. Color |

| File | Work |
| --- | --- |
| `shots.js` | Places the camera for any second. Used by both |
| `glsl.js` | Haze, hot air and the grade for the graphics card |
| `lens.js` | Live picture: focus, motion blur, glow, grain |
| `offline.js` | Film picture: many lens points and moments |
| `grade.py` | The same grade for saved frames |
| `../experience/panels/film.js` | Buttons, timeline and cuts |

## Checks

- `tests/film.test.mjs`: 360 frames, order of the shots. `tests/film.py`: every shot, cuts, keys, phone, and that everything is back afterwards.
- The same frame rendered in two separate runs: the nose gear shot was identical. The ship shot differed by at most 0.9% in single pixels, so the sea does not repeat exactly.

## Limits

- **Not tested on a real graphics card or phone.** All tests used software rendering, so the frame rate is unknown.
- Haze, exhaust and gold are a look, not a calculation of real air.
- In the viewer, a blurred edge in front of something sharp shows a thin halo, and motion blur treats people as standing still. The renderer has neither.
- F/A-18F cockpits use the C01 seated pair. The pilot helmet is hidden at the cockpit eye position. See [Seated crew](../experience/SEATED.md).
- The film has no sound of its own. In the viewer the deck sounds restart at each cut.

## Crew action through a cut

A shot can direct the action of a person with `cue`. It maps the seconds of the shot's clock to seconds of that person's action, in rows of `[clock, action]`. Two shots that overlap in time then show one action instead of the same reach twice.

```json
{ "id": "fl_gear", "start": 2, "cue": { "launch holdback": [[2, 3.05], [2.6, 3.23], [3.4, 3.9], [4, 4.45]] } }
```

For the launch crew the action is the second of their launch routine. A person in `WALKS` of `apps/experience/posts.js` walks that route, and the action is the second of the walk. A new shot of the same person must start where the shot before it ended. `tests/crewcontact.test.mjs` checks shots 06, 07, 27 and 28.

A key can also name a scene in `SCENES` of the same file: one or two people at a task, with the things in their hands and the vehicle that answers them. The action is the second of the scene.

```json
{ "id": "tugs", "start": 5, "cue": { "tow": [[5, 0], [6.5, 1.5]] } },
{ "id": "blue", "start": 5.8, "cue": { "tow": [[5.8, 1.5], [7.3, 3]] } }
```

| Scene | Shot | Who leads and who answers |
| --- | --- | --- |
| `seam` | 24 | One inspector runs a light along a seam, stops and looks at the partner, who looks back. |
| `wing` | 25 | An ordnance worker looks along the underside of the wing with a hand on its edge, lets go, straightens and looks at the next aircraft. |
| `hose` | 26 | One fuel worker seats the coupling. The partner carries the weight of the hose behind and looks back. |
| `tow` | 29, 30 | The guide signals, the driver of T2 answers, the tractor rolls and stops on the crossed arms. |
| `radio` | 31 | A crash worker presses the ear cup and listens. The next one keeps watching the deck. |
| `edge` | 32 | The lift guard checks the edge and looks at the partner, who nods. |
| `wheel` | 33 | A mechanic turns a wrench twice on the hub of the nose wheel, lets go and reaches for the pouch. |

`apps/experience/scenes.js` plays them and `apps/experience/props.js` draws the hose, coupling, light and wrench. The people are the ones already posted at those places, so nobody appears twice. Tractor T2 is the parked one, moved while the scene plays and sent back to its place by the first shot without it. Seeking to any second gives the same picture as playing to it. `tests/crewteam.test.mjs` checks the hands, hose, tires, boots and cues.

## The landing watch

The eight people of the landing team watch every landing that is played on its own, in the film and in the viewer (Flight, Land). The living deck and the deck story keep their own crews. `WATCH` in `apps/experience/posts.js` says who does what, `apps/experience/watch.js` plays it, and `binoculars` in `props.js` is what the observer holds.

| Moment | What they do |
| --- | --- |
| Approach | The observer has both hands on the glasses, the partner a hand on the ear cup. Both helmets aim at the aircraft. One of the wire crew never looks away from the landing area. |
| It comes past | The helmet leads, the chest follows, each at a rate of their own. The boots turn only after it has gone past. |
| Wire caught (`hit` of the solver) | 0.3 s later the partner looks back to the wires. The observer follows the aircraft. |
| Standing (`stop`) | The glasses come down to the chest, then the partner nods once. About four seconds later everybody is back on watch. |
| Missed wire or wave-off | None of that. The eyes and the glasses stay on the aircraft until it is far away, then back on watch. |

A pose depends only on the second of the flight and on what the solver has said by then (`news` in `watch.js`), so a seek or a replay cannot leave an old answer behind. `tests/crewwatch.test.mjs` checks the three passes, seeks, hands, helmets and boots.

A shot can set the action apart from its flight, as with the scenes above. Before second 0 of the action they are still getting ready. Shot 36 shows that, and shot 37 goes on from there although its flight clock starts again.

```json
{ "id": "paddles", "start": 8, "cue": { "watch": [[8, -1.5], [9.5, 0]] } }
```
