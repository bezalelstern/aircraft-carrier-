# Cinematic mode and film renderer

One shot list, [Shots.json](Shots.json), for two uses. Round I21, 25 December 2026.

| Use | Where | Picture |
| --- | --- | --- |
| **Cinematic mode** | In the viewer: **Film** in the rail, or Scene, Cinematic | Live, one picture a frame |
| **Film renderer** | `render.py` | Mean of 10 to 16 pictures a frame, saved in 16 bit |

![The last shot in the viewer](../../Timelapse/Frames/I21.jpg)

## In the viewer

For the optional low sun, per-shot exposure, haze and flare controls, see [Cinematic Golden Hour](Golden-Hour.md).

- **Play the film:** one launch in eight shots, 15 seconds, in a loop. Picture 2.39 to 1. It sets sunset, switches the lamps off, and puts everything back at the end.
- **Film look:** focus, motion blur, haze and glow on every other camera. The gold color comes with the evening. Focus follows the flying aircraft while it is in the picture.
- **Film look, Same as the film:** that camera also gets the light, color, dark lamps and 2.39 to 1 picture of the film, in the sunset chosen in the Sunset menu. Original is the sunset of the film itself. Natural Gold, Golden Haze and After the Storm keep a share of their own color (`evenings` in `shots.js`), and the menu can be changed while the look is on. Cinematic Golden Hour has its own look and ends this one. Up to 50 m from what the camera turns around it uses the haze and lens of the close shots, from 200 m those of the last shot. The camera stays yours: no shake and no cuts. **Any light** puts time and lamps back. Choosing a time of day by hand ends it too.

![Original, Natural Gold, Golden Haze and After the Storm in the look of the film](../../Previews/I67/Film-Look-Four-Sunsets.jpg)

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
- Cockpits are empty and hands hold nothing. The pilot shot shows empty seats.
- The film has no sound of its own. In the viewer the deck sounds restart at each cut.
