# F/A-18F Super Hornet

A two-seat Super Hornet for the flight deck of CVN-78, with working landing gear, control surfaces, folding wings, canopy, arresting hook, exterior lights and afterburners. Current round: **G06**, painted as aircraft 202 of VFA-213, tail code AJ.

![G06 by day and at night](Previews/F18F-G06-Day-Night.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [F18F-Lights-Afterburner.html](F18F-Lights-Afterburner.html) | **Start here.** Lights, afterburner and engine sound by day and at night. Works offline | 5.4 MB |
| [Models/F18F-G06.blend](Models/F18F-G06.blend) | Current model, for editing. 279,000 triangles | 37.4 MB |
| [Web/F18F-G06-web.glb](Web/F18F-G06-web.glb) | Three.js. 153,536 triangles, 196 draw calls or 182 with the lights off, 98 nodes | 3.2 MB |
| [Web/F18F-rig.json](Web/F18F-rig.json) | Pose tables that move the web model. Same movements for G04 to G06 | 0.1 MB |
| [Models/F18F-G05.blend](Models/F18F-G05.blend), [web copy](Web/F18F-G05-web.glb) | Earlier round: VFA-213 markings. Used by the flight deck simulation | 37.2 MB |
| [Models/F18F-G04.blend](Models/F18F-G04.blend), [web copy](Web/F18F-G04-web.glb) | Earlier round: moving surfaces, no squadron markings | 33.7 MB |
| [Models/F18F-G03.blend](Models/F18F-G03.blend) | Earlier round: landing gear | 33.6 MB |
| [Models/F18F-G02.blend](Models/F18F-G02.blend) | Earlier round: calibrated airframe | 30.7 MB |

**Documents:** [controls and rig](Docs/Rig.md) · [lights and afterburner](Docs/Lights-and-Afterburner.md) · [build log](Docs/Build-Log.md) · [plan for the full, medium and light versions](Docs/Versions.md) · [reference data and variant rules](Docs/Variants.md) · [license and credits](LICENSE.md)

> The airframe is licensed for **non-commercial use only**. Read [LICENSE.md](LICENSE.md) before you share it.

## Status

| Stage | Status |
| --- | --- |
| 1. Calibration to F/A-18F photos | Done, G02 |
| 2. Landing gear, doors and wheel bays | Done, G03 |
| 3. Control surfaces, wing fold, canopy, arresting hook | Done, G04 |
| 4. VFA-213 markings, tail code AJ | Done, G05 |
| Lights, nozzles and afterburner | Done, G06. The flight deck simulation does not use them yet |
| 5. Full, medium and light versions, placement on deck, Timelapse round | Next. [Plan](Docs/Versions.md) |
| 6. Catapult launch and arrested landing | First version done: [Simulation](../../Simulation/README.md) |

The aircraft is not part of the ship model yet. The ship models are unchanged, so no Timelapse round was recorded. Stage 5 places aircraft on the deck and is the first round to register.

## Open and move it

Open `F18F-G06.blend` in Blender 4.3. Play the timeline to see both demos: the gear in frames 1 to 337 and the other parts in frames 345 to 765. To pose by hand, unlink the action on `F18F` or `F18_Gear` and change its custom properties. [Rig.md](Docs/Rig.md) lists them.

Axes are the same as the ship: metres, +X forward, +Y port, +Z up. The origin is on the parked ground plane, midway between the main wheels.

## Rebuild from source

You need Python 3.11 with `pip install bpy==4.3.0 "numpy<2" scipy opencv-python cairocffi`, and Node 22 for the web files. Each script starts from the result of the one before.

```sh
cd Aircraft/F18F/Source
python calibration/calib.py /path/to/F-18.blend G02.blend   # original file from the Sketchfab download
python gear/build.py G03.blend                              # reads Models/F18F-G02.blend
python surfaces/g4.py G03.blend G04.blend
python markings/build.py G05.blend 202                      # reads Models/F18F-G04.blend. Any three digits work
python lights/build.py G06.blend                            # reads Models/F18F-G05.blend
cd web && npm install
python export_f18.py ../../Models/F18F-G06.blend build      # writes build/rig.json and a raw GLB
node pack.mjs build/f18raw.glb ../../Web/F18F-G06-web.glb
cd ../../Viewer && python standalone.py ../F18F-Lights-Afterburner.html
```

On 23 December 2026 the chain up to G04 was run from the original download. All three Blender rounds matched the files in `Models` vertex for vertex. G05 changes only the color texture. G06 adds lights, nozzles and the exhaust interior. The original `F-18.blend` is not stored here, because G02 already contains it. Its SHA-256 is `d39dbf05e03de8a97dadaf7ce4d78d49df6e3e8a0ce4756c8a3f60ff89587285`.

| Source folder | Contents |
| --- | --- |
| `calibration` | Camera solves from three photos, scale and origin |
| `gear` | Kinematics, solver results, model, doors, bays, clash checks |
| `surfaces` | Cuts, hinges, wing fold, canopy, hook, clash checks |
| `markings` | Camera solves from two photos, lettering, lion drawing, texture painting |
| `lights` | Lens finder, nozzle and exhaust, Blender jet, render script |
| `web` | GLB export, pose tables, compression |
| `versions` | Measurements behind the version plan |
