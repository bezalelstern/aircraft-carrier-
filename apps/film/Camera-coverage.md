# Ten camera angles and model quality

I30 is reconciled with I28 at `c92df2aaee3d066ed22980bde4a76f3a98742b65`. It uses F04, G08, W05, D21, Q01 and S52. I30 adds no assets or model versions. Previous film checkpoints stay intact.

## Operator guide

Open **Scene → Cinematic → Camera**. Select **All ten angles → Play angles** for 28 seconds at 24 fps, or choose one entry and **Loop camera**. Use the strip or arrow keys to jump, Space to pause and Escape to end. **Play the film** and the Film rail still select the original 360 frames. Both reels take place during the same launch from catapult 2. Time jumps intentionally between angles. The crew shot follows the launch director in place during the tension signal.

Enable **Cinematic Golden Hour** before playback for the low sun preset. The camera still works with standard sunset. Starting playback leaves the walk view.

Choose Light or Medium under Models to limit detail outside the shot. High already keeps the most detailed parked aircraft everywhere. The scene quality (sea, deck shader, resolution, lens and shadow maps) stays independent. Default sunset and weather settings are unchanged.

| Shot ID | Lens in mm | Width at 10 m | Extra per edge | Coverage target |
| --- | ---: | ---: | ---: | --- |
| waterline | 34 | 10.59 m | 8% | Bow, hull and wake from just above the sea |
| aerial | 34 | 10.59 m | 5% | Moving three-quarter view of the whole ship |
| reveal | 29 | 12.41 m | 12% | Slide past the island toward the launch lane |
| tracking | 43 | 8.37 m | 15% | Director, hands and wands |
| telephoto | 300 | 1.20 m | 12% | Flight deck compressed behind the canopy |
| silhouette | 41 | 8.78 m | 9% | Kneeling officer against the evening sky |
| decklow | 48 → 22 | 7.50 → 16.36 m | 19% | Rolling wheel from 15 cm above deck |
| rail | 19 | 18.95 m | 22% | Fixed view alongside the shuttle |
| cockpit | 12 | 30.00 m | 10% | Pilot eye through the HUD |
| wing | 15 | 24.00 m | 14% | Starboard wing mount facing the fuselage |

Widths are examples at one depth, before overscan. For the 2.39:1 frame, width at depth d is 36d/mm and height is width/2.39. At each depth the high-detail region is larger by a factor of 1 + 2 × padding along both axes. There is no extra distance cutoff. The actual sample projection controls the test even when a custom export size changes the aspect ratio.

## Integration contract

1. Edit eye, target, focal length, clip distance and padding in [Angles.json](Angles.json). The common shot evaluator uses metres, X forward, Y up, Z starboard. Deck coordinates include the model origin. Aircraft mounts follow the rig. Crew targets use existing launch keys. The original eight shots default to 8% padding.
2. The panel in `apps/experience/panels/film.js` selects the reel. The integration passes the padding through `apps/experience/index.js` after posing the actors and camera. `Ocean/main.js` updates the projection after the sea-height clamp, then resolves model detail before rendering. No padding outside playback means no override. Free Film look keeps the ordinary quality policy.
3. `Ocean/coverage.js` expands the clip-space sides. `Ocean/jets.js` and `Ocean/wing.js` test each instance against the union of the light and detailed mesh bounds in prototype coordinates. They reuse the existing highest parked variants (Medium for folded F/A-18F and Near for the air wing), including those clipping an edge. Rigged subjects and spread aircraft already use their fixed meshes. Both occupants of a covered F/A-18F switch to the full C01 kit. The cockpit camera hides the pilot helmet within the original 24 cm threshold. The wing shot restores it. Offline samples update that proximity test too. Existing hidden actors stay hidden. Normal LOD hysteresis runs independently.
4. `apps/experience/crew.js` passes the same test to `Crew/Web/crew.js`. The conservative 2 m sphere is centred 1 m above each person's feet in crew space. Level zero includes the detailed kit. The ordinary numeric force argument of the standalone crew viewer still takes priority. Tie-downs, nets and walkways switch as complete rigid groups. Other single-detail geometry stays as authored.
5. `offline.js` resolves the actual export camera after each shutter sample, lens displacement and projection shift. Keep the shared volume synchronous. It is reused on the next sample. Existing shadow proxies are unchanged. This is conservative visibility, with no occlusion pass. A wide shot can promote the entire deck. This change makes no frame-rate guarantee.

## Checks and export

From the repository root with Node 22+ and the Ocean dependencies installed, run the following checks without a browser.

```sh
node --test tests/angles.test.mjs tests/film.test.mjs tests/golden-hour.test.mjs
python3 -m py_compile apps/film/render.py apps/film/cut.py apps/film/grade.py
```

For a future offline render use the [film guide](README.md). Select the new list with `--angles`. Combine it with `--golden-hour --elevation 3.5 --ev 0` to use the same preset as the live camera. Keep each combination in a separate folder. The manifest records the reel, lighting and shot order. Regrading selects the correct list, and a Golden Hour render retains its resolved grades.

## Geometry measurement

Isolated comparison with the G08 and W05 parked meshes, the C01 seated crew and the D21 flight layout. The subject is on catapult 2, the hull is level and the camera uses the real per-frame aim at 804 pixels high. The long lens uses the nominal jet position. Each row samples the entire indicated shot. The ordinary model policy is Light. The reference forces **all** parked airframes and seat pairs to their highest available variant for 2,247,404 triangles. The standard High button still has a separate seat threshold.

| Shot | Frames | Detailed aircraft of 26 | Detailed seat pairs of 23 | Triangles per frame | Reduction |
| --- | ---: | ---: | ---: | ---: | ---: |
| Water level | 72 | 26 | 23 | 2,247,404 | 0% |
| Helicopter | 96 | 26 | 23 | 2,247,404 | 0% |
| Island reveal | 96 | 19 | 18 | 1,806,797 | 19.6% |
| Long lens | 60 | 13 | 19 | 1,691,692 | 24.7% |
| Catapult cam | 48 | 23 | 20 | 2,025,548 | 9.9% |

Count the visible color-writing aircraft instance batches and the two aircrew batches using geometry index count (or position count) × instance count / 3. For every sample, the counts before enabling coverage and after disabling it matched. Outside coverage the seats retain their own screen-size threshold, which explains the extra detailed pairs on the long lens. Counts exclude deck pedestrians, the active jet, fixed equipment, lamps, shadow passes, the sea and post-processing. They measure geometry selection only. No hardware FPS result is available.

## Integration status

The ten composition studies used I10 scenery with a separate crew rig. The geometry measurements above used the later aircraft assets. The complete I30 viewer on I28 still needs integration review. Browser checks are on hold at the owner's request. Preserve I29's place when reconciling parallel work before recording a checkpoint. Use Timelapse/README.md after the parent is settled. Do not change completed manifests.
