# USS Gerald R. Ford | Rounds D10 to D13, materials

**23 December 2026** · Built on [D08](Ford-D08.md) · Target: Three.js first, Unreal Engine later

All 5,648 visible meshes now have one of 19 physically based materials and real-scale UVs. Geometry is unchanged from D08.

![Island with materials](../Previews/D13/Ford-D13-island.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Models/Ford-D13.blend](../Models/Ford-D13.blend) | Editing, textures packed | 22 MB |
| [Web/Ford-D13-web.glb](../Web/Ford-D13-web.glb) | Three.js, 463,178 triangles, 92 draw calls | 8.67 MB |
| [Web/Ford-D13-Viewer.html](../Web/Ford-D13-Viewer.html) | Offline viewer in one file | 12 MB |
| [Archives/Ford-D13-full-glb.zip](../Archives/Ford-D13-full-glb.zip) | Unreal Engine and close-ups, 1,029,034 triangles | 65.5 MB unpacked |
| [Textures](../Textures) | Six shared 1024 px maps | 1.9 MB |

## Rounds

| Round | Change |
| --- | --- |
| D10 | Material library, two texture sets and UVs on every mesh |
| D11 | Hull, sponsons, stern and boot-top, 1,343 meshes |
| D12 | Flight deck, markings, catapults, lifts and deflectors, 232 meshes |
| D13 | Island, mast and deck edge, 4,073 meshes |

## Materials

| Name | Texture set and tile | Base color | Roughness | Basis |
| --- | --- | --- | ---: | --- |
| Haze_Gray | Paint, 4 m | `#848A8C` | 0.48 | Chip 26270, hull and island paint |
| Gear_Gray | Paint, 4 m | `#5C6165` | 0.60 | Est, equipment darker than the hull paint |
| Non-Skid | Non-skid, 2 m | `#65676A` | 0.92 | Worn 36076: 1.6 times lighter and less blue, from the photo tone |
| Deck_Gray | Non-skid, 2 m | `#5A5C5E` | 0.90 | Worn 36076, galleries and walkways |
| Blast_Deflector | Non-skid, 2 m | `#5E5654` | 0.80 | Photo 7694421, 0.73 of the deck tone |
| Marking_White | Non-skid, 2 m | `#CBCBC8` | 0.85 | Worn 37875 |
| Marking_Gray | Non-skid, 2 m | `#A2A3A3` | 0.88 | Est, faded white lines |
| Marking_Yellow | Non-skid, 2 m | `#DB9900` | 0.85 | Worn 33538 |
| Marking_Red | Non-skid, 2 m | `#962932` | 0.85 | Worn 31136 |
| Bottom_Red | Paint, 4 m | `#773834` | 0.70 | Est, antifouling red |
| Boot-Top_Black | Paint, 4 m | `#272728` | 0.55 | Est, 27040 family |
| Bare_Steel | Paint, 4 m | `#ADACAA` | 0.50 | Est, worn steel |
| Radome_Gray | Paint, 4 m | `#9DA1A3` | 0.36 | Photos 7694413 and 17: domes, radar faces and rafts, lighter than the island paint |
| White_Gear | Paint, 4 m | `#CED0CE` | 0.40 | Est, sheave covers, whips and signs |
| Buff_Deck | Non-skid, 2 m | `#777068` | 0.88 | Photo 7694418: port quarter deck, tone relative to the flight deck |
| Glass | None | `#1D2429` | 0.06 | Est, dark interior behind glass |
| Lamp_Glass | None | `#E1E5E7` | 0.12 | Est |
| Rubber | None | `#242424` | 0.85 | Est, fenders and nets |
| Dark_Interior | None | `#1F2224` | 0.90 | Est, recesses |

- **Chip** values follow FED-STD-595, the U.S. government color standard. MIL-PRF-24667 names 36076 as the dark gray for non-skid.
- **Worn** values start from the chip and move toward the photographs. The project's solved cameras were used to sample known surfaces in the photos.
- **Est** marks an estimate without a measurement.

## What the photographs changed

| Surface | Before | Now | Evidence |
| --- | --- | --- | --- |
| Hull and island paint | About twice as bright as the standard | Haze gray 26270 | FED-STD-595 |
| Flight deck | Blue-gray | Near-neutral gray, 1.6 times lighter than the 36076 chip | Photos 7694421 and 7694418 |
| Blast deflectors | Sand | Dark gray-brown. **Wrong, corrected in [D14](Ford-D14.md):** the sample mixed tan panels with soot | Photo 7694421 |
| Radomes, radar faces, rafts | White or mid gray | Light gray | Photos 7694413 and 17 |
| Port quarter deck | Tan | Buff, measured against the flight deck | Photo 7694418 |

The photo tones depend on exposure, haze and weather. In the overhead photo the deck reads up to 2.8 times lighter than the chip if the markings are at 0.6 reflectance. The value used lies between the chip and that upper bound. Raw samples are in [Checks/D13/photo-tones.txt](../Checks/D13/photo-tones.txt).

## Textures

| Set | Source |
| --- | --- |
| Paint | Poly Haven [green_metal_rust](https://polyhaven.com/a/green_metal_rust), CC0. Color removed and large scratches softened so the tile does not repeat visibly |
| Non-skid | Poly Haven [asphalt_floor](https://polyhaven.com/a/asphalt_floor), CC0, for the grit. Rolled ridges were generated in code |

The files came from a public GitHub mirror of Poly Haven. Each download matches the SHA-256 in the mirror's list. Manufacturer data describes rolled non-skid as roughly parallel ridges. The ridge spacing of 21 mm and height of 1.8 mm are estimates.

## Checks

- The timeline manifests show no added, removed, moved or reshaped mesh in D10 to D13.
- 92% of the surface area keeps its texture scale within 10%. Steeply sloped faces stretch by up to 1.7 times.
- The uncompressed web GLB and the full GLB have no glTF Validator errors. They have 73 and 75 warnings, all of one kind: tangents are not stored and are generated by the engine.
- The match score of 88 measures shape, so it was not measured again.

## Unreal Engine

Not tested yet, because the build machine has no Unreal Engine. The full GLB is prepared for it:

1. Unzip `Ford-D13-full-glb.zip` and drag the GLB into the Content Browser.
2. Check that the ship is about 337 m long. glTF uses metres and Unreal uses centimetres, and the importer should convert.
3. Check that the materials arrive with base color, normal and roughness textures, and that the lifts are separate parts.
4. If normals look faceted, turn on tangent generation in the import settings.

Colors are stored in the materials and not in vertex colors, so they do not depend on a custom shader.

## Still open

- **Wear**, done in [D14](Ford-D14.md): rust streaks, tire marks, stains and the patches of older, warmer paint seen in the 2023 photos.
- **Marking joints**, closed in D14: hairline gaps show at close range where some white deck markings meet.
- **Frame rate** on a real GPU.
- **Film:** the Timelapse capture shows flat colors only. Textured stills from the same camera rig are in [Previews/D13](../Previews/D13) for the final film.

## Rebuild

`textures.py` makes the maps. Then, from a `Scripts` folder with a `Textures` folder beside it:

```sh
python run_script.py ../Models/Ford-D08.blend d10.py
python run_script.py ../Models/Ford-D10.blend dmat.py D11 hull "Hull materials"
python run_script.py ../Models/Ford-D11.blend dmat.py D12 deck "Flight deck materials"
python run_script.py ../Models/Ford-D12.blend dmat.py D13 island,edge "Island and deck-edge materials"
python run_script.py ../Models/Ford-D13.blend export_mat.py D13 web
```

To change a color, edit `matlib.py` and run the rounds again.
