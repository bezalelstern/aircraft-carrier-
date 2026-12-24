# Deck crew, round C01

![Team of 12 in the viewer](Preview.jpg)

One sailor in flight deck clothing, with six motions, seven jersey colours and three detail levels. The crew is not on the ship yet. Plan: `claude/deck-crew-plan.md` in the claude.ai project.

Build the viewer with `node Crew/build.mjs` (after `npm ci` in `Ocean`). It writes `Crew/dist/Deck-Crew.html`, one offline file.

## Files

| Path | Contents |
| --- | --- |
| `Web/crew.js` | Draws any number of people, one draw call per detail level. Poses are read on the graphics card from a texture |
| `Web/Crew-C01-web.glb` | Three detail levels: 7,727, 2,100 and 420 triangles. 53 bones |
| `Web/Crew-C01-*.webp` | Colour, relief, surface and tint maps |
| `Web/Crew-Motion.bin`, `.json` | Bone matrices of all motions at 30 frames per second, 1.1 MB |
| `Viewer/` | The test page |
| `Source/` | The whole build, in the order below |

## Using it

```js
const crew = createCrew({ model, motion, info, color, normal, surface, tint }, 64)
const p = crew.add({ x, y, z, heading, jersey: 'yellow' })
p.clip = 'walk'; p.time = seconds; p.yaw = 0.4          // yaw and pitch turn the head
crew.update(time, camera, drawnHeight)                  // once per frame
```

`clipB`, `timeB` and `mix` blend into a second motion. The caller sets the clip times, so rewinding or stepping shows the same picture. Walking pace is `info.clips.walk.speed` times the time rate and the size of the person. People face +Z and stand on y 0.

## Motions

| Clip | Source |
| --- | --- |
| `idle`, `walk`, `kneel`, `brace` | Universal Animation Library by Quaternius, free edition, CC0. The gaze of `idle` and `walk` is raised |
| `direct` | Carnegie Mellon capture 14_25, "direct traffic", from 13.4 s |
| `come` | Arms written for this project, over the idle clip. Meant as the "come ahead" signal |

`direct` is civilian traffic direction, not a Navy signal. `come` follows a general description and has not been compared with reference video.

## Rebuild

Needs `bpy` 5.3, SciPy, the MPFB add-on and the two motion libraries.

```sh
BLENDER_USER_RESOURCES=DIR python3 body.py body.blend
python3 garments.py body.blend garments.blend      # cloth simulation, about 5 minutes
python3 outfit.py garments.blend outfit.blend
python3 atlas.py outfit.blend OUT
python3 levels.py OUT
python3 paint.py OUT
python3 motion.py OUT AnimationLibrary_Godot_Standard.gltf CMU_DIR
```

## Credits

- Body, skeleton and skin weights: MakeHuman and MPFB assets, CC0
- Motions: Quaternius, CC0
- Capture: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217, BVH conversion by Bruce Hahne
- Clothing and helmet shapes were modeled for this project after DVIDS photos 8710278, 9455136 and 8710280. No photo is used as a texture

## Limits

- One body and one face. People differ in height, width, skin tone, pace and colour
- No wands, tools, radios or lettering yet
- Trousers are blue. Sizes of patches and pockets are judged by eye
- The hands of `direct` keep the wrist of the idle clip, because the capture has no usable wrists
- Checked in software WebGL on a desktop and a phone-sized window. **Not tested** on a real graphics card or phone
- No Timelapse checkpoint: parts built alone are recorded when they join the ship
