# Film camera

Renders film shots of the flight deck viewer frame by frame, with focus, motion blur, haze and a gold grade. A look test of 25 December 2026, no Timelapse round: the models do not change.

```
node Ocean/experience.mjs
python3 apps/film/render.py OUT --shots signal,gear,stroke
python3 apps/film/cut.py OUT film.mp4
```

Needs Python with playwright, numpy and opencv, Chrome (`CHROMIUM`) and ffmpeg. `--still 2.3 --samples 4 --size 640x268` draws one quick picture.

| File | Work |
| --- | --- |
| `Shots.json` | The shot list: flight, seconds, camera, lens, focus, haze |
| `film.js` | Runs in the page opened with `?qa`. Averages 10 to 16 pictures into one frame, each through another point of the lens and at another moment of the open shutter |
| `grade.py` | Contrast, gold color, glow, grain. `python3 apps/film/grade.py OUT` grades finished pictures again in seconds |
| `render.py` | Opens the page and saves 16 bit pictures and graded JPEG files. Continues where it stopped |
| `cut.py` | Joins the shots |

## A shot

- `space`: what the camera places refer to. `jet` is metres ahead, up and to starboard of the flying aircraft. `deck` is the ship's origin, X forward, Y up, Z starboard. `crew:launch director` is a person's feet.
- `eye`, `to`, `fov`, `focus` take a value, or keys `[[second, value], …]`. Without `focus`, the lens is sharp at `to`.
- `iris`: radius of the lens opening in metres. Larger than a real lens, for a stronger blur.
- `fill` and `sun`: sky light and sunlight on the ship, as a share of the viewer's.
- `haze`: thin haze, haze near the deck, its height, its reach in metres. `puff`: exhaust between two places.

## Limits

- The haze and exhaust are a look, not a calculation of real air.
- The sea stands still while the shutter is open, and its spray is not blurred along its way.
- Time: 18 to 21 s for a frame of 1280 x 536 with 10 pictures, on two processor cores without a graphics card. Not tried on a real graphics card.
- No sound yet.
