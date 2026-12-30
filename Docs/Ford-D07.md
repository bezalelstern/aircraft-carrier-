# USS Gerald R. Ford | Rounds D00 to D07

**23 December 2026** · Correction rounds built on C08 · Ship state: March 2023

Open [Models/Ford-D07.blend](../Models/Ford-D07.blend) for editing. The findings behind each correction (IDs such as T-01 and H-01) are in the [C08 audit](Audit-C08.md). The full model of every round is in the snapshot repository. Fetch one with `python3 Timelapse/Scripts/assets.py fetch D07`, see [Timelapse/README.md](../Timelapse/README.md).

![Island in three photos, C08 and D07](../Previews/D07/CVN78_island_C08_vs_D07.jpg)

## Match with the photographs

| Test | C08 | D05 | D07 |
| --- | ---: | ---: | ---: |
| Island outline overlap, mean of six photos | 41% | 73% | 82% |
| Points within 0.5 m in the check photo (29 points) | 14% | 72% | 93% |
| **Overall, mean of the two** | **28** | **73** | **88** |
| Median point error in the check photo | 0.99 m | 0.38 m | 0.28 m |
| Dimension checklist within tolerance (not scored) | 4 of 60 | 57 of 60 | 60 of 60 |

- **Outline overlap** is the shared area divided by the combined area of the island in the photo and in the render. All revisions use the same solved cameras. Four of the six photos were also used to place new parts, so this test is partly circular.
- **The check photo** is DVIDS 7694416. Its camera is solved separately for each revision. It was not used to size or place anything in D06 or D07. It did expose a bow-width error in D03, help correct one starboard box in D04 and flag T-24.
- **The dimension checklist** mostly repeats the audit findings. It shows that the corrections were built, not that the ship is right everywhere.

![Photo, C08 and D07 outlines](../Previews/D07/CVN78_outline_check_D07.jpg)

Six matched ship views are in [CVN78_C08_vs_D07_comparison.jpg](../Previews/D07/CVN78_C08_vs_D07_comparison.jpg). Raw results are in [Checks/D07](../Checks/D07).

## Rounds

Each script opens the previous model and saves the next. Replaced parts move to a hidden collection and are never deleted.

### D00 | Baseline and photo cameras
- Hid the 2016 service shelter (136 meshes). It is absent in the 2023 photos.
- Added 15 solved photo cameras. Cameras named `I_` are solved on the island only. Use `H_` and `S_` cameras for the hull, deck and stern.

### D01 | Island envelope and radar faces
- T-01: raised the crown roof from 20.0 to 21.7 m and the truck disc from 40.9 to 44.5 m above the deck. Doors, rails and windows kept their size.
- T-03 to T-06: widened the navigation bridge, extended the crown and placed all six radar faces.
- T-23: moved the island 1.2 m aft and 2.3 m to starboard, from the overhead photo. The uncertainty is about 1 m.

### D02 | Stern and starboard quarter
- H-01: built the starboard stern CIWS platform and moved the gun onto it.
- H-02: extended the port-aft sponson and respaced its windows.
- H-03: replaced two auxiliary towers with one at the deck edge.
- H-08, H-12, H-18 to H-20: corrected launchers, sponson face, transom details and the round-down.

### D03 | Flight deck plan
- H-04 to H-06: landing area at 9.1°, three wires and their sheaves, catapults 106.8 m long, square blast deflectors.
- H-16, H-17, H-23, H-24: bow deck width, bow number, tie-down pitch and markings.
- H-26: marking layers were not merged. Done in [D08](Ford-D08.md).

### D04 | Lifts and hull sides
- H-07: moved three aircraft lifts and three weapons elevators.
- H-09 to H-11, H-25: eight hull openings, port CIWS, starboard boxes and loose life-raft racks. Equipment inside the bays is simplified.

### D05 | Bow, waterline and edge masts
- H-14: narrowed the bulb from 8.2 to 5.0 m. Its length is still an estimate.
- H-15, H-21, H-22: anchors, boot-top, red bottom, edge mast and two port whips.

### D06 | Island faces, aft platforms and bow CIWS
- T-07 to T-09: one starboard gallery and both 78 numbers at measured size and position.
- T-11, T-12, T-18: aft platforms with two domes, eight navigation panes, three flight control panes and the deck control booth.
- T-17, T-19: roof lamp housing and stencil warning text.
- T-24: raised the bow CIWS 1.9 m, moved it 0.8 m forward and 3.0 m inboard.

### D07 | Mast, yards and masthead
- T-13, T-14: faceted column on the measured axis, tapered yards of 22.9 and 19.65 m, slim gaff.
- T-15, T-16: main radome, roof domes and yard spheres at photo size.
- T-22: separated 19 overlapping face pairs.

## Model checks

D07 has 5,671 visible meshes. No mesh is open or inverted and no part floats. The full GLB has 1,022,394 triangles in 42 primitives and passes glTF Validator with no errors or warnings. Its zipped copy is [Archives/Ford-D07-glb.zip](../Archives/Ford-D07-glb.zip).

## Known limits

- **Aft platforms:** fore-and-aft positions carry about ±1 m, because the two photos that show them have similar angles.
- **Starboard-aft corner of the island:** no close photo was found, so small fittings are approximate.
- **Mast stage at z 31.5 m:** present in 2023 and absent in 2017. The model follows 2023.
- **T-21:** flags are not modelled.
- **Older comparison sheets:** the nine C08 sheets were not regenerated.
- **H-13:** shafts, propellers, rudders and bilge keels are not modelled.

## Timeline registration

D00 to D07 were finished before the shared timelapse pipeline was adopted and were registered afterwards in their real order, with C08 as the parent of D00. Manifest dates are registration times.

- `Source/D/tag_ids.py` gave every new mesh the permanent ID `ROUND:name`. Older meshes keep their name-based keys. `tl_replaces` is set only where a successor is unambiguous.
- `Source/D/strip_photos.py` removed links to external camera photos, so each snapshot is self-contained. Geometry, transforms and colors are unchanged. Models/Ford-D07.blend keeps the photo backgrounds and reads them from References.
- The D00 manifest lists three reshaped `Stern wing | lower brace` meshes. The working copy of C08 was rebuilt from C07, which left rounding differences below 0.001 mm. They are not a modelling change.
- Capture ran on the `bpy` 4.3.0 module through a command wrapper, because Blender 4.3.2 was not available. A test capture of C08 gave object data identical to the archived index, and frames that differ only by minor image noise.

## Rebuild

Use Python 3.11 with `bpy==4.3.0`, `numpy` and `shapely`. From Source/D:

```sh
python run_script.py ../Models/Ford-D06.blend d07.py
```

The build scripts read and write a `Models` folder beside the script folder. Copy Source/D to a working directory as `Scripts`, with C08 in `Models`. The files `mkcams.py`, `pair.py`, `dump.py` and everything under `score` contain paths from the original build machine and need editing first. They are kept as a record of the method.

## Photographs

U.S. Navy photographs, listed in [References/Sources-D07.txt](../References/Sources-D07.txt) and `Ford/Data/Photos.csv`. Their use does not imply endorsement.
