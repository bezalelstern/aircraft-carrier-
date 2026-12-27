# Seated crew

The integrated viewer and standalone sea scene share [the seated figures](../../Ocean/seated.js). They use the [C01 deck crew](../../Crew/README.md) from the close-up passes through 21 integrated by PR 22. The dashboard viewer in PR 29 references the same model. The geometry, skin weights, gloves, helmet, ear protection and maps come from Crew/Web. The application decodes the model and images once. The deck and vehicle materials share the same textures, fabric, glove grain, seams and visor shader. Source GLBs and motion clips remain unchanged.

## Pilot approval

In the integrated viewer the active F/A-18F pilot looks to port, raises a left thumbs-up, nods once and returns to the controls. The right hand stays on the stick. This is a visual cue for the simulation. The release time comes from the solved flight. The cue is shared with the light change in the living deck, 4.6 seconds before release. Launch, Deck Story, the living deck and offline samples all use the same flight pose. Seeking backward or changing mode resets the joints from the current time.

The driver and weapons systems officer remain seated. Vehicle and lift motion carry them. There is no boarding sequence or independent steering animation. The standalone sea viewer only has stationary vehicles.

## Seat positions

Local metres follow the vehicle frame, with X forward, Y up and Z starboard. Each origin is on top of a seat cushion.

| Occupant | X | Y | Z | Reference |
| --- | ---: | ---: | ---: | --- |
| Pilot | 6.460 | 2.295 | 0 | G08 front seat and centre stick |
| Weapons systems officer | 4.952 | 2.445 | 0 | G08 raised rear seat |
| Driver | -0.300 | 0.605 | -0.480 | Q01 port seat, both tractor variants |

These are visual estimates from the web meshes. Recheck cushion height, canopy clearance, controls and the camera position if the assets change. The crew remain seated in parked vehicles.

## Ownership and checks

- Ocean/carrier.js seats a driver before instancing. Release, reset, lifts, towing and hangar copies reuse that transform. Even the last parked driver stays instanced to preserve the material attributes.
- Ocean/jets.js draws the occupied aircraft in two shared batches. Near seats use C01 Near with equipment and the pilot breathing gear. Distant seats use C01 Far. Switch up at 125 pixels per metre and back at 100, separately from the airframe.
- The seated skeleton is posed once in C01 coordinates. Shoulder, elbow and wrist rotations follow the grip and arm lengths. Each finger has three joints. The active pilot alone updates the glove and sleeve when the gesture changes. The helmet rotates around the neck. The second seat and living-deck doubles keep separate static geometry.
- The cockpit stays fixed as the canopy rises. Within 24 cm of the front camera the helmet, mask and hose disappear while the pilot's arms and rear crew remain visible.
- These occupants have no independent path or crowd slot. Changing the walking crew count leaves them aboard.

Build with `node Ocean/experience.mjs` and run `python tests/seated.py` with the same Playwright setup as the other browser tests. Also run the experience, story, crew and livedeck tests. Build the sea scene with `cd Ocean && node build.mjs` after preparation.

For a visual review open the integrated build with `?qa&time=day&weather=calm`. Run the following in the browser console.

```js
flightQA.start('launch')
flightQA.seek(flightQA.app.flight.solve('launch').sum.t0 - 4.42)
shot(null, 4)
flightQA.look([6.88, 4, -3.72], [5.56, 2.86, 0], 26)
shot(null, 4)
```

Seek to 3.5 seconds and play to 7 seconds for the default launch. Switch to Cockpit and back to Side. Select a tractor, drive, then reset. Check that the driver stays behind the steering wheel and the parked copy does not retain a second driver.
