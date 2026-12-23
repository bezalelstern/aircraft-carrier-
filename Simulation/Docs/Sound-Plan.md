# Sound plan

**Status, 23 December 2026:** built. The engine sound is in the [aircraft viewer](../../Aircraft/F18F/Docs/Lights-and-Afterburner.md) and was approved by Bezalel. Launch and landing sounds are in the flight deck simulation and wait for approval by ear. See [Sound.md](Sound.md).

**Changes from the plan below**

- No `AudioWorklet`. The noise is computed once at start, in about 0.2 s, and played by ordinary audio nodes. Nothing can be blocked and the load on a phone is low.
- Two verified CC0 recordings are used, an F-22 at idle and a jet engine test. Neither is an F/A-18F. [Sources](../../Aircraft/F18F/Viewer/sound/SOURCES.md)
- The burner is computed, because the license of the burner recording could not be verified.
- The crackle comes from steepening the noise, as loud sound does in air. Skewness of the pressure slope is about 3.8 behind the jet and near 0 in front. Research calls more than 3 continuous crackle.

**Goal:** the F/A-18F should sound right in the lights and afterburner viewer first, then in the launch and landing simulation. The same module can later serve the combined scene with the sea.

## Approach

Real recordings give the character. Sound computed in the browser follows the throttle, the view and the distance.

| Option | For | Against |
| --- | --- | --- |
| Recordings only | Sounds real | Does not follow the throttle or viewing angle. Loops are noticeable |
| Computed only | Tiny, fully controllable | Tends to sound like a synthesizer |
| **Both, recommended** | Real character that reacts | Needs mixing by ear |

## Sounds

| Sound | Made from | Driven by |
| --- | --- | --- |
| Engine whine | Recording loop, pitch follows power | `thr` |
| Jet roar | Recording loop plus filtered noise | `thr`, viewing angle, distance |
| Afterburner | Deep rumble plus crackle | `ab` |
| Light-off | One short thump for each engine, 0.16 s apart | `kick` in the viewer |
| Catapult stroke | Electric hum that rises, then a thud at the end. The Ford has electromagnetic catapults, so no steam | `shut`, shuttle position |
| Touchdown | Tire chirp and strut thump | `td` |
| Arresting wire | Cable hit, then a rising whir while the wire pays out | `hit`, `hx` |
| Gear, flaps, wing fold | Motor and lock sounds | `gear`, `flaps`, `fold` |
| Deck and sea | Quiet wind and water bed | Wind over deck |

There is no crew radio or shouting in the first version.

## What makes it believable

1. **Direction.** From the front the whine leads. From behind and to the side the roar leads. The mix changes with the angle between the camera and the jet.
2. **Distance.** Level falls and high tones fade first.
3. **Delay.** Sound travels at about 343 m/s, so a flyby at 340 m is heard one second late. The delay also produces the pitch drop as the aircraft passes.
4. **Crackle.** Sharp pressure steps, not extra hiss. A continuous noise with short steep peaks, only at high power.
5. **Cockpit view.** Muffled roar, clear cooling air, mechanical knocks through the frame.
6. **Slow motion and pause.** Fade down instead of stretching the pitch.

The spectrum starts from an estimate: peak near 0.2 × jet speed ÷ nozzle diameter, roughly 200 to 250 Hz at full power. It is then matched to recordings.

## Recordings

- Only public domain or CC0. The recordings then add no conditions beyond the aircraft's own license.
- Keep source link, author, license and edits for each file in `Simulation/Sound/SOURCES.md`.
- Candidates: DVIDS video 149904 (F/A-18F launch, marked public domain, 34 s) and CC0 military packs on Freesound. None has been listened to yet.
- Films often carry music, wind noise or clipping. Each candidate needs a check of its waveform and then by ear.
- Budget: 1.5 MB in total, mono, 32 kHz or higher for the jet.

## Technical design

- One file, `sound.js`, with `start()`, `update(state, camera, dt)` and `setVolume()`. It knows nothing about three.js scenes.
- Web Audio with one `AudioWorklet` for noise and crackle, loaded from inside the page so that strict previews do not block it. If it is refused, a prepared noise loop replaces it.
- Browsers allow sound only after a tap, so the page starts silent with a clear **Sound** button and a volume slider.
- On an iPhone the silent switch may mute the page. The page asks for the media category where the browser offers it. Inside an embedded page this may be refused, so the button text explains the switch.
- A limiter at the end and a moderate starting volume protect ears. Real levels are never imitated.
- Small speakers cannot play the deep rumble. Overtones are added so that it is still heard on a phone.
- Sound stops when the page is hidden.

## Steps

| Step | Work | Done when |
| --- | --- | --- |
| 1 | Collect and check recordings, write the sources list | Each has a verified license |
| 2 | Engine and afterburner in the viewer | **Bezalel approves by ear** on headphones and on a phone |
| 3 | Direction, distance, delay, cockpit | Orbiting the aircraft changes the sound smoothly, no clicks |
| 4 | Launch and landing events | Each event is within 20 ms of the picture |
| 5 | Add the sound to the video and the offline pages, document | Pages work offline and stay silent until tapped |

Sound can be measured here (level, spectrum, timing, clipping) but not heard. Approval in step 2 is therefore a real gate, not a formality.

## Risks

| Risk | Response |
| --- | --- |
| Download sites are blocked in the work environment | Bezalel attaches the files, or step 2 starts with computed sound only |
| No clean recording of this engine | Use another fighter engine and say so in the sources |
| Phone is already busy with graphics | Three engine layers at most, computed noise at low cost, measure frame time |
| Several parked aircraft later | One shared idle bed, separate sound only for the two nearest |

## Sources

- [NAVAIR Lakehurst F/A-18E/F run-up analysis](https://physics.byu.edu/docs/publication/3236)
- [Crackle and shock-like waveforms](https://physics.byu.edu/docs/publication/2120)
- [Crackle rating scale](https://physics.byu.edu/docs/publication/3491)
- [DVIDS video 149904](https://www.dvidshub.net/video/149904/f-18f-super-hornet-launch)
- [WebKit on the silent switch](https://bugs.webkit.org/show_bug.cgi?id=252746)
- [Audio session category in embedded pages](https://gist.github.com/silvb/5a7504828b4e84afec867d9c7bbe1568)
