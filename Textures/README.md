# Shared texture maps

Two seamless 1024 px sets for the CVN-78 materials. `Paint` covers 4 m and `NonSkid` covers 2 m.

| Map | Content |
| --- | --- |
| BaseColor | Neutral detail in sRGB with a linear mean of 0.8. The material factor supplies the color |
| Normal | Tangent space, OpenGL (+Y). Unreal Engine expects DirectX (-Y), so flip green if you import these files by hand |
| ORM | Red: occlusion. Green: roughness with a mean of 0.75. Blue: 1.0, controlled by the metallic factor |

Derived from Poly Haven scans [green_metal_rust](https://polyhaven.com/a/green_metal_rust) and [asphalt_floor](https://polyhaven.com/a/asphalt_floor), both [CC0](https://polyhaven.com/license). The non-skid ridges are generated. Rebuild with `Source/D/textures.py`.

## Tow tractor

`Tractor_BaseColor`, `Tractor_Normal` and `Tractor_ORM` (2048 px) belong to the web shape of the A/S32A-49 tractor. They are baked from the detailed model and use its own UV layout. Rebuild with `Source/D/bake_tractor.py`. `Tractor_Light_BaseColor` and `Tractor_Light_ORM` (512 px) belong to the light tractor for distant views. Rebuild them with `Source/D/light_tractor.py`.

## Wear maps

`Wear_Deck`, `Wear_Hull` and `Wear_Island` replace the BaseColor tile on worn materials and use the second UV set. They hold the ratio worn / clean paint times 0.8, in sRGB. `Wear_Deck` is derived from U.S. Navy photo [DVIDS 7694421](https://www.dvidshub.net/image/7694421), a work of the U.S. government. Its use does not imply endorsement. Rebuild with `Source/D/wear/wearmaps.py`. Round E04 changes the landing area: `Source/D/wear_e04.py` reads `Wear_Deck_D14.jpg`, the map used up to E02, and writes `Wear_Deck.jpg`.

## Hull plating

`HullPlate_Normal` (2048 px) and `HullPlate_ORM` (1024 px) cover 14.64 m, which is twelve frames. They hold the welds, the sag of the plates and the paint relief. The first UV set of the hull uses them. Rebuild with `Source/D/hullplate.py`.

From round F01, `Wear_Hull` is 8192 × 2048 and comes from `Source/D/wear_hull.py`. Below 2.3 m it holds a quarter of the paint ratio, and the material `Boot-Top Hull` is four times brighter to match.
