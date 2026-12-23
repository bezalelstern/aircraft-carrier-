# Controls and rig

## Blender

Two empties hold custom properties that drive every moving part. Lights, nozzles and afterburner have their own table in [Lights-and-Afterburner.md](Lights-and-Afterburner.md).

| `F18F` | Range | Effect |
| --- | --- | --- |
| `wing_fold` | 0 to 1 | 0 spread, 1 folded |
| `flaps` | 0 to 1 | Leading edge, trailing edge and aileron droop together |
| `pitch` | -1 to 1 | 1 is nose up |
| `roll` | -1 to 1 | 1 is right wing down |
| `rudder` | -1 to 1 | 1 is nose right |
| `canopy` | 0 to 1 | 1 is open |
| `hook` | 0 to 1 | 1 is the full drop, for flight. Use about 0.82 on deck |

| `F18_Gear` | Range | Effect |
| --- | --- | --- |
| `gear` | 0 to 1 | 0 down, 0.78 legs stowed, 1 doors closed |
| `main_compress`, `nose_compress` | 0 to 1 | 0 extended, 0.8 parked, 1 bottomed |
| `launch_bar` | 0 to 1 | 1 is on deck |
| `steer` | -1 to 1 | 75° each way |
| `wheel_roll` | metres | Distance rolled |

Extend both struts (compress 0) before retracting the gear.

**Parked pose:** `wing_fold` 1, `main_compress` 0.8, `nose_compress` 0.8, everything else 0. All three aircraft versions must match this pose. See [Versions.md](Versions.md).

## Three.js

`F18F-G06-web.glb` contains the parts in the zero pose. `F18F-rig.json` says how each control moves them, sampled from the Blender drivers and converted to glTF axes (Y up).

```text
nodes.<name>          t: rest position, q: rest rotation (x y z w), p: parent
props.<control>       min, max, n: number of samples
props.<control>.nodes.<name>
                      q: n rotations relative to rest, t: n shifts relative to rest
```

For each frame:

1. Reset every node to its rest position and rotation.
2. For each control, find the two nearest samples and blend them.
3. Multiply the node's rotation by the blended `q` and add the blended `t`.
4. Turn the wheels by distance divided by radius: 0.396 m for the main wheels and 0.28 m for the nose wheels.

`pose()` in [Simulation/Web/main.js](../../../Simulation/Web/main.js) does this in about ten lines. The nodes are nested, so moving an outer wing also moves its aileron.

## Link to the ship's moving parts

The ship's planned rig uses rigid pivot nodes and one shared motion file for Blender and Three.js. The aircraft follows the same idea with its own file. When the ship file exists, the aircraft needs only a name prefix to share it.
