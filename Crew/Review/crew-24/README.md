# Local crew animation review

Branch `feat/crew-animations-3-rounds` from `defe8870afa9e82cea51f136ac5fcffb7cd4639f`. These are standalone crew checkpoints following [pass 21](../crew-21/README.md). The ship, sea and integration film tracks are unchanged. All stills use [C01 and the motion library](../../README.md#credits) from the base commit.

## Pass 22 · Signal clearance

[Stop at 2 s, salute at 1 s and tension at 1 s](22.jpg). For each sheet, Playwright captured the standalone deck from the front, side and close oblique in Chrome with SwiftShader. The stop reads as crossed wrists from the pilot's direction. The side view shows the offset needed to clear the helmet. The salute stops at the brow. The off arm still sits a little wide to accommodate the coat and trousers.

The 60 Hz sweep covered 11 signals including mirrored tension and wand variants, plus come → stop and stop → tension. No sampled glove, forearm or distal sleeve intersection with the head kit, coat or legs. The supporting sole stayed within 0.08 mm of the deck. Largest consecutive fingertip displacement on tension fell from 167 to 91 mm. The step still has a sharper knee response than the arm raise.

Geometry checks use skinned near triangles grouped by dominant joint, including the ear cups and microphone. The sleeve check starts at 0.285 m from the centre in bind space, excluding the attached shoulder and armpit seam. These are samples of the standard build before wind and shader body variation. They cannot guarantee every blend, garment seam, accessory or body shape.

## Pass 23 · Launch and recovery

[Overhead check, deck touch, point and mirrored follow-through](23.jpg). The outward knee and turned lead boot make the lunge readable from the side. The rear arm counterbalances the reach. The held point now lifts slightly as the officer settles. The rear knee still has a small gap under the trouser fabric in the low view.

At 60 Hz both launch clips cleared the checked triangles, with the supporting boot within 0.08 mm and the lowest glove 0.51–0.58 mm above the deck. The rear boot's 16 mm gap during the hold is gone. Peak middle-finger travel fell from 155 to 114 mm per sample. A separate transition from recovery into wait exposed a knee snap as the returning boot unloads and coat contact in the waiting pose. Follow up in pass 24.

The nine elevation samples in `Source/refine.py` come from the supplied MediaPipe capture of [Shooter | NAVY Aircraft Carrier](https://www.youtube.com/watch?v=n19cyFoyow8), clip `shooter_launch` beginning at 48.70 s. Compute degrees of atan2 of vertical displacement over horizontal distance from right shoulder (12) to wrist (16) in worldLandmarks. Take seven-frame medians centred at zero-based frames 48 through 96 every six frames, then smooth and fit to the authored hold. This retains the observed settling motion without feeding estimated root positions or Mixamo rotations into the C01 rig. The clip has 29 rejected frames out of 163 and average landmark visibility 0.5844.

A stress test blending directly from the mirrored point to overhead stop also caught the off glove on the rising thigh. That change is outside the launch script.

## Pass 24 · Supporting crew and transitions

[Folded arms, hands on hips, wait, inspection and brace](24.jpg). The sleeves separate from the legs in the crouch and gloves pass outside the knee on the way down. The folded arms and hands on hips leave visible room for equipment, especially from the side. They would benefit from fitting to each individual coat.

At 60 Hz, all 24 clips, 16 transitions at script blend durations and 14 slower stress transitions cleared the tested body surfaces. Both arms also cleared each other in the clip sweep. The mirrored point to stop stress case now passes. The launch to wait stress transition dropped from 71 to 24 mm peak joint travel per frame. No abrupt direction flip was observed. Planted support stayed within 0.11 mm, including the rolled boot in kneel. The jog retains its unsupported flight phase. A separate walk and jog with a turn used the gait planner.

The regression in `tests/crew.test.mjs` checks both boots, the glove reaching the deck, gesture speed, recovery knees and stop clearance. The broader triangle sweeps were development checks. They do not model the GPU's cloth motion, individual build variations, every mix or the technician's moving wheel target.
