# Moving parts plan (pointer)

Full plan: https://claude.ai/artifact/34pws1dGKoCyyqv7aF3fyh (23 December 2026, based on model round D13, commit ca77865)

Status: E01 (rig base and three aircraft lifts) finished 23 December 2026, commit 4489ec4. Report: `Docs/Ford-E01.md` in the repo. E02 (four blast deflectors and four catapult shuttles) finished 23 December 2026, commit 2405f00. Report: `Docs/Ford-E02.md`. E04 (arresting wires, barricade, landing aid) is on `main` since 24 December 2026, commit 865a070. Reports: `Docs/Ford-E04.md`, and `Landing/Docs/Mechanics.md` for the landing physics. E03, weapons and sensors, was built as round F02 and is on `main` since 24 December 2026, commit d1ecec0. Report: `Docs/Ford-F02.md`.

Pages: [arrested landing on E04](https://claude.ai/artifact/8AjR42WmPVmUwbcLHBShb5) · [ship viewer, now F03, which waits for approval](https://claude.ai/artifact/DtxVh9jZZw9ccgUXynYBU8)

- 20 moving systems. The lifts, deflectors, shuttles, arresting wires, barricade and landing aid ball are rigged. F02 adds nine weapon mounts, two navigation radars, two folding antennas and the searchlight. The rest are not.
- E04 facts: wire housings, barricade recesses and foul lines were measured in overhead photo 7694421. Wires sit 12.27 and 25.18 m from wire 1, pull out 105 m. In Motion.json a row of type `wire` holds both ends, the half span and the node names. E04 parts are in collection 54. A pivot without a mesh of its own is allowed in the exporter since E04. The net has node scale 0.001 until the stanchions pass 70°.
- Proposed rounds: E01 rig base and lifts, E02 catapults and blast deflectors, E03 weapons and sensors, E04 arresting gear, E05 hangar, E06 underwater and anchors, E07 full sequence.
- Method: rigid pivot nodes, a `rig_id` property on meshes, and one `Ford/Data/Motion.json` read by Blender and Three.js.
- Lift blockers fixed in E01: no contact at 23 positions through the 10.52 m travel. The port bay moved 2 m outboard to meet its platform. The 15 s travel time is an estimate.
- E02 values from video: deflectors reach 50° in about 3 s, on 12 folding arms each. The plan had estimated 6 s and six arms. The 15 s shuttle return is an estimate.
- Hinged parts: GLB compression shifts node origins, so the exporter writes a clean pivot node with a `_Mesh` child. A Blender empty named `RIG | <node>` with the property `pivot` triggers this. Linked parts use the `links` table in Motion.json.
- Collection 52 holds deck equipment, and the ship exporter skips it. E02 parts are in 53.
- Fixed in ship round D18 (23 December 2026): lift nets, rims and supports now belong to their `Lift_*` node in the GLB.
- The plan is based on D13. The current ship is E04, built on E02, Q01 (tow tractors), E01 and D18. D16 to D18 replaced the anchors, port gun platform, dome platform and lift ledges, so check part names before rigging. The flight simulation still uses D18.
