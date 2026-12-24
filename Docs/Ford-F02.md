# USS Gerald R. Ford | F02 weapons and sensors

**24 December 2026** · Built on [F01](Ford-F01.md) · Ship state: March 2023

All nine weapon mounts are rebuilt and can turn and raise. The two navigation radars turn, the two tall antennas fold outward, and the searchlight turns. The platforms under the weapons now follow the photos too.

![Weapons, close views](../Previews/F02/Ford-F02-Weapons.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Web/Ford-F02-Viewer.html](../Web/Ford-F02-Viewer.html) | **Start here.** Offline ship viewer. Choose **Weapons** | 16.9 MB |
| [Models/Ford-F02.blend](../Models/Ford-F02.blend) | Editing, textures packed | 32.4 MB |
| [Web/Ford-F02-web.glb](../Web/Ford-F02-web.glb) | Three.js, 558,914 triangles, 238 draw calls | 10.7 MB |
| [Archives/Ford-F02-full-glb.zip](../Archives/Ford-F02-full-glb.zip) | Unreal Engine and close-ups, 1,121,228 triangles | 75.1 MB unpacked |

The web file grows by 37,212 triangles and 32 draw calls. All moving weapon parts share one material, so each moving part is one draw call.

## Weapons

| Mount | Place | Moves | Before |
| --- | --- | --- | --- |
| Phalanx, 3 | Stern, starboard bow, port side | Train, elevation, spinning barrels | Dome on a box |
| RAM launcher, 2 | Starboard quarter, port bow | Train, elevation | 0.9 m too low |
| ESSM launcher, 2 | Port quarter, starboard bow | Train, elevation | Three plain boxes. The real launcher has two boxes of four cells |
| 25 mm Mk 38 gun, 2 | Both stern platforms | Train, elevation | A box with a pipe |

In the viewer, **Track a target** sends an orange ball around the ship. Every mount follows it at its own speed and stops where the ship is in the way.

## Platforms

| Place | Change |
| --- | --- |
| Starboard bow | One raised deck with a pit for the gun, a lower deck and stairs forward of it. The two discharge outlets sit 1.25 m higher and closer together |
| Port side gun | The top of the gun is 0.7 m higher. It stands on a new block with sloped cheeks, a walkway and stairs |
| Stern gun | Sloped cheeks replace thin shields. The gun stands 1.1 m further to starboard |
| Port bow | The deck is 0.9 m lower. The walkway above the launcher is open, as in the photo |
| Port quarter | The platform reaches 1 m further out |

![Bow: photos and model](../Previews/F02/Ford-F02-Compare-Bow.jpg)

![Port side gun: photo and model](../Previews/F02/Ford-F02-Compare-Port.jpg)

![Stern: photos and model](../Previews/F02/Ford-F02-Compare-Stern.jpg)

## Accuracy

| Item | Basis |
| --- | --- |
| Size of the Phalanx, 3.88 m to the top | Scaled from four ship photos that agree. **Published figures say 4.7 m.** The model follows the photos |
| Size of RAM and ESSM launchers | Scaled from photos 7694418 and 7694413 |
| Positions | Measured against nearby deck corners in the photos. Expect errors of about 0.3 m |
| Shapes and details | Navy close views of the same weapon types. Some show other ships |
| Phalanx limits and speed | Published for Block 1B: train ±150°, elevation -25° to 85°, 115° per second |
| RAM train | Published, full circle |
| All other limits and speeds, radar speed, antenna folding time | **Estimates** |
| ESSM elevation, 35° at most | Set by the model: above that, the rear of the launcher touches its base. The real launcher probably goes higher |
| Rest directions | Read from the photos for March 2023 at the stern and 2017 at the bow and port side |
| Mk 38 | Navy captions confirm this gun on the ship in 2025. The March 2023 photo shows a matching gun with its sight on both platforms |
| .50 caliber guns | Known from Navy captions. **Not modelled**, because no photo shows where they stand |

The ship's main radars are flat fixed panels, so they do not turn.

## Checks

- Each mount was turned in steps of 10° and raised in steps of 5°. The free angles are stored in [Motion.json](../Ford/Data/Motion.json), and the viewer keeps to them. [Results](../Checks/F02/defense-clearance.txt).
- The antennas, radars and searchlight touch nothing but their own base.
- Lifts, deflectors, wires and barricade: [results](../Checks/F02).
- All visible meshes are closed and correctly oriented. No glTF Validator errors.
- Viewed in headless Chrome on a desktop and a phone size. **Not tested:** frame rate on a real graphics card or phone, and Unreal import.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped | New appearance |
| --- | --- | ---: | ---: | ---: | ---: | ---: |
| F02 | F01 | 57 | 247 | 64 | 82 | 8 |

The film snapshot carries the parked aircraft of layout B and is for non-commercial use only. `Models/Ford-F02.blend` has no aircraft.

## For other viewers

New rows in `Motion.json` have the group `defense`. Three fields are new. `free` in a train row lists train angle, lowest and highest elevation. `loop` marks a part that turns without end. `mount` holds the display name. The integrated viewer shows the weapons at rest and has **no controls for them yet**.

## Rebuild

Run [weapon_tex.py](../Source/D/weapon_tex.py), then [f02.py](../Source/D/f02.py) on Ford-F01.blend, then `defense_clearance.py write` on Ford-F02.blend. They need `opencv-python`, `numpy` and `shapely`. Then run `export_mat.py F02 web` and `export_mat.py F02 full`.

## Sources

U.S. Navy photos, public domain. The ship: 7694418 and 7694413 (March 2023), 1-Starboard and z37 (2017), and 17 (2026, shapes that do not change). Weapons up close: 7791347 (Phalanx, 2023), 8738425 and 8738399 (RAM, 2024), 9184796 and 2486406 (ESSM). Phalanx limits: Wikipedia and navweaps.com. RAM: Navy fact file.
