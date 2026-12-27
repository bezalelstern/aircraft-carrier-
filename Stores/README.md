# Weapons, weapons carts and the holdback bar

Round I35, asked for by Bezalel on 27 December 2026. Outside shape and paint only.

![Carts beside the parked MH-60S](../Previews/I35/Stores-carts.jpg)

| File | Use |
| --- | --- |
| [Source/build.py](Source/build.py) | Builds everything from code, no download inside |
| [Source/pack.mjs](Source/pack.mjs) | Packs the web file |
| [Models/Stores-Q03.blend](Models/Stores-Q03.blend) | All parts in Blender |
| [Web/Stores-Q03-web.glb](Web/Stores-Q03-web.glb) | 0.26 MB, near and light version of each part |
| [Carts.json](Carts.json) | Place, heading and load of the seven carts |
| [../Ocean/stores.js](../Ocean/stores.js) | Draws them and moves the bars |

## Parts

| Part | Triangles, near / light | Size | How sure |
| --- | ---: | --- | --- |
| AIM-9X | 1,340 / 382 | 3.02 m long, 0.127 m thick | Published. Front fins from pictures |
| AIM-120C | 1,636 / 504 | 3.66 m, 0.178 m | Published |
| GBU-12, laser guided | 1,690 / 604 | 3.27 m, 0.273 m | Published. Rear wings folded |
| GBU-38, satellite guided | 1,248 / 434 | 2.35 m, 0.273 m | Published. Strakes from pictures |
| Cart MHU-191/M | 8,312 / 1,520 | Wheelbase 1.56 m, track 0.80 m | **Estimate**, about 10%. No published size found. Measured against the bomb in photo 1139495 |
| Cradles for one or two bombs | 928 / 320 | 0.88 m wide | Estimate from the same photo |
| Holdback bar | 1,048 / 360 | 1.54 m | Shape from photos, length **estimate** |

The published sizes are common reference values and were not looked up again for this round.

## In the viewer

- **Ship > Weapons on the aircraft:** Mixed, All armed or None. F/A-18F only.
- **Mixed** goes by the aircraft number, so an aircraft keeps its load when it is parked, towed or flown. The loads are made up. By the number divided by five, the rest means: 0 wing tip missiles, 1 GBU-38, 2 GBU-12, 3 air to air, 4 nothing.
- Weapons hang on the pylons and rails that the F/A-18F model already has. Wing tip missiles fold with the wings.
- **Carts:** seven at the places of the March 2023 photos, S1 to S7 of the deck equipment plan. S6 and S7 stand up to 1.9 m farther to starboard, clear of the MH-60S. Loads and draw bar directions are made up. Tractors and people go round them.
- **Holdback bar:** one lies behind the shuttle of each catapult. It comes up 2.7 s after the nose gear of an F/A-18F stopped there, while the holdback man kneels, and lets go when the catapult pulls.

## Limits

- The bar is not in the man's hands before the hook-up. The E-2D uses none.
- Carts do not roll, and nobody loads an aircraft yet.
- Weapons stay on after a flight. Weight and drag do not change.
- No drop tanks, targeting pod or loads for the MH-60.
- No writing on the weapons.
- Seen in software graphics only. Frame rate not measured on a phone or a real graphics card.

## Sources

- Cart from above: https://www.dvidshub.net/image/1139495/maritime-security-operations
- Bombs on a cart: https://www.dvidshub.net/image/9212418/petty-officer-3rd-class-edwards-and-airman-palmer-transport-gbu-12-guided-bomb-units
- Holdback bar, USS Gerald R. Ford: https://www.dvidshub.net/image/9485200/uss-gerald-r-ford-cvn-78-flight-deck-operations
- Cart in words: https://navyaviation.tpub.com/14313/css/Adu-488-E-Wing-Fin-And-Fuze-Adapter-213.htm
- How the bar is fixed: https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5732906
