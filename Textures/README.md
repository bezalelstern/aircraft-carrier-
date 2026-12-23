# Shared texture maps

Two seamless 1024 px sets for the CVN-78 materials. `Paint` covers 4 m and `NonSkid` covers 2 m.

| Map | Content |
| --- | --- |
| BaseColor | Neutral detail in sRGB with a linear mean of 0.8. The material factor supplies the color |
| Normal | Tangent space, OpenGL (+Y). Unreal Engine expects DirectX (-Y), so flip green if you import these files by hand |
| ORM | Red: occlusion. Green: roughness with a mean of 0.75. Blue: 1.0, controlled by the metallic factor |

Derived from Poly Haven scans [green_metal_rust](https://polyhaven.com/a/green_metal_rust) and [asphalt_floor](https://polyhaven.com/a/asphalt_floor), both [CC0](https://polyhaven.com/license). The non-skid ridges are generated. Rebuild with `Source/D/textures.py`.
