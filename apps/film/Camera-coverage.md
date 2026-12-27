# Ten camera angles and model quality

This I30 feature branch starts from I25 at `2005f483bbab279fdf7922b76e2db5fbe468c877`. It uses F04, G08, W05, D21, Q01 and S52. No assets, credits, model versions or previous film checkpoints change.

## Operator guide

Open **Scene → Cinematic → Camera**. Select **All ten angles → Play angles** for 28 seconds at 24 fps, or choose one entry and **Loop camera**. Use the strip or arrow keys to jump, Space to pause and Escape to end. **Play the film** and the Film rail still select the original 360 frames. Both reels take place during the same launch from catapult 2. Time jumps intentionally between angles. The crew shot follows the launch director in place during the tension signal.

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
3. `Ocean/coverage.js` expands the clip-space sides. `Ocean/jets.js` and `Ocean/wing.js` test each instance against the union of the light and detailed mesh bounds in prototype coordinates. They reuse the existing highest parked variants (Medium for folded F/A-18F and Near for the air wing), including those clipping an edge. Rigged subjects and spread aircraft already use their fixed meshes. Existing hidden actors stay hidden. Normal LOD hysteresis runs independently.
4. `apps/experience/crew.js` passes the same test to `Crew/Web/crew.js`. The conservative 2 m sphere is centred 1 m above each person's feet in crew space. Level zero includes the detailed kit. The ordinary numeric force argument of the standalone crew viewer still takes priority. Tie-downs, nets and walkways switch as complete rigid groups. Other single-detail geometry stays as authored.
5. `offline.js` resolves the actual export camera after each shutter sample, lens displacement and projection shift. Keep the shared volume synchronous. It is reused on the next sample. Existing shadow proxies are unchanged. This is conservative visibility, with no occlusion pass. A wide shot can promote the entire deck. This change makes no frame-rate guarantee.

## Build, test and export

From the repository root, with Node 22+, Python and Chromium as in the [film guide](README.md), use a fresh output directory for each reel.

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
node --test tests/angles.test.mjs tests/film.test.mjs
python3 tests/film.py
python3 tests/quality.py
python3 apps/film/render.py out-angles --angles --still cockpit:25 --still tracking:36 --samples 3 --size 640x268
python3 apps/film/render.py out-angles --angles --size 1920x804
python3 apps/film/cut.py out-angles angles.mp4
```

Check the aerial and long lens under Light. Inspect wing tips, wands, the HUD and rail from both ends of each shot. After Escape verify that the crew count and ordinary LOD return. Compare against High with the same camera, time, viewport and scene settings. The angle test covers every camera frame, plus moving bounds, clipping and rotation. The browser test in `tests/film.py` covers playback and quality restoration.

## Review before promotion

Local checks used Three.js, Chromium and software WebGL. The composition study used I10 scenery and a separate crew rig. It cannot validate the integrated scene or GPU performance. Check CI and inspect the built viewer before promotion. Reconcile the parallel Golden Hour panel and offline grade when combining with #24. Preserve its exposure controls and apply the selected shot preset to both lists. Check pilot visibility in both render paths with #30. Reconcile all outstanding integration parents before recording the actual checkpoint per Timelapse/README.md. Leave completed manifests and shared versions intact pending review.
