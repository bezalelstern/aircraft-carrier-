# USS Gerald R. Ford | D15 to D18 review corrections

**23 December 2026** · Built on [D14](Ford-D14.md) · Ship state: March 2023

An independent reviewer compared D14 with U.S. Navy photographs and listed 25 differences. These four rounds correct the ones that a second check confirmed. The largest change is the deck edge: walkways, liferafts and platforms are now placed from a March 2023 overhead photograph.

![Stern and port side: photograph, before, after](../Previews/D18/Ford-D18-Compare-Stern-Port.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Models/Ford-D18.blend](../Models/Ford-D18.blend) | Editing, textures packed | 26.1 MB |
| [Web/Ford-D18-web.glb](../Web/Ford-D18-web.glb) | Three.js, 443,126 triangles, 123 draw calls | 8.20 MB |
| [Web/Ford-D18-Viewer.html](../Web/Ford-D18-Viewer.html) | Offline viewer | 11.6 MB |
| [Archives/Ford-D18-full-glb.zip](../Archives/Ford-D18-full-glb.zip) | Unreal Engine and close-ups, 1,026,182 triangles | 67.9 MB unpacked |

D18 has 20,000 fewer triangles than D14 in the web file, because merged gallery meshes replaced many small parts. It needs 21 more draw calls.

## What changed

| Round | Finding | Correction |
| --- | --- | --- |
| D15 | R-02 | The lower forward island wall uses island paint. D13 had painted it as a radar panel by mistake |
| D15 | R-04 | Port balconies and rails stop at the edge of that wall |
| D15 | R-13 | Blast deflector hinges are painted and flush. They used to read as white dots |
| D15 | R-15 | Island floodlights look unlit and point in slightly different directions |
| D16 | R-03 | Six flat radar arrays with frames replace the skewed slabs |
| D16 | R-06 | Smooth weather bands run from the port bridge to the radar wall |
| D16 | R-07 | The forward 40 m of the hull is one fair surface with a straight, sharp knuckle |
| D16 | R-08 | New anchors and hoods, modeled from a close photograph |
| D17 | R-10 | A flat ledge with tapered ends under each of the three lifts, without ribs |
| D17 | R-11 | One stern platform with an angled port end and a triangular support |
| D17 | R-12 | A flush port quarter plate with a sloped skirt. The box pillar is gone. The stern section is rounder |
| D18 | R-01 | New walkways, rails, pipes, lockers, hose reels, gas bottles and 50 two-high liferaft positions |
| D18 | R-09 | Port platforms repositioned: gun platform, lower gallery, landing aid, dome platform and round sponson. The extra white dome is gone |
| D18 | R-14 | Plating seams, discharge hoods and drain openings on the hull |

Added beyond the review, from the overhead photograph: a white line along the deck edge, a painted gray deck side, and walkways along both sides of the bow. Eight safety nets were removed where the photograph shows walkways.

**Lift nodes:** the net, rim and supports around each lift now belong to the matching `Lift_*` node in the GLB. They were left behind when a lift moved.

## What did not change, and why

- **R-05, black waterline band.** The paint line matches the photographs. The ship rode about one metre deeper in 2023, so the sea level in the scene should rise instead.
- **Lift guide color.** The reviewer used a 2017 photo with dark guides. Photo 7694412 from March 2023 shows rust.
- **R-22, raised 78.** A night photograph shows a light frame around the number.
- **R-16 to R-21 and R-23 to R-25** were not confirmed, so they were not corrected. They cover smaller items such as deck stain softness, panels at the antenna mast base and mast cross-wires.

## Accuracy

| Item | Basis |
| --- | --- |
| Position along and across the ship | Read from photo 7694421, scaled to the ship. Parked aircraft hide a few places, for example near x = 160 m to starboard |
| Heights of port platforms | Read from a side photo that needed a 3 m height correction. Expect about 0.5 m of error |
| Small equipment inside the walkways | Typical items at a realistic density, placed by a seeded script. Not a copy of each real item |
| Hull seams and discharge fittings | Typical spacing, not measured one by one |
| Whip antennas | Raised in the model. The 2023 photographs show the port pair lowered |

## Checks

- All 5,128 visible meshes are closed, correctly oriented and connected to the ship.
- Neither GLB has glTF Validator errors. The warnings concern engine-generated tangents.
- The viewer was tested in headless Chrome. Frame rate on a real graphics card is still untested, and so is Unreal import.
- The photo match score was not measured again. The last score is 88, from D07.

## Timeline

| Round | Parent | Added | Removed | Moved | Reshaped |
| --- | --- | ---: | ---: | ---: | ---: |
| D15 | D14 | 0 | 72 | 109 | 139 |
| D16 | D15 | 76 | 198 | 9 | 16 |
| D17 | D16 | 121 | 52 | 0 | 4 |
| D18 | D17 | 312 | 708 | 24 | 25 |

Removed parts stay in hidden collections 95 inside the Blender file.

## Rebuild

Run `d15.py`, `d16.py`, `d17.py` and `d18.py` in order from [Source/D](../Source/D), then `export_mat.py D18 web` and `export_mat.py D18 full`. The scaled photographs used for measuring are in [Checks/D18](../Checks/D18).

The photo tools `photo_compare.py`, `rect2.py` and `rectify_overhead.py` contain absolute paths. Edit them before use.

More comparisons: [island](../Previews/D18/Ford-D18-Compare-Island.jpg) · [bow and starboard](../Previews/D18/Ford-D18-Compare-Bow-Starboard.jpg)
