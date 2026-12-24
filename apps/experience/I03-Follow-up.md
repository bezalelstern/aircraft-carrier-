# Flight Deck I03 · Open improvements

Reviewed 24 December 2026 against commit `524ad63` and the [I03 checkpoint](../../Timelapse/Manifests/I03.json). The build combines E04, Q01, G07, W02, D21 and S46. The order below is a recommendation. All items are open.

**Start with camera visibility and a physical phone test.** A camera can have valid coordinates while the island blocks the aircraft. A phone-sized browser window can show that buttons fit while leaving GPU performance and touch behavior untested.

## First priority

### 1. Keep the subject visible through each cut

[Camera code](camera.js) · [Director test](../../tests/director.py)

Director selects shots from event times. Both edits can select a blocked view. A manually chosen camera can also enter the deck or another object.

- [ ] Check the aircraft's screen position and line of sight before committing to an exterior shot. Include the visible area left by the open control panel. Use a clear chase view as a fallback and prevent rapid switching between views.
- [ ] Check cockpit and wing views separately. Preserve the intended canopy and wing framing. Keep manual camera selection under user control.
- [ ] Review both edits on all four launches, three wire catches and a missed catch. Capture the frames immediately before and after each cut on desktop and portrait layouts. Verify that the subject remains visible and that rewinding selects the same shot.

### 2. Measure I03 on a real phone and GPU

[Rendering loop](../../Ocean/main.js) · [Earlier performance plan](OPTIMIZATION.md)

I03 passed Chromium checks with software WebGL. The performance table in the earlier plan covers I02. I03 frame rate, memory pressure and sustained performance on hardware remain unknown.

- [ ] Open the delivered HTML on an iPhone 16 Pro in Safari and a desktop browser with hardware acceleration. Record the opening method, OS, browser, GPU where known, viewport and quality preset.
- [ ] Run the same sunset landing on Mobile, High and Cinema. Repeat after five minutes. Record load time, median and 95th-percentile frame time, and any reloads or WebGL context loss.
- [ ] Test cockpit drag, rotation, timeline scrubbing, sound after a tap and PNG export. Confirm the controls remain reachable in both orientations. Attach the results and document any preset that fails before changing defaults.

## Next priority

### 3. Make replay restore the whole scene

[Playback controls](index.js) · [Flight and wires](flight.js) · [Ocean](../../Ocean/main.js)

The flight, wire movement and Director cuts follow playback time. Replay does not record independent changes to weather, light, deck machinery or tractors. Foam can differ after a seek.

- [ ] Record the initial scene and timestamped changes. Define how seeking resets or reconstructs foam.
- [ ] Change light and weather during a flight. Compare uninterrupted playback at 15 seconds with a seek from 15 to 8 and back to 15. Compare camera, jet, wire and environment state. Repeat for supported deck and tractor actions. Check that sound events do not play twice.

### 4. Add optional cinematic effects

[Lens effects](lens.js) · [Camera code](camera.js)

Cinema already applies glow, grain and edge shading. Depth of field and motion blur are still missing. Measure each effect separately against the hardware baseline above.

- [ ] Add adjustable depth of field. Compare the same cockpit, tower and chase frames with the effect on and off. Keep the intended subject sharp.
- [ ] Add motion blur with a separate switch. Clear its history on cuts, seeks and replay. Check that paused frames and still captures are free of trails. Keep Mobile free of both extra passes.

## Later integration decisions

These features need a scope decision before implementation.

| Area | Current boundary | Evidence to collect if expanded |
| --- | --- | --- |
| Recovery | I03 shares E04 wire rendering. The [landing viewer](../../Landing/README.md) owns its pilot, gusts and wave-off logic. The barricade stays stowed in I03. | Compare a normal catch, a missed catch and a wave-off in both viewers. Check that only one system drives each wire. |
| Cockpit | The panels are static. | Compare any live instruments with the existing flight readouts during playback, pause and rewind. |
| Deck | Jet controls lack collision checks. Tractors use box footprints. Since I05 they tow F/A-18F. Launch clearance temporarily hides parked aircraft. | Check clearance near the island and lifts, then verify parked aircraft return after each launch. |

## Evidence for closing an item

Run the [build and regression checks](README.md#checks). Record the tested commit, device, scenario, result and a link to the relevant capture or measurements. For a completed visual round, follow the [construction film workflow](../../Timelapse/README.md#integrated-viewer-checkpoints) with a new checkpoint ID. Keep I03 intact.
