# USS Gerald R. Ford · CVN-78

**Integrated viewer** · [Flight Deck](apps/experience/README.md) · [Version registry](config/versions.json) · [Review frame](Timelapse/Frames/I09.jpg)

[Open the F05 Blender model](Models/Ford-F05.blend) · [Web viewer](Web/Ford-F05-Viewer.html) · [F05 hangar look report](Docs/Ford-F05.md) · [F04 hangar report](Docs/Ford-F04.md) · [F03 island wear report](Docs/Ford-F03.md) · [F02 weapons and sensors report](Docs/Ford-F02.md) · [F01 hull and stern report](Docs/Ford-F01.md) · [E04 recovery gear report](Docs/Ford-E04.md) · [E02 launch gear report](Docs/Ford-E02.md) · [Q01 tow tractors report](Docs/Ford-Q01.md) · [E01 lifts report](Docs/Ford-E01.md) · [D15 to D18 report](Docs/Ford-D18.md) · [Wear report](Docs/Ford-D14.md) · [Materials report](Docs/Ford-D13.md) · [D08 report](Docs/Ford-D08.md) · [D07 report](Docs/Ford-D07.md) · [C08 audit](Docs/Audit-C08.md) · [Construction film pipeline](Timelapse/README.md) · [Comparison images](Previews/D07) · [Original reference index](Ford/START.html)

**Aircraft and simulation:** [arrested landing on E04](Landing/README.md) · [aircraft on deck, two layouts](Aircraft/Layout/README.md) · [F/A-18F Super Hornet](Aircraft/F18F/README.md) · [E-2D Hawkeye and MH-60 Seahawk](Aircraft/AirWing/README.md) · [lights and afterburner viewer](Aircraft/F18F/Docs/Lights-and-Afterburner.md) · [flight deck simulation](Simulation/README.md) · [plan for three aircraft versions](Aircraft/F18F/Docs/Versions.md)

**Sea:** [ocean simulation with the current ship](Ocean/README.md) · run round S52 with `python3 Timelapse/Scripts/assets.py fetch S52`, then open Timelapse/Snapshots/S52.html · [Hawkeye wing fold](Aircraft/AirWing/E2D-Wing-Fold.html)

![Photographs, model D14 and model D18](Previews/D18/Ford-D18-Compare-Stern-Port.jpg)

D07 corrects the C08 model against U.S. Navy photographs. It scores 88 out of 100 on the project's photo match test. C08 scores 28. D08 keeps the same shape and adds a GLB for Three.js. D10 to D13 add physically based materials based on Navy color standards and photo measurements. D14 adds wear mapped from March 2023 photographs. Download the web viewer and open it in a browser. D15 to D18 correct the island, bow, stern and deck-edge galleries after an independent photo review. E01 makes the three aircraft lifts move. Q01 adds nine tow tractors to the flight deck. E02 makes the blast deflectors rise and the catapult shuttles move.

## Aircraft and flight simulation

![Launch and landing simulation](Simulation/Previews/Ford-F18F-Simulation.jpg)

An F/A-18F with working gear, wing fold and control surfaces launches from catapult 2 and lands on the arresting wires. Download [Simulation/Ford-F18F-Simulation.html](Simulation/Ford-F18F-Simulation.html) and open it in a browser.

The aircraft uses an airframe by bohmerang under CC BY-NC-SA 4.0. The files that contain it are for **non-commercial use only**. See the [license and credits](Aircraft/F18F/LICENSE.md). The ship files in Models are separate and do not contain the aircraft. The construction film snapshots D19 and later do. The parked E-2D is based on a model under CC BY 4.0, the MH-60R and MH-60S on CC0 models: [credits](Aircraft/AirWing/LICENSE.md).

## Development workflow

Each round ends with a full Blender snapshot registered in the shared timeline. Follow [Timelapse/README.md](Timelapse/README.md). A round is complete only when its manifest, frames and index are pushed with the model changes. New objects need a unique `tl_id`. [Source/D/tag_ids.py](Source/D/tag_ids.py) assigns them.

The editable ship targets Three.js first, with Unreal Engine as a possible later target. Use Blender 4.3.2 in Solid mode with object colors. The model uses metres, +X forward, +Y port and waterline Z = 0. Geometry follows photographic estimates. From D13 on, use Material Preview to see the materials.

## Restore the C08 project and GLB files

The earlier [C08 model](Models/Ford-C08.blend) and [C08 report](Docs/Ford-C08.md) are unchanged.

From a full clone or an extracted GitHub source ZIP, run the following command with Python 3.12 or newer.

```sh
python restore_c08.py
```

The script checks the 27 parts under Parts/C08 and creates snapshot without overwriting an existing directory. Open snapshot/C08/Models/Ford-C08.glb for the C08 static export. The GLB was reimported in Blender. Browser performance remains untested.

| Directory under snapshot | Contents |
| --- | --- |
| Ford-B02-B04 and Ford-B05 | Edge galleries, ledges and deck fittings |
| Ford-C01-C03 and Ford-C04-C06 | Island, bridge, mast, reference photographs and cameras |
| A09-A10 | Hull revisions, section measurements and integrated model |
| C07 | Port bridge, revised number and gallery details |
| C08 | Starboard and aft platforms, full ship, scripts, comparisons and validation |

Read the source credits in the corresponding reference folders. The [B01 model](Models/Ford-B01.blend), earlier passes and original reference collection remain in the repository. Run `python restore.py` separately to reconstruct Archives/Ford-UE5.zip and References/ref.pdf from the earlier parts. Open Ford/START.html locally for the original gallery.
