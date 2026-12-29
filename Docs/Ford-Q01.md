# USS Gerald R. Ford | Q01 tow tractors

**23 December 2026** · Built on [E01](Ford-E01.md) · Ship state: March 2023

Nine A/S32A-49 tow tractors now stand on the flight deck, where the March 2023 photographs show them. Four carry an engine start unit at the rear. This is the first round of deck equipment.

![Tractor 2014202 chained to the deck](../Previews/Q01/Ford-Q01-Close.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Models/Ford-Q01.blend](../Models/Ford-Q01.blend) | The whole ship with the detailed tractors | 28.5 MB |
| [Models/Tractor-Q01.blend](../Models/Tractor-Q01.blend) | The tractor alone, in its three versions | 5.6 MB |
| [Web/Ford-Equipment-Q01-web.glb](../Web/Ford-Equipment-Q01-web.glb) | Three.js, all nine tractors, near version | 1.4 MB |
| [Web/Ford-Equipment-Q01-light.glb](../Web/Ford-Equipment-Q01-light.glb) | Three.js, all nine tractors, light version for distant views | 0.2 MB |
| [Web/Ford-Q01-Viewer.html](../Web/Ford-Q01-Viewer.html) | Offline viewer. Choose **Tractors** | 13.5 MB |
| [Ford/Data/Equipment.json](../Ford/Data/Equipment.json) | Positions, headings, wheel pivots, hooks and chains | |

The ship itself did not change. The viewer loads [Ford-E01-web.glb](../Web/Ford-E01-web.glb) and adds the two equipment files.

## What was built

- **Body:** cut front corners, wheel arches, open driver's place on the left, grille, guarded lights, towing hooks, four red and white tie-down shackles, side door and stencils.
- **Top:** black non-skid plates with recessed latches, hinges, bolts and a fuel cap.
- **Driver's place:** seat, steering wheel, gauges, switches, pedals, levers and a fire extinguisher.
- **Start unit:** air intake, exhaust, hose, tubular guard, control box and tail lamps.
- **Loose gear:** orange chocks and a chain pile on some tractors.
- **Chains:** 33 chains run from the shackles to real tie-down points in the ship model.

![Four tractors at the starboard edge](../Previews/Q01/Ford-Q01-Group.jpg)

## Three versions

This follows the [plan for the aircraft](../Aircraft/F18F/Docs/Versions.md): all versions share one origin and one parked pose, and the viewer swaps them by size on screen.

| | Full | Near | Light |
| --- | ---: | ---: | ---: |
| Used for | Blender renders | Web close-ups and moving tractors | Web, parked and far away |
| Wheels turn and steer | Yes | Yes | No |
| Tractor | 53,300 triangles | 6,444 | 806 |
| Tractor with start unit | 72,800 triangles | 7,292 | 914 |
| All nine with chains and loose gear | 765,000 triangles | 70,656 | 8,772 |
| Draw calls for all nine | | 9 | 1 |
| Textures | Procedural | 2048 px, three maps | 512 px, two maps |

![Near and light versions at the size where they swap, enlarged](../Previews/Q01/Ford-Q01-Compare-Light.jpg)

The light version was modeled by hand from simple closed shapes. Automatic reduction left dents in the aircraft test. 95% of the visible surface lies within 4.8 cm of the near version and 99% within 7.1 cm. The largest differences are inside the wheel arches and the driver's place. The painted numbers are left out, because they are about one pixel high at that size.

### When they swap

| Change | Pixels per metre | Distance on a 1080-line screen, 35° view |
| --- | ---: | ---: |
| Light to near | above 24 | under 71 m |
| Near to light | below 20 | over 86 m |

The gap stops flicker. A tractor that was released always uses the near version. Shadows are not drawn again at a swap, so it costs almost nothing. `ford.LOD` holds the limits. Set `ford.LOD.force` to `'near'` or `'light'` to compare the versions.

In the Hero view all nine tractors are light. The scene has 448,304 triangles instead of 510,188, and 130 draw calls instead of 138. Most of the rest is the ship. The saving grows with the crane, the carts and more vehicles.

The near version carries a 2048 px texture set baked from the detailed one, so bolts, grilles, dirt and chipped paint remain visible. One more draw call adds soft shade under all the tractors.

## Moving a tractor

Each tractor is one node with four wheel pivots: `Tractor_T1` holds `T1_Wheel_FL`, `T1_Wheel_FR`, `T1_Wheel_RL` and `T1_Wheel_RR`. The wheels are separate parts, and the front ones can steer.

In the viewer, parked tractors are drawn together. `ford.release('Tractor_T1')` returns the node of one tractor so that it can move. `ford.park()` puts all of them back. In Blender, move the empty `RIG | Tractor T1`. No animation was added.

Hide `T1_Chains` before a tractor drives away.

## Accuracy

![Beside the island: photograph and model](../Previews/Q01/Ford-Q01-Compare-Island.jpg)

| Item | Basis |
| --- | --- |
| Length 3.53 m and width 1.86 m | Published figures. The model matches both, measured over the towing hooks |
| Length with start unit, 4.38 m | Proportions in photo 7868476. The overhead photo suggests about 4.5 m |
| Body, wheels, lights, hooks, deck plates | Photos 7868476, 8063714, 7880022, 6560344, 5966066 and 8008565 |
| Rear of the start unit, underside, right side door | **Plausible design.** No photograph shows them clearly |
| Position of T1 to T5 | Overhead photo 7694421, about 0.5 m of error |
| Position of T6 to T9 | Stern photos 7694418 and 7694413, up to 2.5 m of error along the ship |
| Type of T4 | Likely, not certain |
| Type of T8 and T9 | **Open.** In photo 7694418 they face the stern, as in the model, but their wheels look smaller. They may be another vehicle |
| Numbers 2014201 to 2014209 | Invented in the style of real ones. The name plate on the grille is blank |

## Checks

- No tractor touches the ship, except for the wheels and chains on the deck. No tractor touches another. See [the result](../Checks/Q01/clearance.txt).
- Chains meet at three shared tie-down points. Not every tractor has four free points nearby, so T4 has three chains and T9 has two.
- All 64 new meshes are closed and correctly oriented.
- The ship exports with the same 439,532 triangles as E01.
- Both equipment GLB files have no glTF Validator errors. The warnings for the near file concern engine-generated tangents.
- All seven light parts are closed and correctly oriented.
- Flying from 30 m to 140 m and back swapped each of four tractors once in each direction. Shaking the camera at the limit for 200 frames gave one swap.
- The viewer was tested in headless Chrome at desktop and phone sizes. That included releasing, moving and parking a tractor. Frame rate on a real graphics card is still untested, and so is Unreal import.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped |
| --- | --- | ---: | ---: | ---: | ---: |
| Q01 | E01 | 389 | 0 | 0 | 0 |

The light version changed only the web files and `Tractor-Q01.blend`. The ship model is the same, so there is no new Timelapse round.

## Rebuild

1. Run [Source/D/q01.py](../Source/D/q01.py) on Ford-E01.blend. It builds the tractor from [tractor.py](../Source/D/tractor.py).
2. Run `bake_tractor.py` for the textures. It takes about 14 minutes on two processor cores.
3. Run `export_equipment.py`, then `pack_equipment.mjs`.
4. Run `light_tractor.py` for the light version, then `pack_equipment.mjs`. It takes about one minute.

The round was built with the Blender 4.3.0 Python module, which writes the same file format as 4.3.2.

**For the next rounds:** put new equipment in the collection `52   Q01 | deck equipment` or in another collection whose name starts with 52. The ship exporter skips those. Tag against the snapshot (`python3 Timelapse/Scripts/assets.py fetch Q01`), not against the file in Models.
