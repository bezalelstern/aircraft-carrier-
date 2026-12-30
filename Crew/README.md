# Deck crew, round C03

![Team of 12 in the viewer](Preview.jpg)

One sailor in flight deck clothing, with 24 motion clips, seven jersey colours and three detail levels. The crew works on deck in the [integrated viewer](../apps/experience/README.md#people-on-deck) since I10. Plan: `claude/deck-crew-plan.md` in the claude.ai project.

Build the viewer with `node Crew/build.mjs` (after `npm ci` in `Ocean`). It writes `Crew/dist/Deck-Crew.html`, one offline file.

## Files

| Path | Contents |
| --- | --- |
| `Web/crew.js` | Draws any number of people, one draw call per detail level |
| `Web/rig.js` | The skeleton. Blends motions joint by joint on the processor, keeps feet in place and turns the head. 60 people take about 0.8 ms on the build machine |
| `Web/gait.js` | Plans a walk or run from one place to another, footprint by footprint, with start, turns and stop |
| `Web/Crew-C01-web.glb` | Three detail levels: 18,694, 4,599 and 640 triangles. 53 bones. The second texture channel numbers the equipment |
| `Web/Crew-C01-*.webp` | Colour, relief, surface and tint maps |
| `Web/Crew-Motion.bin`, `.json` | Turn of every bone against its parent at 30 frames per second, 1.5 MB |
| `Web/secondary.js` | Wind, jet exhaust and loose straps, as plain functions of time and place |
| `Web/Crew-Straps.bin` | How the straps trail and clear the clothes in every frame of the motions, 98 KB, from `Source/straps.mjs` |
| `Viewer/` | The test page |
| `Source/` | The whole build, in the order below |

## Using it

```js
const crew = createCrew({ model, motion, info, color, normal, surface, tint }, 64)
const p = crew.add({ x, y, z, heading, jersey: 'yellow' })
p.clip = 'walk'; p.time = seconds; p.yaw = 0.4          // yaw and pitch turn the head
crew.update(time, camera, drawnHeight)                  // once per frame
```

`crew.cast(renderer, camera, sun, opacity)` draws flat shadows on y 0 with one more draw call. Call it after `update`.

`clipB`, `timeB` and `mix` blend into a second motion, `over`, `overTime` and `overMix` lay a walk on top.

```js
const plan = planWalk(crew.rig, { from, to, gait: 'walk', size: p, before: { clip: 'wait', time: 0 }, after: { clip: 'arms', time: 0 } })
plan.pose(p, seconds, clipTimeBefore, clipTimeAfter)    // place, direction, motion and both feet
```

 The caller sets the clip times, so rewinding or stepping shows the same picture. Walking pace is `info.clips.walk.speed` times the time rate and the size of the person. People face +Z and stand on y 0.

## Differences between people

`crew.add` takes every difference from the seed: height, width, shoulders, waist, skin tone, pace, dirt in the folds, neck gaiter, black or tan gloves, black or navy trousers, dark jacket under the coat, and clear, amber or dark goggles. Behind clear goggles the eyes are painted, not modeled. Equipment follows the job: radio and microphone for yellow shirts, tie-down chain for blue and brown, tool pouch, torch. `gear` sets it by hand, with the bits in `GEAR`. `label` puts lettering on the back of the coat, from `LABELS`. `wands: true` gives two wands, one extra draw call for everybody. `crew.glow.value` lights them.

## Motions

| Clip | Source |
| --- | --- |
| `idle`, `talk`, `kneel`, `brace` | Universal Animation Library by Quaternius, free edition, CC0. The gaze is raised |
| `wait`, `wait2`, `shift` | Carnegie Mellon captures 111_28, 113_21 and 40_10. The feet are held still and the legs follow |
| `walk`, `jog` | Captures 07_01 and 16_35, one stride pair in place. `speed` is the measured pace: 1.45 and 2.84 m/s |
| `come`, `turnL`, `turnR`, `stop`, `tension`, `launch` | Key poses in `Source/signals.py`, with arcs, follow-through and the weight shifts of a captured person, from the wording of Navy training text P-1211 |
| `comeW`, `turnLW`, `turnRW` | The same with closed hands, for wands |
| `tensionR`, `launchR` | Mirrored, for a crew on the other side of the catapult |
| `thumb`, `salute`, `arms`, `hips` | Key poses, by eye |

The arm positions follow the text of P-1211 ([director signals](https://navyflightmanuals.tpub.com/P-1211/Deck-Personnel-Signals-To-Pilot-51.htm), [catapult procedures](https://navyflightmanuals.tpub.com/P-1211/Catapult-Procedures-55.htm)). Speed and body movement are judged by eye. The launch point uses video-derived wrist elevation. `turnL` means the pilot turns left. In `launch` the bow is on the person's left, and the hand touches the deck about 3 s into the clip.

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
- Captures: mocap.cs.cmu.edu, created with funding from NSF EIA-0196217, BVH conversion by Bruce Hahne
- Launch point elevation adapted from the supplied MediaPipe capture of [Shooter | NAVY Aircraft Carrier](https://www.youtube.com/watch?v=n19cyFoyow8). See [capture measurements](Review/crew-24/README.md#pass-23--launch-and-recovery).
- Clothing and helmet shapes were modeled for this project after DVIDS photos 8710278, 9455136 and 8710280. No photo is used as a texture

## Limits

- One body and one face, partly hidden by the gaiter
- No chocks or loose tools in the hands. Which job carries which equipment is an estimate
- The coat lettering is plausible, not copied from a photo. Sizes of patches and pockets are judged by eye
- Trousers are black on most photos of the Ford used here, navy blue on some
- Night light in the viewer is only for judging the wands. It is not the lighting of the ship
- Checked in software WebGL on a desktop and a phone-sized window. **Not tested** on a real graphics card or phone
- No Timelapse checkpoint: parts built alone are recorded when they join the ship

## Crew close-up review handoff

For the cumulative crew improvements and footage/contact checks, see [Crew pass 21 integration handoff](Review/crew-21/README.md). That document records the exact baseline, concurrent-branch reconciliation, QA commands, viewer and photos. The review pass number is independent of the project's official integration round IDs.


## Motion finishing

After `motion.py`, run the offline finishing pass once on the original motion rows with NumPy and SciPy. To reproduce the shipped animation from the repository root use the original C01 motion library at the base commit.

```sh
git show defe8870afa9e82cea51f136ac5fcffb7cd4639f:Crew/Web/Crew-Motion.bin > /tmp/Crew-original.bin
python3 Crew/Source/refine.py /tmp/Crew-original.bin Crew/Web/Crew-Motion.bin
```

The [local crew review](Review/crew-24/README.md) covers the visual changes and contact measurements. The clip names, timing, skeleton and packed format stay the same.

### I53 launch stance

The runtime solver in `Web/rig.js` plants the lead boot before lifting the trailing heel in `launch` and `launchR`. The rear knee follows an arc down to the deck. Its final height accounts for the thickness of the C01 trousers as the torso rises to point. As the officer stands up, the rear boot turns together with the knee above it, so the shin does not twist, and lands before the lead boot steps back. The hold on the footprints fades in and out, so the hips do not jump at either end. The release cue remains at 3.35 seconds in the clip.

Run `node --test tests/crew.test.mjs` from the repository root after changing the stance or mesh. The launch test measures both sides at 60 Hz, including horizontal ankle drift, rear knee movement, trouser clearance and sole and glove contact.

### I59 contact pass

- **Hands:** `rig.js` can hold something. `p.touch` gives a hand a place, a normal and the direction of the fingers. The palm comes down flat and the fingers close last. `p.free` rests the other hand on the thigh. `wheelGrip` in `Web/team.js` times both for the holdback technician at the nose wheel, second by second of the `kneel` clip.
- **Boots:** the stiff boot of C01 used to slide back by up to 5 cm while its heel came up in a walk. `plantToes` in `rig.js` measures that slide once and takes it out of the step.
- **Officer:** in `launch` and `launchR` the hips pass over the lead boot on the way down, and the rear knee settles without a stop.

Run `node --test tests/crewcontact.test.mjs` after changing any of these.

### I60 teamwork

- **Two hands, any order:** `p.hands` is a list of holds, applied after the boots are on the deck. Each one gives the hand, the place, the normal, the fingers and how far it has arrived (`go`). `on: 'head'` or `on: 'pelvis'` ties the place to the body, for the ear cup and the pouch.
- **Closed hand:** a hold with `bar` wraps the fingers around a handle, using the fist of the marshal's batons. `rig.palmAt` returns where the palm or the bar ended up, for the tests.
- **Short steps:** `planSteps` in `Web/gait.js` moves a standing person a step or two to the side while the body faces something else. A boot lifts before it moves and does not slide.

Run `node --test tests/crewteam.test.mjs` after changing any of these.

### I63 secondary motion

The clothes of the near and middle level answer a wind that everybody shares, the exhaust of the jet, and their own movement. Nothing is simulated from frame to frame, so a jump gives the same picture as playing.

- **Wind:** `breeze` in `Web/secondary.js` gives the wind at a place and a second: one direction for the deck, gusts that run aft and reach people in turn, and small differences between people. Set it as `p.air = { x, z, shake }`, in the axes of the group. In the shader (`billow` in `Web/crew.js`) cloth away from the wind fills outwards, never into the body. The loose edge of the vest and the trousers move about 3 cm in the wind over the deck and 5 cm in the exhaust, the sleeves about 1 cm. What lies under the vest, the helmet, goggles, ear cups, gloves and boots do not move. The flutter of before stays as it was.
- **Jet:** `wash` works from the place, direction and power of the jet. Behind a raised deflector 12% of the direct stream is left, and beside it some comes off the edge. The body only leans against it (up to 4 degrees) while somebody stands. Who braces keeps the lean of `reaction.js`, so nobody dips twice.
- **Straps:** two webbing tails on the edge of the vest, 21 cm, 44 triangles together, near level only and in the same draw call. The seam has the skin weights of the cloth under it. `Source/straps.mjs` bakes a damped pendulum along every clip, and the smallest angle that keeps the strap out of the clothes for five ways to point.
- **Getting up:** the crew that braces gets up between 1.3 and 3.1 s after the release, from the deflector forward, instead of all within 0.1 s. The chest comes a little past upright and settles.

`createDeckCrew().secondary('off')`, `'on'` or a list such as `'wind,straps'` switches the layers `wind`, `jet`, `straps` and `recovery`. The viewer takes the same as `?secondary=off`, `apps/film/render.py` as `--secondary off`. Off draws the pictures of before I63.

After a change of the motion or the mesh run `node Crew/Source/straps.mjs` (5 seconds). Run `node --test tests/crewwind.test.mjs` after changing any of these.
