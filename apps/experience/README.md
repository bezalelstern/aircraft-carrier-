# Flight Deck · I01

![Approach at sunset](../../Timelapse/Frames/I01.jpg)

One offline Three.js application shares the S45 ocean, ship E02, Q01 equipment, W01 air wing and a rigged G06 jet. The original flight viewer remains available for comparing D18 and G05. The original sea viewer can still be built separately.

## Build and run

From the repository root, with Node 22 or later and npm installed, run

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs
```

Open Ocean/dist/Ford-Experience.html in a WebGL 2 browser. The bundle includes textures, models and audio. Ocean/dist/experience.json lists the versions, size and SHA-256 digest. The standalone ocean viewer still uses node build.mjs inside Ocean after preparation.

- **Explore** restores the previous deck arrangement and sea camera.
- **Launch** and **Landing** play the two default sequences. Each replaces the spread-wing static jet with the rigged model. Replay restarts the sequence. The timeline scrubs flight time while ocean time continues independently.
- **Follow**, **Side** and **Free** change the flight camera. Picking a ship camera also leaves tracking mode.
- **Sea & lighting** exposes the original environment controls. Changing deck layout ends an active sequence. Sound starts muted and requires a user gesture. Pause stops playback. H hides controls.

## Integration boundaries

Ocean/main.js exposes one optional registration hook. Ocean/experience.mjs runs the existing preparation step, resolves the active aircraft from config/versions.json and bundles the integration entry point using Ocean's dependencies. The single renderer updates the moving ship before the flight controller. The jet follows the deck near contact and transitions to independent world motion away from the ship. E02 supplies the actual deflector and shuttle. The flight controller uses Simulation/Web/sim.js, Simulation/Web/deck.js, the aircraft viewer audio and the pose tables. I01 adapts pose interpolation and sound scheduling from Simulation/Web/main.js. These adapters still need shared interfaces.

The flight model runs its default scenarios. Ocean weather and ship speed change the visual scene but do not recalculate the flight trajectory. Landing cables are visual overlays above the original deck geometry. Cockpit and director views, adjustable flight conditions and manual lift controls remain outside this build. This is a visualization.

## Checks

Install Python Playwright and its Chromium browser. Set CHROMIUM to an executable path to use an existing browser. Run from the root

```sh
python3 tests/experience.py
```

The smoke test samples both sequences in software WebGL, checks the audio context, rig, moving shuttle, replay and deck counts, and captures a phone-sized viewport. This does not establish performance on an actual phone. Capture a new integration checkpoint following Timelapse/README.md after a visual change.

## Credits

Non-commercial use only. The [airframe license](../../Aircraft/F18F/LICENSE.md) and [additional aircraft credits](../../Aircraft/AirWing/LICENSE.md) apply. See also [ocean assets](../../Ocean/LICENSES.txt) and [sound documentation](../../Simulation/Docs/Sound.md).
