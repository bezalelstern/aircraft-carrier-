# USS Gerald R. Ford | D08 web export

**23 December 2026** · Built on [D07](Ford-D07.md) · Audit items X-01, X-03 and H-26

D08 prepares the ship for Three.js. The ship's shape and dimensions are unchanged from D07.

![Viewer](../Previews/D08/Ford-D08-Viewer.jpg)

## Files

| File | Use | Triangles | Size |
| --- | --- | ---: | ---: |
| [Models/Ford-D08.blend](../Models/Ford-D08.blend) | Editing | 1,029,190 | 14.7 MB |
| [Archives/Ford-D08-full-glb.zip](../Archives/Ford-D08-full-glb.zip) | Close-ups, starting point for Unreal Engine | 1,029,034 | 60.3 MB unpacked |
| [Web/Ford-D08-web.glb](../Web/Ford-D08-web.glb) | Three.js | 463,178 | 3.05 MB |
| [Web/Ford-D08-Viewer.html](../Web/Ford-D08-Viewer.html) | Offline viewer in one file | 463,178 | 4.7 MB |

`Web/index.html` is the readable source of the viewer. It loads Three.js 0.180.0 from a CDN and needs a web server.

## Changes to the model

- **H-26, merged markings:** 36 stacked marking meshes became 13, one per color for the deck and for each lift. The colors no longer overlap, so they cannot flicker against each other. The replaced meshes are in the hidden collection `99H D08 | superseded marking layers`.
- **Export surface:** the hidden collection 48 holds a flush deck sheet for the web build.
- Tie-downs and all relief remain at full detail in the Blender file and in the full GLB.

## Simplified in the web GLB only

- **Deck surface:** paint, catapult tracks and blast deflectors are cut into one flat sheet at deck height. This removes 1 to 5 cm of relief. Shuttles, hinges, wires and sheaves stay three-dimensional.
- **4,134 tie-downs:** each is two flat hexagons with the original diameter. They use 7.1% of the triangles. The full model spends 53% on them.
- **1,500 catapult studs:** one flat hexagon each.

Every other part has the same triangles as the full GLB.

![Full and web GLB from the same cameras](../Previews/D08/Ford-D08-Full-vs-Web.jpg)

In seven matched views, fewer than 1% of pixels differ clearly between the two files. Differences become visible when the camera is close to the deck surface.

## Using it in Three.js

```js
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
const {scene: ship} = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync('Ford-D08-web.glb')
```

- **Axes:** metres, Y up, bow toward +X, starboard toward +Z. The stern is near X 0, the waterline at Y 0 and the deck at Y 20.
- **Parts:** the root `CVN78_Ford` has 21 named children, such as `Hull`, `FlightDeck`, `Island` and `Mast`. Each is one draw call.
- **Lifts:** `Lift_StarboardAft`, `Lift_StarboardForward` and `Lift_PortAft` have their own origins at deck height, ready to be animated.
- **Depth precision:** raise the camera near plane with distance, as the viewer does. A fixed near plane of 0.1 m can make small parts flicker from afar.
- **Materials:** colors are vertex colors on one non-metallic material. There are no textures.

## Checks

- All 5,648 visible meshes are closed, correctly oriented and connected to the ship.
- The uncompressed web GLB and the full GLB pass glTF Validator with no errors or warnings. The compressed file has no errors, but the validator cannot inspect the `EXT_meshopt_compression` data. The viewer decoded and drew it correctly.
- The timeline manifest shows 13 meshes added, 36 removed and 5,635 unchanged. No island mesh changed, so the D07 match score of 88 was not measured again.

## Still open

- **Frame rate:** not yet measured on a real GPU, because the build machine has none. Open the viewer, press **Measure frame rate** and record the result here.
- **Ocean scene:** the ship is not yet placed in the shared Three.js ocean (S16C).
- **Unreal Engine:** the full GLB has not been imported there.

## Rebuild

From a `Scripts` folder set up as described in the [D07 report](Ford-D07.md#rebuild):

```sh
python run_script.py ../Models/Ford-D07.blend d08.py
python run_script.py ../Models/Ford-D08.blend export_d08.py web
python run_script.py ../Models/Ford-D08.blend export_d08.py full
node pack.mjs ../Models/Ford-D08-web.glb Ford-D08-web.glb ../Models/Ford-D08-full.glb
python standalone.py ../../Web Ford-D08-Viewer.html
```

The packing step needs `@gltf-transform/core`, `@gltf-transform/extensions`, `@gltf-transform/functions`, `meshoptimizer` and `gltf-validator`. The standalone step needs `esbuild` and `three@0.180.0`. Place the packed GLB beside `Web/index.html` before the last step.
