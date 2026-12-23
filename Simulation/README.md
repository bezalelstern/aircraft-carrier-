# Flight deck simulation

An F/A-18F launches from catapult 2 and lands on the arresting wires of the CVN-78 model. The motion comes from a flight model that runs in the browser, not from hand animation.

![Launch, climb, approach, cockpit view and arrested landing](Previews/Ford-F18F-Simulation.jpg)

| File | Use | Size |
| --- | --- | ---: |
| [Ford-F18F-Simulation.html](Ford-F18F-Simulation.html) | **Start here.** Download and open in a browser. Works offline | 16.2 MB |
| [Video/Ford-F18F-Simulation.mp4](Video/Ford-F18F-Simulation.mp4) | 42 seconds, 1280 × 720 | 14.0 MB |
| [Models/Ford-F18F-Flight.blend](Models/Ford-F18F-Flight.blend) | Ship D14 and aircraft G04 with both maneuvers as keyframes | 58.2 MB |
| [Web](Web) | Readable source of the page | |
| [Source](Source) | Tests, Blender bake, video capture, ship measurements | |

How it is calculated: [Docs/Flight-Model.md](Docs/Flight-Model.md). The aircraft is for **non-commercial use only**: [license and credits](../Aircraft/F18F/LICENSE.md).

## Controls

- **Launch / Landing** picks the maneuver.
- **Conditions** changes aircraft weight, wind over the deck and the touchdown point. Land 20 m or more long and the hook misses every wire. The aircraft then takes off again, which is called a bolter.
- **Cameras:** Director, Chase, Cockpit, Deck, Tower and Free. In Free, drag to orbit.
- The slider moves through time. The speed button gives 1×, ½× and ¼×.

## Default runs

| | Launch | Landing |
| --- | ---: | ---: |
| Aircraft weight | 26 t | 19.5 t |
| Wind over deck | 25 kt | 25 kt |
| Airspeed | 156 kt at the end of the stroke | 135 kt on approach |
| Distance on deck | 91 m in 2.8 s | 100 m in 3.2 s, wire 2 |
| Peak load along the aircraft | 2.5 g | 2.2 g |

## Run the readable version

The page loads the ship and aircraft from their own folders, so serve the whole repository:

```sh
python3 -m http.server 8000        # from the repository root
```

Open `http://localhost:8000/Simulation/Web/`. It loads three.js 0.180.0 from a CDN.

## Rebuild the other files

Run from `Simulation/Source`.

```sh
node test.mjs                                              # checks of the flight model
python standalone.py ../Ford-F18F-Simulation.html          # needs esbuild and three@0.180.0 from npm
node bake.mjs run.json
python bake_blend.py run.json ../Models/Ford-F18F-Flight.blend   # needs bpy 4.3
python film.py launch 1 21 0 && python film.py landing 2.5 25 1000   # video frames, needs playwright
```

## The Blender file

30 fps, frames 1 to 1615. Markers: Launch 1, Catapult stroke 286, Landing 776, Wire 2 1170, Stopped 1267. `F18F_Flight` moves the whole aircraft. `Camera • Flight` follows it.

Blast deflector 2, the shuttle of catapult 2 and wire 2 move in this file and on the page only. The ship model in `Models/Ford-D14.blend` is unchanged.

## Not included yet

- Deck crew, sound, ship motion in waves and other aircraft on deck
- VFA-213 markings. The aircraft still carries the number 112
- A test on a real phone. The page lowers its resolution when frames are slow
- Water in the Blender file

A copy with the same code runs as a private page on claude.ai. It stores the models as text, because that service does not serve GLB files to every viewer.
