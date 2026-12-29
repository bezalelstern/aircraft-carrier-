# The living deck

The viewer opens with a working flight deck. The [handler](../deck/HANDLER.md) decides who starts engines, launches, lands, parks, is towed and goes below. The viewer plays its decisions in 3D. It only watches: nothing in the viewer changes a decision.

**Fly → Living deck** stops and starts it, follows one aircraft, lists the orders with their seconds, and runs another flight plan. The player at the bottom has pause, 1× to 16×, a time line and the cameras of the flights. Dragging the picture takes the camera, **Auto** gives it back.

## Where the day comes from

| Case | Source |
| --- | --- |
| Page opened, or the plan is unchanged | `apps/deck/Day.json`, recorded by `node tools/deck-day.mjs`: two waves of eight F/A-18F, one E-2D, rescue helicopter, two exchanges by lift |
| Another flight plan | The handler decides it now, in a worker, while the first part plays already |

After a change in the handler, its rules or `Map.json`, record the day again. `tests/handler.test.mjs` fails until then.

## How it is drawn

`livedeck.js` reads the plan for one second and puts everything there. The clock can run, stop or jump.

| What | How |
| --- | --- |
| Folded F/A-18F | The light copies of the parked aircraft, moved |
| The one that launches or lands | The rigged jet through `flight.js`, with engines, wire, smoke, launch crew and sound. Its solved flight is the one that the handler planned with |
| Others with open wings | Up to three rigged doubles with the same geometry, the closest to the camera first. The rest are light copies with open wings |
| E-2D 600 and MH-60S 613 | Their rigged models whenever they do something |
| Tractors, tow bars, lifts, deflectors, shuttles, wires | From the plan |
| People | 74, from the plan. See below |
| Below deck | `apps/deck/hangar.js` fills the minutes while a lift is down. See below |

## People

`apps/deck/people.js` plans where everybody walks, after the handler and from its movements. Nobody has to jump aside, because everybody knows what comes: a place is given up nine seconds before something needs it, the way there goes around everything that stands or moves at that time, and they come back when the place is free again. They keep out of the catapults that fire, the landing area during a recovery, raised deflectors, lifts from the horn on, the exhaust and the propellers.

- Two launch crews: one for the bow, one for the waist. They walk from catapult to catapult. Director and holdback man meet each aircraft when it rolls onto the catapult. At the waist each catapult has its own, because two aircraft can arrive at once.
- `posts.js` lists the jobs, `follow.js` turns the plan into steps, turns and signals. Every pose is a function of the second.
- `tests/people.test.mjs` looks at the drawn steps of the recorded day and of a plan that is still being decided: nobody inside an aircraft or a tractor, off the deck, or in the way, and nobody jumps.
- A person who would come too late is left out. In the recorded day that is one holdback man, once.

## Lights in the dark

With **Lights → Auto** an aircraft on deck is dark from sunset to sunrise, parked, towed or taxiing. The pilot turns the lights on at full power, 4.6 s before the catapult fires: that is the salute, and the catapult officer answers it. After a landing they go out 1 s after the stop in the wire. The landing area is lit from 120 s before an approach begins until 6 s after the stop, and dark in between. **On** shows all lights as before. The time of 4.6 s follows the launch script of the crew, no source gives it. Since round I32 the quiet deck and the deck story follow the same rules: [LIGHTS.md](LIGHTS.md).

## Below deck

The hangar is ship round [F04](../../Docs/Ford-F04.md). While a lift is down: chains off, the broken aircraft is towed in nose first and to the left, the ready one is pushed out tail first from the right, chains on. That takes 231 of the 300 s of the rulebook. Beside the forward lift the crew then takes the broken aircraft away and brings the next ready one, so this lift can work twice a day. The other two work once. Two cameras belong to it, **Hangar** and **Hangar opening**, and Auto uses them.

`tests/hangar.test.mjs` checks the whole choreography for contact with the frame, the walls, and each other.

- Hours without movement are skipped, and the player says so. After the last aircraft the day starts again.
- The sea runs at most at double speed, however fast the deck runs. Above 4× there is no sound.
- `?live=0` opens the page with a quiet deck. The browser tests use `?qa`, which is quiet as well.

## Limits

- Nobody walks beside a towed aircraft, and nobody walks in the hangar.
- People keep clear of aircraft and machines, but two of them may pass closely.
- Aircraft that wait with running engines show no heat or nozzle movement. Only the one that launches has an afterburner.
- Speeds, places and the order of the work below deck are estimates.
- A light copy and a rigged double differ slightly when one replaces the other.
- About 2% more draw calls and 3% more triangles than round I19 at a launch (1,848 and 6.1 million, counted when the living deck was new). What a picture costs now: [Performance](OPTIMIZATION.md). Not measured on a real graphics card or phone.
