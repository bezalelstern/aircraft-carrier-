# USS Gerald R. Ford | C08 island review

**22 December 2026** · Starboard bridge and aft platforms · Blender 4.3.2

Start with the **Assembly** sheet to compare the shape from below. **Galleries** and **Return** show the fitted island on the complete ship. Open Models/Ford-C08.blend for editing. The file opens at the starboard aft quarter.

## Evidence and decisions

| View | Observed in the reference | C08 revision |
| --- | --- | --- |
| 318, low starboard quarter | The 2013 lift photo shows a kink in the gallery edges, two distinct bands above the number and an aft shelf wrapping around the corner. | Replaced the short walkway with two stepped balconies, recessed backing, inner rails, underside ribs and folded edges. Added a short landing above the bridge. |
| 1, starboard | The fitted island has shaded returns below its bridge and utility details on the lower wall. | Added a ladder, side conduits, vent banks and small external fittings. Rebuilt the starboard 78 from the continuous C07 digit contours. |
| 18, aft quarter | The viewing platforms and covers are asymmetric. The original duplicated trays made the two corners look nearly identical. | Built one lower return platform, a separate intermediate landing and two curved covers. Kept the original port fixtures. Added a second aft hatch, framed openings and a recessed enclosure. |

Image 318 documents the island before final outfitting. Use it for the raised structure and underside geometry. The temporary camera in that sheet isolates the island and omits the deck. The other sheets use the original model cameras. Photographic framing and dates differ. The comparison renders use solid object colors. No materials or textures were added.

## Model checks

The lower gallery edge projected over the number in an early build. After adjusting the relief and nearby fittings, 26,389 of 26,398 samples on the number were unobstructed in the direction of camera 1. This is **99.97%** versus **99.53%** in C07. The test uses a 20 mm grid parallel to the pedestal. The two outlines differ. The percentage measures visibility in the model and says nothing about the accuracy of the ship dimensions.

For each row below, 19 parallel rays ran from the starboard side toward the centerline at the same longitudinal stations. The values are median distances from the island origin to the first visible surface. The difference between successive rows captures the stepped profile of the new railings and recesses.

| Height above deck | Surface | C07 | C08 |
| ---: | --- | ---: | ---: |
| 7.91 m | Lower shield | 4.416 m | 7.384 m |
| 8.93 m | Lower recess | 4.293 m | 5.153 m |
| 10.03 m | Upper shield | 4.161 m | 7.304 m |
| 11.04 m | Upper recess | 4.613 m | 5.153 m |

The offsets are internal model measurements. Gallery depth, cover size and service details are visual estimates. A more recent close starboard photograph would provide the most useful check of the equipment layout.

- After reopening, the comparison found all 8,215 source objects with matching mesh signatures, transforms, display colors and selected camera properties. All nine original cameras remain. The A10 hull and C07 port bridge remain in place.
- Collections 37 and 38 contain 402 new components. Collection 97 retains 259 superseded parts with viewport and render visibility disabled. The visible mesh count increased from 5,799 to 5,942.
- The deck and island mesh checks found no open or inconsistent edges, non-positive volumes or undersized faces. Every new part joined the main assembly through triangle contact within a 2 mm tolerance. The existing Stem gallery remains separate in the limited test because the bow supports are outside its scope. The model uses overlapping solids. No comprehensive self-intersection test was run.

## Three.js review copy

Models/Ford-C08.glb contains 35 indexed mesh groups and 1,070,254 triangles in metres with Y up. The export uses vertex colors, omits hidden parts and removes 300 duplicate triangles only in the GLB. Blender reimport confirmed the triangle count, color attributes and group count. The full-detail model has not been benchmarked in a browser or on mobile.

## Archive and reproduction

Comparisons contains nine sheets. References includes the working photographs, crops and a credit list in Sources.txt. Checks includes the raw profile samples, visibility and object checks in comparison.json, mesh contact reports and the GLB verification in web-check.json.

From an extracted working copy run `bash Scripts/rebuild.sh` with Blender 4.3.2. The script reads Models/Ford-C07.blend and overwrites the C08 outputs and checks. Add `--images` to render the paired views and sheets using Blender Workbench, ImageMagick 6 and DejaVu Sans. The additional assembly camera exists only in the temporary render scene.
