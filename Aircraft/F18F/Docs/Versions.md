# Full, medium and light aircraft

**Status:** medium and light were rebuilt from G07 on 24 December 2026 and are in use at sea since round S46. The full version went from 196 to 101 draw calls. The target is 80.

| G07 | Triangles | Budget |
| --- | ---: | ---: |
| Medium | 40,170 | 28,000 |
| Light | 15,281 | 9,000 |

**Both are over budget.** The extra triangles are the landing gear, the intake with its fan and the exhaust, which were missing or broken before. At sea the whole scene draws 1.56 to 1.61 million triangles. The effect on a real phone is not tested.

Files: `Models/F18F-G07-Parked.blend`, `Models/F18F-G07-Catapult.blend`, `Web/F18F-G07-Layout-web.glb` (2.24 MB). Rebuild with `versions.py G07.blend OUT_DIR GEAR_DIR [catapult]`. GEAR_DIR holds `gear0.blend` to `gear3.blend`, see the [README](../README.md).

## The G06 versions

![Full, medium and light, built from G06](../Previews/F18F-G06-Versions.jpg)

| | Triangles | Budget | 99% of the surface within |
| --- | ---: | ---: | ---: |
| Medium | 27,145 | 28,000 | 0.3 cm airframe, 1.3 cm gear |
| Light | 9,950 | 9,000 | 2.3 cm airframe, 3.2 cm gear |

**Clear canopies:** the light version first had a dark canopy, which stood out. It now has clear glass with seats behind it. This takes it 950 triangles over the budget and adds one draw call for all light aircraft.

**Lights:** `Web/F18F-Lamps.json` holds the position, color and direction of the G06 position lights, formation strips and strobes, for folded and spread wings. It is made by [lamps.py](../Source/versions/lamps.py) and works with both versions.

The gear is less exact than planned: 1.3 cm against 0.7 cm in medium, and 3.2 cm against 3.1 cm in light. Light also has a thin dark gap at the wing fold. It is shown only below 32 pixels per metre.

Files: `Models/F18F-G06-Parked.blend`, `Models/F18F-G06-Catapult.blend` with spread wings and lowered launch bar, `Web/F18F-G06-Layout-web.glb` (2.09 MB, all versions) and `Web/F18F-Numbers.webp`. Folded width is corrected to 9.32 m in these files only.

Rebuild: `versions.py`, `lamps.py`, `check.py`, `number_atlas.py` and `export_layout.py` in [Source/versions](../Source/versions), then `Source/D/pack_equipment.mjs`.

**Decision:** keep one aircraft in three versions that share the same origin and the same parked pose. Parked aircraft use the light version, or the medium one near the camera. An aircraft becomes full in the frame before it starts to move.

The sections below are the original plan.

## Why it is needed

The current web aircraft has 144,698 triangles and 173 draw calls. The whole ship, model D18, has 443,126 and 123. Example deck with 24 aircraft:

| Deck | Triangles | Draw calls |
| --- | ---: | ---: |
| 24 current aircraft | 3,470,000 | 4,152 |
| 1 full, 3 medium, 20 light, at the budgets below | 409,000 | 84 |

The shadow pass draws the scene again, so the real saving is larger.

## The three versions

| | Full | Medium | Light |
| --- | --- | --- | --- |
| Used for | Moving aircraft and close-ups | Parked, near the camera | Parked, everywhere else |
| Motion | Everything | None | None |
| Pose | Any | Parked, wings folded | Parked, wings folded |
| Airframe outside | 26,700 triangles, unchanged | 12,000 | 4,000 |
| Cockpit, bays, hinges | 20,300 | Seats and panels, 5,000 | None. Dark canopy |
| Landing gear | 97,700 | 11,000 | 5,000 |
| **Total triangles** | **145,000** | **28,000** | **9,000** |
| **Draw calls** | **80 or fewer** (173 today) | **3 for all medium aircraft** | **1 for all light aircraft** |
| Textures | 2048 color and normals | Same as full | One 1024 color map |
| File | `F18F-Full.glb`, `F18F-Rig.json` | `F18F-Medium.glb` | `F18F-Light.glb` |

![Full aircraft beside quick stand-ins for the medium and light budgets](../Previews/F18F-Versions-Budget.jpg)

The stand-ins were made by automatic reduction, only to test the budgets. The light one shows dents near the wing fold and the canopy at 18 m. At 60 m it is hard to tell from the full aircraft.

## Measurements behind the budgets

[measure.py](../Source/versions/measure.py) reduces the parked G04 model and measures how far the original surface lies from the result. G05 has the same geometry.

| Part | Triangles | Mean error | 99% of the surface within |
| --- | ---: | ---: | ---: |
| Airframe | 11,991 | 0.1 cm | 0.4 cm |
| Airframe | 5,995 | 0.3 cm | 1.6 cm |
| **Airframe, light** | **3,996** | 0.6 cm | **3.1 cm** |
| Airframe | 2,497 | 1.8 cm | 14.1 cm |
| Landing gear | 22,450 | 0.1 cm | 0.3 cm |
| **Landing gear, medium** | **11,224** | 0.2 cm | **0.7 cm** |
| **Landing gear, light** | **4,676** | 0.5 cm | **2.3 cm** |
| Landing gear | 2,876 | 2.2 cm | 11.5 cm |

Below about 4,000 triangles the airframe loses its shape. The same happens to the gear below about 4,700. Going lower needs gear modeled by hand.

**Changed from the first idea:** the medium version was going to use the base model's own gear. That gear is modeled fully extended and reaches 0.45 m below the parked ground plane. The aircraft would jump by that much at the swap. Medium and light therefore use reduced copies of the new gear in the parked position.

## When to swap

### By size on screen, for parked aircraft

Use pixels per metre, not distance. The simulation uses long lenses, and a far aircraft can fill the screen.

```text
s = screen height in pixels / (2 × tan(vertical field of view / 2) × distance)
```

| Change | At s | Distance on a 1080-line screen, 35° view | Reason |
| --- | ---: | ---: | --- |
| Light to medium | above 32 | under 53 m | 3.1 cm is one pixel |
| Medium to light | below 27 | over 63 m | Gap prevents flicker between versions |
| Medium to full | above 143 | under 12 m | 0.7 cm is one pixel |
| Full to medium | below 120, and parked | over 14 m | Same |

### By motion

1. Load and compile the full aircraft at startup and keep it hidden. This avoids a stall at the swap.
2. When an aircraft gets a motion command, place the full version with the same matrix and the parked pose.
3. In one frame, hide the light or medium copy and show the full one.
4. Start the motion in the next frame.
5. After it stops, blend every control back to the parked pose. Swap back only when it matches.

A full aircraft that is moving never swaps, at any size on screen. Keep two or three full aircraft in a pool. That covers one launch, one landing and one aircraft taxiing.

## The shared parked pose

| Control | Value |
| --- | --- |
| `wing_fold` | 1 |
| `main_compress`, `nose_compress` | 0.8 |
| All others | 0 |

All versions use the same origin: the parked ground plane, midway between the main wheels. The landing simulation ends with the nose strut at 0.77 because the aircraft is lighter. Step 5 above removes that 1 cm difference before the swap.

## How to draw them in Three.js

- **Light:** one `InstancedMesh` for the airframe, gear and dark canopy together. To hide one aircraft, swap its instance with the last one and lower `count`.
- **Medium:** three `InstancedMesh` objects, for painted airframe, gear and glass.
- **Full:** merge the 16 plain materials into one material with vertex colors. Each moving node then needs one draw call.
- **Aircraft numbers:** each instance needs its own number. Use a small number atlas and one offset per instance. [paint.py](../Source/markings/paint.py) has the position and size of every number.
- **Unreal Engine, later:** medium and light can serve as the parked mesh and its lower detail level. Full becomes the animated actor.

## Work plan

| Step | Work | Done when |
| --- | --- | --- |
| 1 | Finish the VFA-213 markings, stage 4 | **Done, G05.** They will be baked into every version. G06 adds lamp lenses as separate `F18F_Light_*` objects: leave them out of the medium and light meshes and draw the few parked aircraft lights from the `lamps` list |
| 2 | **Full:** merge plain materials, keep the nodes | 80 draw calls or fewer. Poses match G06 within 1 mm |
| 3 | **Medium:** export the parked pose, remove hidden faces, reduce, merge | 28,000 triangles or fewer. 99% of the surface within 0.7 cm |
| 4 | **Light:** reduce, clean up the canopy and fold by hand, bake one color map | 9,000 triangles or fewer. 99% within 3.1 cm, no visible dents at 53 m |
| 5 | Swap manager and pool in Three.js | Recorded swap shows no jump. Difference between frames stays under 1 pixel |
| 6 | Place aircraft on the ship from deck photographs | No clash with the island, lifts, landing area or each other |
| 7 | Speed test on a phone and a laptop | 24 aircraft, 30 fps on the phone. Report the real figures |
| 8 | Register the first Timelapse round with aircraft, following [Timelapse/README.md](../../../Timelapse/README.md) | Manifest, frame and index pushed with the models |

## Risks

| Risk | Response |
| --- | --- |
| Light aircraft lose too much color detail with one 1024 map | Try 2048. It is loaded once for all of them |
| Instances cannot be sorted for see-through canopies | Light uses a solid dark canopy. Medium has few aircraft |
| 80 draw calls for each full aircraft is still high on phones | Limit the pool to two on small screens |
| Folded width differs from the published figure by 0.32 m | Correct the fold before step 3, because it affects deck spacing |
