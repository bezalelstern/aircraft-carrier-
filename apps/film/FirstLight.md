# First Light

One catapult 2 launch, cut from 20 angles. The reel runs 1,284 frames (53.5 s at 24 fps). The first three views establish the ship. The next ten move from the launch director to the gear inspection, pilots, exhausts and officer. Seven overlapping views show acceleration, clearance and the carrier receding between the tails. Simulation seconds intentionally repeat across cuts. The player uses contiguous editorial frames for the strip and the output.

## Live playback

Build from the repository root with Node 22+.

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
```

Open Ocean/dist/Ford-Experience.html and choose **Scene → Cinematic → Play First Light**. The reel enables Golden Hour, using the viewer's sun height and EV. For the reference look use 3.5 degrees, 0 EV and a calm sea. Use the arrows to change shots, Space to pause and Escape to exit. The original eight-shot film and the ten-camera study are still separate controls.

## Offline capture

Use the dependencies in README.md. Set CHROMIUM to the local browser executable. Use a separate output directory per reel and lighting setup.

```sh
python apps/film/render.py proof --first-light --size 960x402 --samples 3 --still fl_under:24 --still fl_canopy:36 --still fl_fire:30 --still fl_side:30
python apps/film/render.py final --first-light --size 2560x1072 --samples 16 --elevation 3.5 --ev 0
python apps/film/cut.py final First-Light.mp4
```

Wait for 1284 of 1284 frames before cutting. The cut is picture only. The renderer resumes when called again with the same inputs. Rebuild after editing FirstLight.json. The offline manifest stores the resolved Golden Hour settings per shot. The renderer uses distinct shot IDs to avoid collisions with the other two reels. No changes to loading or gameplay are required.
