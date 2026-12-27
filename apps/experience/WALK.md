# Walk on the flight deck

**Scene → Walk on the deck** enters a new first-person camera mode, independently of the living deck, flight playback, sea state and sound. Exit restores the preceding camera selection; selecting another existing camera also exits walking. The only living-deck option changed while walking is the automatic quiet-time skip: quiet intervals stay at normal playback speed and the previous setting is restored on exit.

| Desktop | Touch |
| --- | --- |
| WASD or arrows | Left virtual joystick |
| Mouse look (pointer lock if available), or drag on the canvas | Drag the picture |
| Shift: sprint | Run toggle |
| Space: jump | Jump |
| C: crouch | Crouch toggle |
| R: reset to a clear spot | Reset |
| Esc: leave | Exit |

The help hints fade after six seconds; Exit and Reset stay visible. Initial eye height is 1.70 m, walking speed 1.55 m/s, running 3.6 m/s and crouching 0.85 m/s. Motion accelerates and decelerates, uses real elapsed time independently of the deck playback rate, and does not move on a hidden or unfocused page. The feet and look angles live in the model's metre coordinates (X forward, Y up, Z starboard); the camera is transformed through the moving model on every frame. The horizon remains level. Reduced-motion disables head bob.

While the walker is at least 4 m from every edge of the deck grid, the deck hides the water beside the hull, so the spray points are not drawn. They return near an edge, in a fall and on leaving the mode. Foam and wake stay. The saving was not measured.

## Ownership and integration

- `walk-motion.js`: renderer-independent player state, collisions, jump, fall, respawn, and movement constants. The character is independent of the camera so a third-person controller can consume the same state.
- `walk.js`: converts the existing `supported` deck-grid/lift lookup and `links.obstacles.around()` into the player adapter, adds moving low aircraft outlines and snapshots the read-only crew positions from `app.people.places()`, handles input and updates the first-person camera.
- `livedeck.js`: adds the default-on `skipQuiet` option, temporarily disabled by walking; no crew, flight, or audio changes.
- `walk-ui.js`: creates the Scene button and walking HUD without editing shared HTML/CSS.
- `index.js`: imports and creates the mode; hands it real frame time and invokes it after the scene step, and gives it camera lock/near-plane priority.
- `panels/view.js`: prevents director cameras from taking over during the walk; a new camera selection exits walk mode.
- `tests/walk.test.mjs`: pure numerical checks, including the published deck map.
- `tests/walk.py`: integrated WebGL viewer checks for keyboard, drag fallback, camera ownership, ship transform, live deck and touch controls.

## Limits and next steps

The player uses a circle against the existing conservative aircraft and equipment footprints. This is not a triangle-mesh or capsule physics simulation: it does not traverse ramps, stairs or under wings, ride lowered lifts, model small fittings, or enter the hangar and island. Falling five metres below deck level triggers a safe respawn before the camera reaches the water. Each visible crew member has a 0.35 m collision circle; entry into a new circle is blocked. If crew movement overlaps the player, the player can leave all intersecting circles, including a crowded overlap, without getting trapped. Moving machinery also permits escape. Spawn and Reset require at least 3 m of edge-to-edge crew clearance and 6 m of edge-to-edge aircraft clearance; they face the nearest aircraft, or the island when no aircraft is present, with a level horizon. No unsafe fallback position is used. The flight deck grid and outlines are the same sources used by the existing tractor planner.

The scene's existing sound is unchanged; dedicated footsteps and an actual player avatar are not part of this first slice. A third-person camera should read the same player state rather than fork movement logic. Do not update the integration checkpoint or experience version before I24 and I25 settle; the claim is separate and its parent will need reconciliation when recording I26.

Run `node --test tests/walk.test.mjs` for movement checks, then build with `node Ocean/experience.mjs` and run `python3 tests/walk.py`. The normal affected-test selector includes this test and all tests sharing the integration entry point. Keep the PR draft until the integrated checks and checkpoint coordination are complete.

## Development verification

The original I26 implementation passed the full GitHub Checks workflow (fast tests, build and all affected browser lanes). The review fixes pass 11 local numerical tests, including crew circles, multi-person escape, scenic spawn/reset and the measured deck grid. The updated walking browser cases pass in an isolated headless Chromium fixture with Three.js 0.180, the measured deck map, real obstacle outlines and deterministic mock crew positions. The integrated viewer test also checks actual crew clearance and quiet-time playback; run the latest GitHub Checks workflow for those full-viewer results. Real GPU and physical phone verification remain outstanding.
