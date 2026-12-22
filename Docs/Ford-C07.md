# USS Gerald R. Ford | C07 island review

**22 December 2026** · **Source** Ford-A10.blend · **Result** Ford-C07.blend

C07 refines the port side of the island on the complete A10 ship. The A09 and A10 hull corrections, deck galleries, underwater body, mast and nine inspection cameras remain in place. Start with the Detail sheet in Comparisons to see the changes from the flight deck side.

## Review and corrections

| Area | Observation | C07 change |
| --- | --- | --- |
| Bridge | The C06 model showed narrower panes than the port and oblique photographs suggested. | Rebuilt the central port spans with four bays each on the upper three levels and three on the lower observation wing. Retained corner panes and original inclined glass shells. Added wider jambs, sill sections, wiper arms and drip edges. |
| Wing galleries | Shield faces blended into their backing walls. | Built four stepped returns, recessed backing surfaces, lip channels, pipe clips and a revised junction cover. Added four paired light fittings along the upper edge. |
| Pedestal | The overhead framing masked the top of the 7. Signs overlapped the 8. | Rebuilt the raised digits in separate outline and face layers. Cut both holes through each 8 layer, relocated signs and adapted two diagonal supports. |
| Detail check | Five trial rail clips did not touch the wing. | Omitted those clips and the rest of the redundant trial row. Rechecked all new objects against the connected tower assembly. |

## Measurements

| Check | A10 | C07 |
| --- | ---: | ---: |
| Visible mesh objects, full ship | 5,652 | 5,799 |
| Blender materials | 0 | 0 |
| Samples on projected port number | 25,867 | 28,268 |
| Samples obscured | 5,444 | 29 |
| Visible share of port number | 78.95% | 99.90% |

The visibility test casts parallel rays using the direction of camera 55 on a 20 mm X/Z grid at the port wall. It counts the first intersection with nearby geometry relative to each digit. The outlines changed, so each percentage uses its own projected area. The remaining 29 samples hit the pedestal at the relief boundary. This test measures readability in one model view. It gives no estimate of dimensional accuracy against the real ship.

All 7,969 source objects remain in the saved scene. A reopen check matched object names, transforms, mesh vertices, face connectivity, display colors and selected camera settings to A10. Collection 96 contains 99 superseded parts. Collections 35 and 36 contain 246 new objects. The net addition is 147 visible meshes.

All 246 new components join the main assembly in a surface-overlap test with 2 mm tolerance. The checked deck and island components passed closed-edge, winding, volume and face-area tests. The existing Stem gallery sits outside the island contact group in both versions. That check excludes the forward hull supports. These checks permit overlapping solids and do not establish watertightness of the whole vessel.

## Comparison guide

- Detail shows the port bridge and hull number together. Bridge uses camera 55a. Number uses the deck-level perspective of camera 332.
- Port, Forward, Oblique and Aft show how the altered wing reads from multiple angles. Bow and Starboard are control views with little visible change.
- Each pair of model renders uses the same camera and solid shading. Reference views approximate the framing. Photos span different dates. Ref 55 shows two carriers. Only the nearer island at right is used.
- Sources.txt in References lists the original photographs and credits. The gallery depth, window divisions and light arrangement remain visual estimates. Flag rigging, the starboard side and aft equipment were outside this pass.

## Three.js and reproduction

Ford-C07.glb is a static Y-up model in metres with vertex colors, 33 indexed groups and 1,065,598 triangles. The exporter removed 300 duplicate triangles from the GLB only. Blender reimport verified mesh group count, triangle count and color attributes. Browser and mobile performance were not benchmarked. Use the Blender scene for editing.

The archive contains both editable checkpoints, the GLB, reference photos and crops, nine comparison sheets, measurement logs and build scripts. From a disposable extracted copy run `bash Scripts/rebuild.sh` using Blender 4.3.2. This overwrites the C07 outputs and checks. Add `--images` to regenerate the comparison boards with Workbench, ImageMagick 6 and DejaVu Sans. Models/Ford-A10.blend remains the input.
