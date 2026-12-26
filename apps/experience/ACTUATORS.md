# Aircraft mechanisms | I17 audio review

**Integration on current main:** see [Audio integration handoff](AUDIO-INTEGRATION.md) for source commits, live-deck/mixer compatibility and review instructions.

Audio-only branch from 013825405596860431891b1215e4e0bc342e4be7. No model or timeline revision.
Open Aircraft, select the F/A-18F, enable sound, stay within 10 m and keep playback running. Try Gear retract, Wing fold, Canopy, Tail hook and Launch bar. Stop a slider halfway, reverse it, move the camera, then try the same with engines off. Test an E-2D fold and MH-60 spread. The new bus follows the master volume and limiter independently of engine power.

| Motion | I17 | This branch |
| --- | --- | --- |
| Landing gear | Common motor during flights | Valve, load, heavy seating and a delayed lock. F/A-18F adds real flight texture |
| Wings | Common motor during flights | Release and powered travel with a distinct bolt sound |
| Canopy | No dedicated travel | Higher electric drive, light upper stop, heavier close and latch |
| Hook | Common motor, existing scrape | Shorter hydraulic movement and pin. Scrape and arresting cable remain separate |
| Launch bar | Timed launch events | Independent short stroke and pin. Catapult events stay on the deck |
| Flaps | Common motor | Low hydraulic travel with no metal impact |
| MH-60 fold and stabilator | Timed fold hits | Drive follows the rotor fold, quiet travel on the stabilator |

Travel follows the rig, including parked aircraft. The stops are estimates at normalized travel limits. The aircraft origin sets stereo balance and distance. Motion is muted on pause and re-baselined on seek. Existing timed deck hits remain, so listen for overlap during automated sequences. The standalone simulation remains unchanged.

## Sources and edits

- [US Navy footage by Lt. Ian Schmidt, F/A-18F VFA-211, extracted by qubodup, CC0](https://freesound.org/people/qubodup/sounds/162445/). The high-quality preview from 18.30 to 20.50 seconds supplies a short crossfaded background under gear movement. It is not an isolated gear recording.
- [F/A-18E/F flight manual](https://studylib.net/doc/28476124/-12-01-2004-12-01-2004-0--revision---f18-ef-000), 2.9.1 and 2.16.1, distinguishes drive and locking motors on the wings and an electromechanical canopy with latches. [Navy gear maintenance](https://www.dvidshub.net/video/898816/sailors-perform-maintenance-super-hornet-landing-gear) provides context.
- The rest of actuators.mp3 consists of original generated motor, hydraulic and metal effects. Edited mono at 24 kHz, blended loop seams, silence between cuts. These are interpretations, including the E-2D and MH-60 variants. No claim of a measured signature.
- Existing [turbine sources](../../Aircraft/F18F/Viewer/sound/SOURCES.md) remain unchanged. The idle comes from an F-22 and the turbine from a ground test.

## Listening proposals

1. Compare the present cockpit with a separate F/A-18F interior bed crossfaded with the external sound on camera changes. Avoid replacing exterior idle with flight noise.
2. Compare a shorter touchdown with the current double impact at equal loudness. Follow measured wheel and cable times. Keep the E-2D propellers and omit the jet pass on its approach.
3. Compare the cable clip against a payout tied to remaining runout. Start only on a catch. Verify silence on a missed wire. Keep the separate deck-sound branch's launch mix intact.

## Verification

Run node --test tests/actuators.test.mjs. The Web Audio entry was bundled with the original engine, deck, rotor and landing assets. Headless Chromium 133 decoded the bank, toggled the sound button and rendered all eight profiles in an OfflineAudioContext with silent tails. No physical GPU, phone, full scene or simultaneous deck-sound branch mix was tested locally.
