# I02 work plan · Motion and contact

The work plan predates the Flight Deck I02 controls. The integration film already had I01 through I05 when this branch picked up the latest shared viewer. The five visual changes therefore follow I05. The validation step has no separate visual checkpoint.

**Reproduce the changes** by opening Flight → Landing and selecting Close chase. Pause near 13.1 s and advance one frame at a time. Choose Landing gear to inspect tire contact. Repeat with Scene → Storm after the deck gets wet. For a missed catch, set Touchdown to +22 and watch from Tail through 19 s.

| Plan | Existing behavior verified | Change and review frame |
| --- | --- | --- |
| I02.1 | The ship already parents parked aircraft, lifts, tractors and the active rig. Launch already fades out deck motion. | [I06](../../Timelapse/Frames/I06.jpg) also fades out deck motion after a missed catch. The same rig keeps its cameras, lights and original model offset. |
| I02.2 | The sea already drove heave, pitch and roll from 48 hull samples. Calm, Swell and Storm were present. | [I07](../../Timelapse/Frames/I07.jpg) adds bounded surge, sway and yaw from the same samples. Hull spray follows the lateral offset. |
| I02.3 | Gear compression, wheel spin and the deck support grid already existed. | [I08](../../Timelapse/Frames/I08.jpg) measures each wheel after posing, adjusts visual height and pitch, and adds a fading shadow at each supported tire. |
| I02.4 | Wet steel, puddles, fog, lightning, lens drops, night lighting and the taxi light were already available. | [I09](../../Timelapse/Frames/I09.jpg) emits wheel spray from actual deck wetness, wheel load and speed. Wind and time control drift. |
| I02.5 | Touchdown smoke, engine flames and cockpit shake were already animated. | [I10](../../Timelapse/Frames/I10.jpg) changes smoke with wind, wetness and light. Short tire marks grow from touchdown. Across the exhaust plume, High and Cinema show local shimmer. Mobile, reduced motion and mesh inspection skip shimmer. |

## I02.6 · Validation

Run the [viewer checks](README.md#checks) with the dependencies in Ocean installed. The branch combines the shared I05 build at `9eaa279`, E04, Q01, G07, W02, D21 and S46. The separate landing simulation and the aircraft and ship exports are unchanged.

- [Motion tests](../../tests/motion.test.mjs) cover departure after a missed catch, arrival, arrest, the offset between model and world, six bounded axes, pause and repeated seeks. The spring test supplies a controlled wave field.
- [Contact tests](../../tests/contact.py) examine a launch, each of the three catches and a missed catch. From 10 to 19 seconds the test visits every 60 Hz sample. In this build, 4,923 loaded wheel samples had a maximum absolute height error of 0.82 mm or less. The test also checks dry and wet spray before contact, during rollout, after rewind and after stopping.
- The measurement compares wheel centers minus the G07 tire radii with the E04 plane at 20.002 m. It excludes unloaded tires, deck seams, lift movement, manual poses and towing. The support grid is a half-metre approximation. A small numerical error does not prove that every rendered triangle clears the deck.
- A software Chromium run measured 600 calls to the landing seek function after 60 warm-up calls. Median time was 0.2 ms and the 95th percentile was 0.8 ms. This measures playback state updates only. Rendering, export and hardware frame rates require separate measurements.
- The I01 and I10 comparison uses the same camera offset, storm setting and flight times 12.80 to 13.97 s. The older build also has different ship and aircraft assets. The comparison shows cumulative changes.

## Remaining limits

The ship response is a visual approximation. The flight solver still runs in deck coordinates. Sky and sea settings do not change the flight path. Spray and marks reconstruct from flight time, while weather controls, towing and persistent foam do not replay a recorded history. Rubber fades within a short strip and clears on reset. Heat distortion uses screen coordinates and can affect an intervening object. Independent wind-driven flex of individual aircraft parts and full wet-deck reflections of moving lamps remain open. No physical phone or discrete GPU has been benchmarked.
