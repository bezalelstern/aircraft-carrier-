# USS Gerald R. Ford | E01 aircraft lifts

**23 December 2026** · Built on [D18](Ford-D18.md) · Ship state: March 2023

All three aircraft lifts now travel between the flight deck and the hangar deck without touching the ship. The web viewer has controls for each one. This is the first round with moving parts.

![Two lifts at the flight deck and at the hangar deck](../Previews/E01/Ford-E01-Lifts-Travel.jpg)

[Watch a lift move in the web viewer (video, 9 s)](../Previews/E01/Ford-E01-Lift.mp4)

| File | Use | Size |
| --- | --- | ---: |
| [Models/Ford-E01.blend](../Models/Ford-E01.blend) | Editing, textures packed | 26.2 MB |
| [Web/Ford-E01-web.glb](../Web/Ford-E01-web.glb) | Three.js, 439,532 triangles, 127 draw calls | 8.13 MB |
| [Web/Ford-E01-Viewer.html](../Web/Ford-E01-Viewer.html) | Offline viewer. Choose **Move lifts** | 11.5 MB |
| [Archives/Ford-E01-full-glb.zip](../Archives/Ford-E01-full-glb.zip) | Unreal Engine and close-ups, 1,022,588 triangles | 67.6 MB unpacked |
| [Ford/Data/Motion.json](../Ford/Data/Motion.json) | Limits and timing of every moving part | |

## What changed

In D18 each starboard platform passed through more than 50 pairs of parts on its way down: beams, columns, sill, rails and hull plating. The port platform stood about 2 m away from its bay.

![Lift bays: photograph, D18, E01](../Previews/E01/Ford-E01-Compare-Lift-Bays.jpg)

- **Bays.** The three bays have a new wall, header, side frames, hangar threshold and ledge.
- **Rails.** Double rails run down into slots in the ledge, as in the March 2023 photographs. Starboard rails are rusted. Port rails are dark.
- **Port bay.** It now stands 2 m further outboard, so it meets the platform. Its ledge has thin vertical plate seams, visible in photo 7694413.
- **Carriages.** Arms, plates and rollers connect each platform to its rails and move with it.
- **Hull.** 125 hull points beside the bays moved inboard to clear the platforms.
- **Gallery struts.** Four struts that crossed a lift opening are gone. D18 had placed them there by mistake.

## How the motion works

Each lift has 33 meshes tagged with a `rig_id` property. The exporter puts them in one `Lift_*` node. In Blender they are children of an empty named `RIG | Lift_*`. Change its **travel_m** property from 0 to 10.52 to lower the lift.

| Lift | Motion id | Node |
| --- | --- | --- |
| Starboard aft | `lift_starboard_aft` | `Lift_StarboardAft` |
| Starboard forward | `lift_starboard_forward` | `Lift_StarboardForward` |
| Port aft | `lift_port_aft` | `Lift_PortAft` |

The exporter copies the rows of Motion.json into the `extras` of the `CVN78_Ford` node, so the GLB carries its own limits. In the browser console, `ford.pose('lift_port_aft', 5)` places a lift 5 m below the flight deck. `ford.go('lift_port_aft', 10.52)` animates it. Values outside the limits are clamped.

## Accuracy

| Item | Basis |
| --- | --- |
| Travel, 10.52 m | Difference between the flight deck and the hangar threshold in this model |
| Travel time, 15 s | **Estimate.** Public sources only say that it takes seconds. Edit `duration` in Motion.json to change it |
| Rails, slots, ledges, seams | Position and shape from photos 7694412, 7694413 and an earlier port photo |
| Carriage arms and rollers | Typical construction. No photograph shows them clearly |
| Safety stanchions around the open well | Not modeled |

## Checks

- Each lift was checked at 23 positions, every 0.5 m and at the full 10.52 m. None of its 33 meshes touched a fixed part. See [the result](../Checks/E01/lift-clearance.txt).
- At rest, no lift part moved compared with D18.
- All visible meshes are closed and correctly oriented.
- Neither GLB has glTF Validator errors. The warnings concern engine-generated tangents.
- The viewer controls were tested in headless Chrome at desktop and phone sizes. Frame rate on a real graphics card and Unreal import are still untested.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped |
| --- | --- | ---: | ---: | ---: | ---: |
| E01 | D18 | 46 | 156 | 1 | 5 |

The moved and reshaped objects are the hull side, its plating seams and three gallery strut meshes. Removed parts stay in the hidden collection `95   E01 | replaced parts`.

## Rebuild

Run [Source/D/e01.py](../Source/D/e01.py) on Ford-D18.blend, then `lift_clearance.py 0.5`, `export_mat.py E01 web` and `export_mat.py E01 full`.

**For E02:** mesh compression shifts the origin of a node. That is harmless for a sliding part. A hinged part needs a separate pivot node above its mesh.
