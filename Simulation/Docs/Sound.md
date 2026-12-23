# Sound in the flight deck simulation

Tap **Sound** to start it. It is silent while the simulation is paused. The volume is under **Conditions**.

`Web/deck.js` makes the carrier sounds. `Aircraft/F18F/Viewer/sound.js` makes the engine and is shared with the aircraft viewer. Every carrier sound is computed, so there are no recordings of a real carrier in it.

| Sound | Follows |
| --- | --- |
| Blast deflector: hydraulic whine and a clank at each end | Deflector speed |
| Holdback release | Start of the stroke |
| Electromagnetic catapult: hum that rises to about 460 Hz | Shuttle speed |
| Shuttle brake: heavy thud | The moment the shuttle lets go |
| Heavy landing blow and tire chirp, main wheels and then nose wheels | Touchdown times from the flight model |
| Hook scraping | From touchdown until the wire is caught |
| Arresting wire: ping, then a whir and groan that fall | Speed at which the wire pays out |
| Gear, flaps, hook and wing fold: motor and latch | Speed of each part |
| Wheels rolling | Speed on deck |
| Wind and sea | The wind setting |

Each sound has a place in the scene. It gets quieter and duller with distance, arrives late at 343 m/s and moves between left and right. In the cockpit the outside is muffled and cabin air is heard. When the camera cuts, the sound dips for about 0.05 s to hide the jump in pitch.

**Estimates:** the tone of every sound, all levels, and the pitch range of the catapult. Real levels are far higher.

**Landing blow:** made stronger at Bezalel's request. It has a crack, a body that small speakers can play, a deep boom and ringing deck steel. It passes around the engine limiter, and all other sounds drop for about 0.1 s so that it stands out. Its loudest part is about 5 dB above the first version. Strength: the first number after `slam` in `events()` in `Web/main.js`.

## Checks

- Events come from the same times as the picture. They start within one frame.
- Loudest point 0.94 of full scale at touchdown. A soft final stage prevents clipping.
- At touchdown and at the end of the stroke the deck sounds stand out from the engine. While the burner is held they do not, as expected.
- The buttons work in headless Chromium at phone size, online and offline. Not tested on a real phone.

`Source/soundtrack.py` renders the sound without a loudspeaker, for the video or for measuring:

```sh
python soundtrack.py out.wav launch 1 21 landing 2.5 25
```

The aircraft shown is still G05, without the new lights and jet.
