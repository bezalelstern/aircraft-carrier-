# Propulsion sound comparison

**Integration on current main:** see [Audio integration handoff](AUDIO-INTEGRATION.md) for source commits, live-deck/mixer compatibility and review instructions.

Integrated I17 audio branch, following 97b61f8. No visual or model version change. For concurrent ambient aircraft in the current viewer, see [Deck propulsion](DECK-PROPULSION.md).

- F/A-18F. fan.mp3 (24.60–30.40 s) and thrust.mp3 (0.45–7.05 s) come from [Jet Fighter Views](https://freesound.org/people/qubodup/sounds/162445/), US Navy Lt. Ian Schmidt, VFA-211, extracted by qubodup, CC0. Trimmed, mono, high-pass filtered and encoded at 32 kHz. These are flight textures rather than isolated power settings. Overlapping grains provide the intake, high power and exhaust layers. The low end and burner light-off remain modeled. Only the integrated viewer supplies the optional exhaust input.
- E-2D. props.mp3 is an original generated turboprop effect. Two staggered loops with a small speed offset share a calibrated nominal blade rate (eight blades at 1106 rpm in this rig). The strongest source peak near 142 Hz is shifted toward 147.47 Hz. [NP2000 reference](https://www.navair.navy.mil/node/2756).
- MH-60R/S. rotor.mp3 is an original generated helicopter effect. A loop adds blade slap to the existing 17.2 Hz main and 79.3 Hz tail blade model. Common to both variants. The loop pitch is an approximation. Both aircraft retain the original distance delay, camera filter, load and replay controls. Neither loop is a field recording.

Preview in Chromium with the integrated mixer at 15 m. Each 7 s A/B pair uses the same parameter ramp, with short endpoint fades and matched RMS. Jet starts at 32 percent dry command with burner from 4.35 s. Propeller and helicopter start at 68 percent speed. The examples isolate each aircraft. No full scene or phone performance test.
