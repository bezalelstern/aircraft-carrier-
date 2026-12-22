# USS Gerald R. Ford · CVN-78

[Open the C08 Blender model](Models/Ford-C08.blend) · [C08 report](Docs/Ford-C08.md) · [Comparison gallery](Previews/C08) · [Original reference index](Ford/START.html)

![Starboard comparison](Previews/C08/Ford-C08-Starboard.jpg)

The editable ship targets Three.js first, with Unreal Engine as a possible later target. Use Blender 4.3.2 in Solid mode with object colors. The model uses metres, +X forward, +Y port and waterline Z = 0. Geometry follows photographic estimates. No materials are assigned.

## Restore the project and GLB files

From a full clone or an extracted GitHub source ZIP, run the following command with Python 3.12 or newer.

```sh
python restore_c08.py
```

The script checks the 27 parts under Parts/C08 and creates snapshot without overwriting an existing directory. Open snapshot/C08/Models/Ford-C08.glb for the latest static export. The GLB was reimported in Blender. Browser performance remains untested.

| Directory under snapshot | Contents |
| --- | --- |
| Ford-B02-B04 and Ford-B05 | Edge galleries, ledges and deck fittings |
| Ford-C01-C03 and Ford-C04-C06 | Island, bridge, mast, reference photographs and cameras |
| A09-A10 | Hull revisions, section measurements and integrated model |
| C07 | Port bridge, revised number and gallery details |
| C08 | Starboard and aft platforms, full ship, scripts, comparisons and validation |

Read the source credits in the corresponding reference folders. The [B01 model](Models/Ford-B01.blend), earlier passes and original reference collection remain in the repository. Run `python restore.py` separately to reconstruct Archives/Ford-UE5.zip and References/ref.pdf from the earlier parts. Open Ford/START.html locally for the original gallery.
