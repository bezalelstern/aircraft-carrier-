# Ford | Deck crew close-up passes 09–20

This local change targets the I19 crew sources of bezalelstern/aircraft-carrier-. The ship screenshots were rendered in the I17 capture environment with the I19 crew module and shapes helper. The viewer isolates the actual C01 model and animations on a simple test surface.

## Apply

Run from the project root with the archive extracted to a separate directory. Replace PATH with that directory.

    git apply --check PATH/Crew.patch
    git apply PATH/Crew.patch
    node PATH/test-crew.mjs
    cd Ocean
    node experience.mjs

Use the repository's existing dependencies and prepared art assets. The source directory contains the same seven files as the patch for inspection. If the patch check fails, compare those files to your revision and merge selectively. The patch has been tested against these git blob IDs.

- Crew/Web/crew.js — 45d8664f0bb1e17f0e7929472fc3f76c20a6c9c6
- Crew/Web/rig.js — 039fbac15c8b6258b4e13511030dd130e372ef4c
- apps/experience/crew.js — 8d72b9056b3e686660009799f6e076503c02cd5f

## Review

- Inspect launch and launchR at local clip times 0.9, 3.27 and 4.2 seconds. The reach is calibrated to C01 and the existing deck plane. Recheck it if changing the glove mesh or animation. This is a pose correction, not a collision solver.
- The near mesh receives a padded headset, boom mic on equipped crew and neck protection. The visor uses a view-dependent horizon approximation. Mid and far levels retain their original geometry.
- The additive reaction layer uses absolute time and stable per-person phases. Compare resting crew and braced crew through release. The preview uses a synthetic release at 1.3 seconds in Brace mode. The deck uses the simulation clock.
- The test exercises all 24 motion clips, checks for non-finite matrices, compares both launch directions, verifies repeatable seeking and checks planted ankles through the brace response. It does not test every full-deck scenario.
- The isolated HTML viewer supports orbit, zoom, scrubbing, pause, lighting and ten action selections. Its source is in viewer. To rebuild, place the viewer files one level above the project directory (named repo) and run node assemble.cjs Ford-Crew-20 with the Ocean dependencies installed.

## Patch selection

Use exactly one patch. Crew.patch is cumulative from the matching I19 source. From-05.patch contains just the new work for an installation that already has pass 05. If the patch check fails, compare the source files before merging. The variant authoring script is carried forward unchanged from the pass 05 archive. There are no new body meshes.

## Crew changes

| Pass | Change |
| --- | --- |
| 09 | Reduce thumb bulk in bind space and taper body variation before the wrist. |
| 10 | Refine pointing and baton grip using mirrored thumb joints. |
| 11 | Animate eye movements, lid closure and iris highlights behind clear goggles. |
| 12 | Match baton grip, collars and end stops with closed fingers. The director follows the wand switch. |
| 13 | Transform the aircraft's nose axle into a seated inspection target. |
| 14 | Solve shoulder and elbow reach, retain wrist rotation and guide the left elbow above the raised knee. |
| 15 | Match stationary crew in view of one another during layout changes. |
| 16 | Turn to face a partner, then make staggered acknowledgement gestures. |
| 17 | Fade exchanges while tracking an aircraft, walking or stepping aside. |
| 18 | Add grain to boots and gauntlets and soften glove reflections. |
| 19 | Adjust helmet finish and tape response to direct light. |
| 20 | Review the active deck, isolated character viewer and motion study. |

## What to inspect

Use Crew exchange, Face, Wheel check and Wands in the standalone viewer. The wheel stand in this viewer is a test fixture. The two deck photographs show the in-scene aircraft. The silent 8-second MP4 is an animation test rendered at 24 fps.

The eyes are shaded on the existing visor surface. The reach target approximates the exposed wheel face using the axle and an offset. It is a pose constraint with reach limits. Individual fingers have no collision model. No new mechanical attachment to the aircraft is simulated. Character interactions are staged, with no recorded dialogue. The number of eligible pairs depends on deck layout.

Tested in software WebGL, including a 390-pixel viewport. The source was checked against I19 crew files. Full-scene stills use the I17 asset set and the modified I19 crew code. A full I19 runtime and physical phone were not tested.

## Optional MPFB authoring

Crew/Source/body.py is based on blob e40413d5b08935ea08f97f4f99362607f6a4eaf6.
The stock character already uses the MPFB game engine skeleton. The default profile preserves the original macro settings. With the project's Blender Python environment and MPFB configured, an example command from Crew/Source is

    FORD_CREW_PROFILE=compact BLENDER_USER_RESOURCES=DIR python3 body.py body-compact.blend

The other optional profiles are broad and lean. Use the matching output suffix. Generate each variant in isolation, refit clothing and equipment, then rebuild levels, textures and motions according to Crew/README.md. Check the bind pose, glove contact, headset fit and crouch before using a variant. The profile selector was checked separately. Variant meshes were not baked or validated in Blender. All included renders use C01.

Credits for the crew meshes, animation and clothing are in Crew/README.md in the original repository. MakeHuman/MPFB assets and Quaternius clips are CC0. Other motion data comes from mocap.cs.cmu.edu, funded by NSF EIA-0196217, with BVH conversion by Bruce Hahne.
