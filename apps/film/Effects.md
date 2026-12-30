# First Light · Contact and exhaust study

I57 builds on the I55 full edit (feature/deck-recovery-i55 at 73cf05eb9f2068d166b2b05b4e79b9d8dac82310). It uses the existing F/A-18F mesh, hook, recovery solver, deck, air wing and sun rig. No source assets or credits change. The initial effects pass retained all 55 shots. Three additional wire views bring the current edit to 58 shots and 2,796 frames. See Recovery.md for timing.

## Review the action

Use the calm sunset setup in Recovery.md. The film repeats flight time between angles. Times below are seconds in the reference simulation.

| Shot | Sample | Check |
| --- | --- | --- |
| 11 | fl_fire:30 | The engine plume distorts the background. Nearby crew should stay steady. |
| 18, 20 | fl_edge:46, fl_wake:42 | A short condensation cue follows the wings on departure. |
| 46 | mains:11 | The tire shadow deepens with load. Smoke leaves the contact patch in two banks. |
| 47 | catch:7 | The cable follows the posed hook through suspension movement. |
| 52 | wire:12 | Tension changes sag and the transverse wave decays. |
| 55 | release:24, release:30 | The pendant separates, falls under gravity, rebounds once and retracts. |

The offline full edit prefixes launch shot IDs with full_. Use the short IDs in the standalone review and launch render. Check release from 18.68 s through the next cut. Stepping back to the same frame should restore the same pose.

## Scope and verification

The landing solver retains ownership of the aircraft trajectory, strut motion, capture and payout. The F/A-18F visual rig uses the mesh-local hook shoe and independent tread distances for the main and nose gear. The E-2D keeps solver-based wire coordinates. The tire smoke and cable geometry are shared. The plume uses the scene depth buffer. Condensation is a timed visual cue for the reference launch, without a humidity simulation.

Run from the repository root after installing Ocean dependencies.

```sh
node --test tests/angles.test.mjs tests/impact.test.mjs
```

The reference run with roughness 0.3 and seed 1 puts main contact near 13.098 s and loaded nose gear near 13.420 s. The visual tests used the standalone I51 sunset asset set with the I55 timeline and I57 changes in Chromium with SwiftShader. The original effects preview starts at shot 38. The wire preview loops shots 48–50. Verify the branch asset build and hardware frame rate separately before final capture. The integrated timelapse checkpoint follows reconciliation of the open parent rounds.
