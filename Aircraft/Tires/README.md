# Aircraft tires

One tire for all aircraft on deck, in the sizes of each wheel. Made for the F/A-18F in round G08 and then put on the E-2D, MH-60R and MH-60S in round W05.

![Before and after](Previews/Tires-Before-After.jpg)

| File | Content |
| --- | --- |
| `Source/tire.py` | Shape: tread with four grooves, round shoulder, bulged side wall, bead. Sizes, four levels of detail, and `press`, which flattens the tire on the deck |
| `Source/paint.py` | Paint in three images: worn ribs, scuffs, dust, raised letters, red slip marks. The words are generic, there is no maker's name |
| `Web/Tire-*.webp` | Color, normal and roughness, 1024 x 512, 0.1 MB together. All aircraft share them |
| `Source/fit_f18.py` | Replaces the tires of the F/A-18F: G07 to G08, rigged, parked and catapult |
| `Source/fit_wing.py` | The same for the air wing: W04 to W05 rigged, W02 to W05 parked |

The models for the web hold only the shape, under the material name `Tire`. [Ocean/tires.js](../../Ocean/tires.js) adds the paint.

| Wheel | Radius, m | Width, m | Pressed by, mm | Source of the size |
| --- | ---: | ---: | ---: | --- |
| F/A-18F main | 0.406 | 0.292 | 48 | 32 x 11.5-15 |
| F/A-18F nose | 0.279 | 0.168 | 14 | 22 x 6.6-10 |
| E-2D main | 0.457 | 0.256 | 45 | 36 x 11, on the wheel of the model |
| E-2D nose | 0.306 | 0.172 | 25 | Size of the model |
| MH-60 main | 0.336 | 0.254 | 23 | 26 x 10-11 |
| MH-60R tail, MH-60S tail | 0.202, 0.227 | 0.132, 0.152 | 24 | Size of the model |

## How a tire meets the deck

- **Parked:** the flat footprint and the bulge above it are in the mesh.
- **Turning:** the vertex shader stops the rubber at the deck in every frame. In the air the tire is round.
- **Weight:** the F/A-18F keeps its strut animation, and the tires give way as the struts take the load. An E-2D stands 16 mm and an MH-60 20 mm lower than before.
- **Shadow:** a small dark patch lies under every wheel, parked or moving.

The amount of flattening is chosen by eye from photographs, not calculated from pressure and load.

## Rebuild

```sh
python Source/paint.py /tmp/tex             # then save the three PNG files as WebP in Web
python Source/fit_f18.py ../F18F/Models
python Source/fit_wing.py ../AirWing/Models /tmp/wing
```

Then export and compress as described in [F18F](../F18F/README.md) and [AirWing](../AirWing/README.md).
