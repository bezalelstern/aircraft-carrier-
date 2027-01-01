# Deck sound

Round I12, 24 December 2026. Before it, the deck was silent unless a jet flew, because all sound ran through the engine volume. Now the deck has its own mixer. Any number of things on it can make a sound, each with a place.

**Status:** steps 0 to 2 of the plan are done and approved by ear: base, living deck, launch. Bezalel listened on 24 December 2026. Approved: catapult 2, bow, island, deck edge, tractor, engine start. Sent back: the hit at the end of the catapult (he did not like it, on deck and in the director's cut) and the blow in the cockpit (too weak). Both were changed, and at 19:42 he chose version A of each, which is what the code plays. The director's cut with it was not rated again.

The first version of that hit was recorded steel at half speed over a deep blow with a long echo. It stayed at its peak for more than a second. Now it is over after about 0.3 s. In the cockpit the two pushes stand 8 to 12 dB above the engines, before it was 1 and 5 dB.

## What is heard

| Sound | Made from | Follows | Based on |
| --- | --- | --- | --- |
| Wind over the deck, one voice for each ear | Recording of strong wind, computed buffeting | Ship speed, weather, height, shelter behind the island, direction of the head | Estimate |
| Whistling antennas | Computed | Strong wind only | Estimate |
| Water along both sides, bow wave, wake | Computed | Ship speed, weather, distance to the edge. The deck hides it until the edge is near | Estimate |
| Fans at the foot of the island | Computed | Distance | Estimate |
| Two F/A-18F at idle, on and behind catapult 2 | The engine recordings of the jet page | Viewing angle: whine in front, exhaust behind | They are the aircraft whose strobes flash in this layout |
| Tractors, the three nearest | Recording of a marine diesel | Speed, acceleration, towing. T1 and T6 wait with a running engine during flight operations | The tractor has a diesel. Tone and the two waiting ones are estimates |
| Start unit beside an aircraft that starts its engines | Computed gas turbine | Engine speed in the deck story | The tractors carry MSU-200 type start units. Tone is an estimate |
| Chains, tools, a hatch | Recorded metal hits | People within 70 m, when no jet covers them | Estimate |
| Launch: shuttle in its slot | Computed | Shuttle speed | The Navy names the noise of the shuttle as what remains without steam |
| Launch: deflector, launch bar, holdback | The computed attack of before, with recorded steel and a deep blow | Event times of the flight model | Same |
| Launch: stop of the shuttle | Computed: a short dull blow and the falling growl of the motor | Same | The motor itself brakes the shuttle on this ship. There is no water brake to crash into. The tone is an estimate |
| Launch in the cockpit: pull and release | Computed push in the back with a rattle. The engines drop for a tenth of a second, and it goes past the limiter | Same | Estimate, made stronger at Bezalel's request |
| Echo from the island and the sea | Computed | Every hit and the flying jet | Estimate |

The Ford has electromagnetic catapults, so there is no steam in any sound.

The engine, afterburner, touchdown and wire are the ones of before. The jet is 6.4 dB louder in this viewer, because it stands against a whole deck now.

On a takeoff the jet gets louder with power: about 6 dB seen from the deck and 3 dB in the cockpit, at his request on 27 December 2026. The other jets of the deck are twice as loud from run-up to the end of the stroke. This covers the low end of the stop of the shuttle seen from the deck. Not yet judged by ear.

## Aircraft and loudspeaker, round I23

Added on 26 December 2026. **Waits for approval by ear.** Sources and estimates: [mechanisms](ACTUATORS.md), [engines, propellers and rotors](PROPULSION.md), [handoff](AUDIO-INTEGRATION.md).

| Sound | Follows |
| --- | --- |
| Canopy, wing fold, gear, hook, launch bar, flaps, rotor fold, stabilator | The pose of every aircraft that is drawn with moving parts, within 115 m, engines on or off. On the living deck, too |
| Flying F/A-18F, E-2D, MH-60 | As before, with cuts of real flight for the jet and generated loops for the others |
| Five general calls in quiet gaps | Real time: the first after 9 s, then every 53 to 89 s, within 260 m of the island. Silent in the cockpit, on pause and faster than 4x |

- The spatial deck mixer now uses the same I23 jet, propeller and rotor sources as the focal flight. Other active aircraft are mixed independently, including manually started parked aircraft. See [deck propulsion](DECK-PROPULSION.md) for voice limits, state mapping and integration checks.
- The hits at fixed times of a flight are still there. Listen for a latch that is heard twice.
- The loudspeaker is not dulled behind the island.

## Landing and engine start, round I70

Added on 1 January 2027. **Waits for approval by ear.** All tones, times and levels are estimates.

| Sound | Made from | Follows |
| --- | --- | --- |
| Arresting wire winds back | Lift motor, freight lift, the rushing of the shuttle slot and filtered air. A light knock when it lies in place | The length of wire on deck, in every mode and by hand. Silent while an aircraft pulls it |
| Missed wire and wave-off | The flying jet, louder at full power as on a launch | The solved flight. The hook no longer scrapes once the aircraft has left the deck |
| Call of the landing officer, "bolter" and "wave off" | Generated voice that Bezalel supplied, three takes of each call, band of a radio. `sound/landing-officer.js` | 0.12 s after the wave-off, 0.6 s after the touchdown of a bolter. From the platform to port of the landing area, in the cockpit from the radio |
| Small turbine that starts the engines | The computed start unit | Living deck: 0 to 87 s of the 90 s start, at the aircraft |
| Engines start and stop one after the other | The engine recordings, slower and quieter below idle speed | Living deck: `sound/startup.js` inside the 90 s and 60 s of the rulebook. Deck story: its own short start and stop |
| E-2D and MH-60 start and stop | Their own loops | How fast their blades turn in the picture |

- On the living deck the small turbine stands at the aircraft and not at a tractor, because no start unit is drawn there.
- The day used to skip every engine start as a quiet minute. With sound on it now stays for them, about two minutes before the second wave. With sound off nothing changed.
- At most two aircraft have the extra start voice, the nearest ones.
- A landing played on its own ends about ten seconds after the stop, when the wire is half in. The living deck shows the whole way.
- A wave-off used to play the recorded approach at a wrong time. It has none now.

## How it works

| File | Contents |
| --- | --- |
| `sound/bank.js` | Loops and hits. Recordings are cut into overlapping pieces, so no repeat is noticed |
| `sound/world.js` | The mixer: distance, delay at 343 m/s, left and right, dulling, up to 24 voices at once, echo |
| `sound/deck.js` | What sounds where, from the state of the scene |
| `sound/recordings/` | Five short recordings, 0.2 MB, with [sources and licenses](sound/recordings/SOURCES.md) |

- `index.js` calls `hearDeck()` once per frame.
- A jet at power pushes the bed down, as it covers it on a real deck. Hits are not pushed down.
- `Simulation/Web/deck.js` is unchanged. `Aircraft/F18F/Viewer/sound.js` takes one more recording if it is given. Other pages use both as before.
- `audio.render(seconds, frame)` plays the page into a buffer. The test and the listening samples use it.

## Measured

| Place or moment | Level |
| --- | ---: |
| Between the idling jets and the island | -28.5 dB |
| At the island | -30.4 dB |
| At the port edge | -31.0 dB |
| Deck with parked aircraft only | -33.6 dB |
| Launch seen from the deck: idle | -25.7 dB |
| Launch: end of the stroke | -7.9 dB |

RMS of the output, volume at 100%. The real range is far larger. The sound takes about 1 s to prepare on the test machine and 0.13 ms per frame.

## Limits

- **Not heard by the author.** Claude measures level, spectrum and timing. Whether it sounds right needs a person.
- No recording was made on a carrier.
- The barricade is silent. Landing has only the new echo and bed.
- Pause fades everything out. Slow motion keeps the bed at normal pitch.
- Not tested on a real phone or with headphones.

## Check

```sh
python3 tests/sound.py
```

It renders fixed scenes and checks that the deck is never silent, that places differ, that a launch rises at least 10 dB, that the stop of the shuttle is heard on time, that nothing clips and that no more than 24 voices play.

## Living Deck calls

Keep one speaker at (85, 35, 19). The original five lines, filter and level stay in place.
The new bank uses synthetic speech. The words and reflections are estimates. These are
not official Navy calls. Listen outside, near the island, at 1x.

| Line | Cue in the plan |
| --- | --- |
| Now, start engines. | An aircraft enters starting |
| Stand by to launch aircraft. | Power begins at 1x or 2x |
| Aircraft away. | The launching aircraft climbs above 2 m |
| Stand by to recover aircraft. | An aircraft enters final |
| All hands, stand clear of the aircraft elevator. | Five real seconds before either leg of a planned lift ride |

Start the default day before the first launch to hear the power and departure calls.
For the first lift, approach the forward starboard lift before T+6008 s.
An event can interrupt a general line. A lift warning has first choice.
Drop all other conflicts. Wait at least 60 real seconds before repeating a line.
Pause, a clock jump, loss of range, the cockpit and speeds above 4x discard missed cues.
The plan has no explicit wave-off or deck clearance signal. Omit wave-off, foul deck
and clear deck. Normal use of the landing area would cause false calls.

## Aircraft lifts

Listen at the forward starboard lift at T+6007 s in Living Deck. The platform carries the source.
The change in height drives a freight lift, table motor and filtered air for cable hum.
The two ends use steel hits. The horn follows both five-second windows in the ride plan.
Manual travel has no warning signal before motion. The first blast starts with motion.
All timbres and levels are estimates. No recording comes from Ford.

## Deflectors

Raise and lower a panel by hand. Listen for a dull stop up and a metal strike down.
The measured angle drives the electric motor, hinge noise and a separate hydraulic pump.
The pump is an artistic choice requested by Bezalel. Adjust PUMP in sound/machines.js.
A normal launch owns its panel. Living Deck owns all four and skips the flight JBD loop and strikes.

## Crew

Watch the launch team move clear or follow a walker from within 12 m.
Read the rig clock and the end of each leg swing. No joint solve. At most four nearby walkers.
Six samples per foot. Jog uses more gain and speed. A nearby running jet masks the crew.
Two working people within 7 m of each other and 26 m of the ear can call at 1x.
After the first 12–28 s, try every 27–72 s. A reply can come from the other worker.
The calls are synthetic effects, not real orders. Steps and whistle are recording edits.

## Rain

Raise storm past 0.28. Compare the edge of the deck with pilot view.
Two spatial voices mix metal roof, lake rain and computed drops at different rates.
In the cockpit, filtered impacts and a soft wash replace the open layers. These are estimates.

## Thunder

Enable lightning in a storm. Each observed pulse triggers one delayed roll. No flash means no hit.
Distance is an estimate from the pulse number, 700–4000 m. Delay is metres divided by 343
in audio seconds. Four rolls share a filtered field recording. Only a near hit has a computed crack.
At most two rolls overlap. Reset on jumps, pause, mute, hidden tab or lightning off.
See [integration plan](I29-HANDOFF.md) before combining this work with other branches.
