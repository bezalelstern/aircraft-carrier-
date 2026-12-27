
## Cockpit culling follow-up (I31)

The pilot-view filter is on the I31 branch at e02d18e. A geometry-only Node check used G08 aircraft.glb, layout B plus L2, the eye at L1, 68 degrees vertical field of view, 16:9, 900 pixels high and a 32 px/m detail threshold. With 23 parked F/A-18Fs, the forward view submitted 84,325 of 387,895 triangles (54 of 69 mesh instances skipped). Turning 60 degrees right gave 132,316 triangles. Returning forward restored 84,325. These counts exclude the rest of the scene and shadow passes. No frame-rate or GPU timing was measured.

Three focused Node tests passed for head rotation and batch restoration, shadow casters and partial visibility at a frame edge. The integrated build passed. Browser profiling is deferred.

For a future comparison use c1e9ecd and e02d18e on the same device, resolution, lighting and flight time. Warm up both builds. Record median and p95 frame time, GPU time if available, triangles and draw calls during launch, approach, head turns and a switch back to an exterior shot. Check the cost of CPU sorting and instance uploads alongside the GPU savings. Verify deck shadows, painted numbers, wands and edge visibility in each view. Check flightQA.app.cockpitStats with the QA flag. Decide on further work from the measured frame times.
