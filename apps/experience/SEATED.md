# Seated crew

The integrated viewer and the standalone sea scene share [the seated figures](../../Ocean/seated.js). All geometry is generated locally. The source aircraft, equipment, walking crew, collision outlines and animation tables stay unchanged.

## Seat positions

Local metres follow the vehicle frame, with X forward, Y up and Z starboard. Each origin is on top of a seat cushion.

| Occupant | X | Y | Z | Reference |
| --- | ---: | ---: | ---: | --- |
| Pilot | 6.460 | 2.295 | 0 | G08 front seat and centre stick |
| Weapons systems officer | 4.952 | 2.445 | 0 | G08 raised rear seat |
| Driver | -0.300 | 0.605 | -0.480 | Q01 port seat, both tractor variants |

These are visual estimates from the web meshes. Recheck cushion height, canopy clearance, controls and the camera position if the assets change. The crew remain seated in parked vehicles. Hands have fixed grips. There is no boarding, independent head tracking or steering animation.

## Ownership and checks

- Ocean/carrier.js adds one driver to each source tractor before instancing. Release, reset, lifts, towing and hangar copies use that same local transform. The final single driver keeps its vertex colours by staying in the instanced path.
- Ocean/jets.js submits one pair per drawn aircraft in two shared batches. A distant pair uses 344 triangles. The detailed pair uses 11,600. The airframe's existing detail selection controls the switch. Spread aircraft use detailed seats.
- jet.js boards the rigged aircraft before the living deck clones it. The cockpit stays on the airframe when the canopy rises. After the camera moves, index.js hides the front helmet, mask and hose within 24 cm of the pilot eye. The arms, flight suit and rear crew member remain visible.
- These occupants have no independent path or crowd slot. Changing the walking crew count leaves them aboard.

Build with `node Ocean/experience.mjs` and run `python tests/seated.py` with the same Playwright setup as the other browser tests. Also run the experience, story and livedeck tests. Build the sea scene with `cd Ocean && node build.mjs` after preparation.

For a visual review open the integrated build with `?qa&time=day&weather=calm`. Run the following in the browser console.

```js
flightQA.start('launch')
flightQA.seek(5)
shot(null, 4)
flightQA.look([6.88, 4, -3.72], [5.56, 2.86, 0], 26)
shot(null, 4)
```

Switch to Cockpit and back to Side. Select a tractor, drive, then reset. Check that the driver stays behind the steering wheel and the parked copy does not retain a second driver.
