# Walk on the flight deck

**Scene → Walk on the deck** enters a new first-person camera mode, independently of the living deck, flight playback, sea state and sound. Exit restores the preceding camera selection; selecting another existing camera also exits walking. No changes are made to the flight or deck simulation.

| Desktop | Touch |
| --- | --- |
| WASD or arrows | Left virtual joystick |
| Mouse look (pointer lock if available), or drag on the canvas | Drag the picture |
| Shift: sprint | Run toggle |
| Space: jump | Jump |
| Ctrl: crouch | Crouch toggle |
| R: reset to a clear spot | Reset |
| Esc: leave | Exit |

Initial eye height is 1.70 m, walking speed 1.55 m/s, running 3.6 m/s and crouching 0.85 m/s. Motion accelerates and decelerates, uses real elapsed time independently of the deck playback rate, and does not move on a hidden or unfocused page. The feet and look angles live in the model's metre coordinates (X forward, Y up, Z starboard); the camera is transformed through the moving model on every frame. The horizon remains level. Reduced-motion disables head bob.

## Ownership and integration

- `walk-motion.js`: renderer-independent player state, collisions, jump, fall, respawn, and movement constants. The character is independent of the camera so a third-person controller can consume the same state.
- `walk.js`: converts the existing `supported` deck-grid/lift lookup and `links.obstacles.around()` into the player adapter, adds moving low aircraft outlines, handles input and updates the first-person camera.
- `walk-ui.js`: creates the Scene button and walking HUD without editing shared HTML/CSS.
- `index.js`: imports and creates the mode; hands it real frame time and invokes it after the scene step, and gives it camera lock/near-plane priority.
- `panels/view.js`: prevents director cameras from taking over during the walk; a new camera selection exits walk mode.
- `tests/walk.test.mjs`: pure numerical checks, including the published deck map.
- `tests/walk.py`: integrated WebGL viewer checks for keyboard, drag fallback, camera ownership, ship transform, live deck and touch controls.

## Limits and next steps

The player uses a circle against the existing conservative aircraft and equipment footprints. This is not a triangle-mesh or capsule physics simulation: it does not traverse ramps, stairs or under wings, ride lowered lifts, collide with people or model small fittings, or enter the hangar and island. Falling five metres below deck level triggers a safe respawn before the camera reaches the water. Moving machinery can overlap a standing character; escape is permitted rather than simulating physical impact. The flight deck grid and outlines are the same sources used by the existing tractor planner.

The scene's existing sound is unchanged; dedicated footsteps and an actual player avatar are not part of this first slice. A third-person camera should read the same player state rather than fork movement logic. Do not update the integration checkpoint or experience version before I24 and I25 settle; the claim is separate and its parent will need reconciliation when recording I26.

Run `node --test tests/walk.test.mjs` for movement checks, then build with `node Ocean/experience.mjs` and run `python3 tests/walk.py`. The normal affected-test selector includes this test and all tests sharing the integration entry point. Keep the PR draft until the integrated checks and checkpoint coordination are complete.

## Development verification

The nine movement tests pass locally (including the measured deck grid). The three new JS modules were bundled with Three.js 0.180 and exercised in a headless Chromium fixture using the measured F04 deck map and real obstacle outlines: desktop movement, jump, crouch, ship-relative eye, drag and exit; portrait touch joystick and exit. The fixture is not the entire viewer. The full offline asset build and affected browser tests are delegated to the draft PR's Checks workflow; real GPU and physical phone verification remain outstanding.
