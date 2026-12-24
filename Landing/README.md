# Arrested landing

An F/A-18F lands on the current ship, round [E04](../Docs/Ford-E04.md). The pilot corrects for gusts and a moving deck, the hook catches the real wire of the model, and the rope pulls the aircraft to a stop.

| File | Use | Size |
| --- | --- | ---: |
| [Ford-F18F-Landing.html](Ford-F18F-Landing.html) | **Start here.** Download and open in a browser. Works offline | HTMLMB MB |
| [Video/Ford-F18F-Landing.mp4](Video/Ford-F18F-Landing.mp4) | A landing, the same catch at 1/8 speed, and a wave-off. 32 seconds with sound | VIDMB MB |
| [Docs/Mechanics.md](Docs/Mechanics.md) | How the pass, the wire and the stop are calculated | |
| [Web](Web) | Readable source of the page | |
| [Source](Source) | Tests, bundler and film script | |

The aircraft is for **non-commercial use only**: [license and credits](../Aircraft/F18F/LICENSE.md).

## Controls

- **Next pass** gives new gusts and a new deck motion. The same pass number always gives the same result.
- **Wave off** turns on the red lights. The aircraft breaks off the approach from that moment.
- **Conditions** changes weight, wind, touchdown point, distance off center, and the sea.
- **Cameras:** Director, Chase, Cockpit, Landing officer, Deck centerline, Deck, Tower and Free. In Free, drag to orbit.
- The slider moves through time. The speed button gives 1×, ½× and ¼×.

## Differences from the flight deck simulation

The [simulation](../Simulation/README.md) stays as it is and also has the catapult launch. This page keeps its aircraft data, struts, hook geometry and sounds.

| | Simulation | This page |
| --- | --- | --- |
| Approach | Straight line to the deck | Flown by a pilot through gusts and the ship's wake |
| Deck | Still | Heaves, pitches and rolls |
| Which wire | Set by the touchdown point | Whichever wire the hook meets |
| Wire | Straight lines to the hook | Flexible rope with moving bends, vibration and sag |
| Line-up | Always centered | Can land off center, which turns the aircraft |
| Breaking off | Bolter | Bolter and wave-off |
| Ship and aircraft | D18, G05 | E04, G07, with tractors on deck |

## Default pass

19.5 t, 25 kt of wind, sea at 30%: 135 kt on approach, wire 2, stop in 3.4 s and 100 m, peak 2.0 g, 234 kN in each half of the wire.

## Limits

- No crosswind. The deck motion does not change the drawn waves.
- The taxi path after the stop is a drawn path. It was not checked against the parked aircraft layouts, so none are shown.
- Ropes are drawn 1.6 times too thick, so that they stay visible.
- The page is not a training tool. Frame rate on a real phone or graphics card is untested.

## Rebuild

Run `node test.mjs`, `python standalone.py ../Ford-F18F-Landing.html` and `node film.mjs ../Video/Ford-F18F-Landing.mp4` in `Source`. The last two need `three@0.180.0` and `esbuild` in a node_modules folder here or above. The film also needs `puppeteer-core`, Chrome and ffmpeg.
