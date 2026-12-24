# The deck story

![Tow, launch, circuit and landing](../../Previews/Story/Deck-Story.jpg)

**Fly tab → Play the deck story.** One F/A-18F is towed out, starts, taxis, launches, flies a circuit, lands, clears the landing area and is pushed back to its spot. Then it starts again. One round takes a little over six minutes at 1×. The speed buttons go up to 4×. The viewer only watches. The Aircraft, Ship and Tractors tabs rest while the story runs, and all cameras stay available.

This closes steps 1 to 5 of the plan for the first full loop. Step 6, people on deck, came with I10: a director leads the taxi to the catapult and the launch crew works there.

## Plan and result

| Step | Built as | Done when | Result |
| --- | --- | --- | --- |
| 1. States and safety rules | `rules.js` | Every rule has a test for "go" and for "wait" | 7 rules, 29 checks, all tested |
| 2. Towing to a place by itself | `path.js`, `haul.js` | Bar keeps its length, nothing folds or slides, no contact | Done. The push back is the same table read backwards |
| 3. Taxi under its own power | `path.js` | Aircraft stands on the shuttle line with wings locked | Done, and the way back after landing |
| 4. Continuous flight | `circuit.js` | No jump in place, speed or attitude at both joins | Below 1 m/s change in one 0.05 s step |
| 5. Coordinator | `story.js` | Ten rounds without a fault or help | `tests/story.py` plays ten |

## One round

| Seconds | State | Rule asked before it |
| ---: | --- | --- |
| 0 | Tractor T1 drives to aircraft 217 on spot D6 | |
| 15 | Tow bar goes on | `hook_up` |
| 18 | Towed 64 m to the start-up spot, 2 m/s at most | `tow` |
| 55 | Tow bar comes off, the tractor drives back | |
| 60 | Engines start, one after the other | `start_engines` |
| 71 | Taxis over the lowered deflector to catapult 2 | `taxi`, `enter_catapult` |
| 97 | Wings spread and lock, flaps to half | |
| 107 | Launch sequence, the catapult fires at 117 s | `launch` |
| 124 | Circuit of 10.8 km | |
| 255 | Final approach and arrested landing | `land` |
| 276 | Clears the landing area, folds its wings | |
| 301 | Engines stop, the tractor comes | `hook_up` |
| 330 | Pushed back 38 m | `tow` |
| 367 | Parked | |

Times are for the current models. A rule that does not agree makes the aircraft wait, and the panel says why. If the landing area is not clear, the red lights flash and the aircraft flies another circuit. If anything touches the aircraft on deck, the story stops with a message.

## How it works

- **Planned once.** All paths and tractor routes are solved when the story starts, about 0.7 s on the test machine. They are checked against every parked aircraft, the island, the deflectors and the deck edge.
- **Paths** are straight, turn, straight, turn, straight. A turn begins and ends gradually, so nose wheels and wings do not jump. The solver tries several radii and takes the shortest path that is free.
- **Tow.** The path belongs to the main wheels. Nose wheels, bar, hook and tractor follow from it.
- **Circuit.** A small clearing turn to starboard, a left turn to 600 ft, the downwind leg about 1.9 km abeam, and a left turn down to the glide path. Bank, angle of attack and thrust follow from speed and turn, with the constants of the flight model. It is a drawn flight, not a solved one.
- **The two solved flights are unchanged.** The launch comes from `Simulation/Web/sim.js`, the landing from `Landing/Web/recovery.js`, pass 1.
- **One clock.** Ship, sea, aircraft and sound follow the speed buttons.
- **Camera.** Director chooses a shot for each state. Five shots exist only here: front quarter, high front, deck crane, nose gear and tractor. A sixth keeps the ship behind the jet in the circuit.

`story.js` asks the viewer for a few things through one `host` object, and has no buttons of its own. A later round can give it orders or more aircraft.

## Values

| Value | Used | Source |
| --- | --- | --- |
| Towing speed | 2 m/s forward, 1.2 m/s back | Walking pace, under the published limit of 2.2 m/s |
| Taxi speed | 4 m/s at most, slower in bends | Estimate |
| Wing spread, engine start | 9 s each | Estimate |
| Pattern height | 600 ft downwind | Navy pattern |
| Bank | up to 45 degrees after the launch, about 37 in the final turn | Follows from speed and radius |
| Start-up spot | x 188, 20.5 m to port, heading aft | Chosen on the deck map |

Background: the project document *Flight deck operations research*.

## Limits

- One aircraft, one tractor, catapult 2, day layout B. The two aircraft at catapult 2 are taken off during the story.
- Nobody drives the tractor or sits in the jet, and only the launch has directors and checkers. The bar goes on and off by itself.
- No tie-down chains.
- Every round uses the same approach (pass 1).
- The timeline cannot be scrubbed in the story. Pause and speed work.
- In reverse, the trailing tow bar lines up with the tractor as if the crew guided it.
- Planning blocks the page for a moment at the start. On a phone this may take a few seconds.
- **Not tested:** a real phone or graphics card.

## Fixed along the way

The footprint of blast deflector 2 was measured while it was raised. That left a gap in the deck map behind it, where towed aircraft and tractors stopped. Deflectors are now measured lying flat (`obstacles.js`).

## Checks

```sh
node --test tests/story.test.mjs
python3 tests/story.py
```

The first covers paths, tow geometry, both joins of the circuit, every safety check and the state tables. The second plays ten rounds in the built viewer and looks for jumps, contact and wrong order, then a fast replay, a refused landing, a blocked taxi path, and the deck after the story.
