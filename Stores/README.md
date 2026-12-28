# Weapons, fuel tanks, weapons carts and the holdback bar

Round I35, asked for by Bezalel on 27 December 2026. Outside shape and paint only.

![Carts beside the parked MH-60S](../Previews/I35/Stores-carts.jpg)

| File | Use |
| --- | --- |
| [Source/build.py](Source/build.py) | Builds everything from code, no download inside |
| [Source/pack.mjs](Source/pack.mjs) | Packs the web file |
| [Models/Stores-Q03.blend](Models/Stores-Q03.blend) | All parts in Blender |
| [Web/Stores-Q03-web.glb](Web/Stores-Q03-web.glb) | 0.4 MB, near and light version of each part |
| [Carts.json](Carts.json) | Place, heading and load of the seven carts, places of the three tanks on deck |
| [../Ocean/stores.js](../Ocean/stores.js) | Draws them and moves the bars |

## Parts

| Part | Triangles, near / light | Size | How sure |
| --- | ---: | --- | --- |
| AIM-9X | 1,340 / 382 | 3.02 m long, 0.127 m thick | Published. Front fins from pictures |
| AIM-120C | 1,636 / 504 | 3.66 m, 0.178 m | Published |
| GBU-12, laser guided | 1,690 / 604 | 3.27 m, 0.273 m | Published. Rear wings folded |
| GBU-38, satellite guided | 1,248 / 434 | 2.35 m, 0.273 m | Published. Strakes from pictures |
| Cart MHU-191/M | 12,136 / 3,376 | Wheelbase 1.56 m, track 0.80 m | **Estimate**, about 10%. No published size found. Measured against the bomb in photo 1139495 |
| Cradles for one or two bombs | 928 / 320 | 0.88 m wide | Estimate from the same photo |
| Fuel tank, 480 gallons | 1,084 / 264 | 4.70 m, 0.76 m | Length from the deck photos, thickness **estimate** |
| Release rack and sway braces | see `build.py` | 0.84 m | Places from the pylon mesh of the aircraft, shape from the photos below, small sizes **estimate** |
| Fillers between pylon and launcher | - | 1.1 m | The same braces. Close a slit of 1 to 2 cm in the aircraft model |
| Holdback bar | 1,048 / 360 | 1.54 m | Shape from photos, length **estimate** |

The published sizes are common reference values and were not looked up again for this round.

## In the viewer

- **Ship > Weapons on the aircraft:** Mixed, All armed or None. F/A-18F only.
- **Mixed** follows the flight plan, by the rules of [../Ocean/loads.js](../Ocean/loads.js). The mix is made up.
  - Of a wave of eight, four carry GBU-12, two GBU-38 and two are escorts with air to air missiles and tanks. Pairs by number carry the same.
  - The next wave is armed from 45 minutes before its first launch. Until then its bombers carry only wing tip missiles, its escorts these and two tanks.
  - Who comes back has no bombs. Before a lift ride everything is off. Who stays on deck today has wing tip missiles or nothing.
  - A deck without a flight plan stands as before the first wave of the recorded day.
- A load changes at once, without people. That waits until the camera does not see the aircraft, except after a jump in time and in the last 20 minutes before a wave (`apps/experience/arms.js`).
- Loads hang on the pylons and rails of the F/A-18F model. Those lean 3 to 4° down towards the nose and 3° outwards. Bombs and tanks hang at the recess that is painted on the pylon, 3 cm below its lower edge, between the hooks and four sway braces of a release rack. All places are measured on the mesh. Wing tip missiles fold with the wings. An unarmed aircraft keeps its launchers and racks. With the gear going up and down, a bomb and a tank on the starboard side touch nothing (checked in five gear positions).
- The aircraft model has an inner pylon on the port wing only. `Ocean/twin.js` adds its mirror image, with the same paint, to every version of the F/A-18F while loading. It also takes out the ten plain stubs that stood for sway braces.
- The tanks hang under the wings, not under the belly. There the main gear of this model would pass through one: its doors by 20 cm, its wheels by 37 cm on the way up.
- **Carts:** seven at the places of the March 2023 photos, S1 to S7 of the deck equipment plan. S6 and S7 stand up to 1.9 m farther to starboard, clear of the MH-60S. Loads and draw bar directions are made up. Tractors and people go round them. Three tanks K1 to K3 lie on made up stands beside them. S1, S2 and S6 wait under the wing of three bombers of the next wave, with their kind of bomb, and return empty 40 minutes before the wave.
- **Cart tires** use the shape and the pressing of the aircraft tires (`Aircraft/Tires/Source/tire.py`): flat on the deck, bulged above it, with the same dark contact below. Pressed in by 8 mm, chosen by eye.
- **Wear:** chips and rust on the worn edges of the carts, dirt low down, dust on rubber. The catapult shuttles got grease, rust, and bright steel where the launch bar pulls. Computed in the shader of `Ocean/stores.js`.
- **Holdback bar:** one lies behind the shuttle of each catapult. It comes up 2.7 s after the nose gear of an F/A-18F stopped there, while the holdback man kneels, and lets go when the catapult pulls.

## Limits

- The bar is not in the man's hands before the hook-up. The E-2D uses none.
- Carts do not roll, they change their place while nobody looks. Nobody loads an aircraft yet.
- The outline of the F/A-18F that keeps aircraft apart on deck grew for the weapons: 15 cm on each side, and ahead of the wing to the noses of missiles and tanks. `apps/deck/Day.json` and `Cycle.json` were recorded again.
- Weapons stay on after a flight. Weight and drag do not change.
- No targeting pod, center tank or loads for the MH-60.
- No writing on the weapons.
- Seen in software graphics only. Frame rate not measured on a phone or a real graphics card.

## Sources

- Cart from above: https://www.dvidshub.net/image/1139495/maritime-security-operations
- Bombs on a cart: https://www.dvidshub.net/image/9212418/petty-officer-3rd-class-edwards-and-airman-palmer-transport-gbu-12-guided-bomb-units
- Holdback bar, USS Gerald R. Ford: https://www.dvidshub.net/image/9485200/uss-gerald-r-ford-cvn-78-flight-deck-operations
- Cart in words: https://navyaviation.tpub.com/14313/css/Adu-488-E-Wing-Fin-And-Fuze-Adapter-213.htm
- Launcher under an outer pylon, F/A-18E: https://commons.wikimedia.org/wiki/File:LAU-127EA_guided_missile_launcher_mounted_on_US_Navy_FA-18E_Super_Hornet_(NF400,_No.166901)_of_VFA-195_CAG_bird_static_display_at_NCAS_Iwakuni_Base_May_5,_2016.jpg
- Empty pylon with its release rack and braces, F/A-18E: https://commons.wikimedia.org/wiki/File:SUU-80_Pylon_mounted_on_US_Navy_FA-18E_Super_Hornet_(NF300_166859)_of_VFA-115_CAG_bird_static_display_at_NCAS_Iwakuni_Base_May_5,_2016.jpg
- Missiles under a wing on deck: https://commons.wikimedia.org/wiki/File:USS_George_H.W._Bush_hosts_President_Trump.jpg
- How the bar is fixed: https://image-ppubs.uspto.gov/dirsearch-public/print/downloadPdf/5732906
