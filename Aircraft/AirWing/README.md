# E-2D Hawkeye and MH-60 Seahawk

Three parked types of the air wing: **E-2D** of VAW-124, **MH-60R** of HSM-70 and **MH-60S** of HSC-9. They stand on ship E02 in film round D21 and at sea in round S45. No moving parts.

![E-2D and MH-60 on the bow, layout A](Previews/Layout-A-Bow.jpg)

## Files

| File | Content |
| --- | --- |
| `Models/E2D.blend`, `MH60R.blend`, `MH60S.blend` | Full detail |
| `Models/AirWing-W01.blend` | Near and light versions |
| `Web/AirWing-W01-web.glb` | The same for Three.js, 3.3 MB, needs the meshopt decoder |
| `Source/build.sh` | Rebuilds everything from the source files |

| Triangles | Full | Near | Light |
| --- | ---: | ---: | ---: |
| E-2D, wings folded | 82,981 | 41,399 | 6,897 |
| MH-60R, blades spread / folded | 216,794 / 217,992 | 36,000 | 4,580 |
| MH-60S, blades spread / folded | 203,472 / 204,368 | 36,000 | 4,580 |

Near and light share the origin, pose and textures. The sea viewer swaps them by size on screen: near above 32 pixels per metre, light below 27. [Comparison at the swap size](Previews/Near-and-Light.jpg).

## What changed from the downloaded models

- **E-2D:** scaled to the published length of 17.60 m. The propellers were 10% too small and the span 3% too short, both corrected. Wings folded along the skewed hinge, landing gear settled on the deck. VAW-123 and USS Enterprise markings replaced by VAW-124, AJ and USS Gerald R. Ford.
- **MH-60R:** old markings replaced by HSM-70, AJ and NAVY. The folded version has all four blades aft on support poles and the tail turned to port.
- **MH-60S:** made from the Army UH-60A of the same author. Navy gray, red crosses and Army lettering removed, infrared turret added under the nose, HSC-9 markings.

## Checks

- [E-2D against photo 7694418](Previews/E-2D-Photo-Comparison.jpg): the points used to solve the position agree within 1.5 pixels, and the outline of the folded wings matches.
- [All positions against the overhead photo 7694421](Previews/Overhead-Photo-Comparison.jpg).
- [Clearance test](../../Checks/D21/aircraft-clearance.txt): no contact with the ship, the tractors or other aircraft in both layouts. Wheels stand within 6 cm of the deck.
- The GLB passes the Khronos validator without errors. The meshopt extension itself is outside its scope.

## Estimates

- Aircraft numbers 601, 602, 610, 613, 701 and 704 are invented. Number 600 is in the photo.
- The overhead photo does not show which helicopters are MH-60R and which are MH-60S. The folded one is an MH-60S, because its tail wheel sits at the end of the boom. The other three are assumptions.
- One helicopter in the photo has a dark blue tail with yellow marks. The pattern here is simplified and the squadron is assumed.
- The fold angle of the tail and the shape of the blade poles are estimates.
- The MH-60S keeps the Army fuselage of its source. Smaller Navy differences, such as the rescue hoist, are missing.

Sources and terms: [LICENSE.md](LICENSE.md).
