# Local crew animation review

Branch `feat/crew-animations-3-rounds` from `defe8870afa9e82cea51f136ac5fcffb7cd4639f`. These are standalone crew checkpoints following [pass 21](../crew-21/README.md). The ship, sea and integration film tracks are unchanged. All stills use [C01 and the motion library](../../README.md#credits) from the base commit.

## Pass 22 · Signal clearance

[Stop at 2 s, salute at 1 s and tension at 1 s](22.jpg). For each sheet, Playwright captured the standalone deck from the front, side and close oblique in Chrome with SwiftShader. The stop reads as crossed wrists from the pilot's direction. The side view shows the offset needed to clear the helmet. The salute stops at the brow. The off arm still sits a little wide to accommodate the coat and trousers.

The 60 Hz sweep covered 11 signals including mirrored tension and wand variants, plus come → stop and stop → tension. No sampled glove, forearm or distal sleeve intersection with the head kit, coat or legs. The supporting sole stayed within 0.08 mm of the deck. Largest consecutive fingertip displacement on tension fell from 167 to 91 mm. The step still has a sharper knee response than the arm raise.

Geometry checks use skinned near triangles grouped by dominant joint, including the ear cups and microphone. The sleeve check starts at 0.285 m from the centre in bind space, excluding the attached shoulder and armpit seam. These are samples of the standard build before wind and shader body variation. They cannot guarantee every blend, garment seam, accessory or body shape.
