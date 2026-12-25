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
| People | Those around the deck step aside for whatever moves. The launch crew goes to the catapult in use |

- Hours without movement are skipped, and the player says so. After the last aircraft the day starts again.
- The sea runs at most at double speed, however fast the deck runs. Above 4× there is no sound.
- `?live=0` opens the page with a quiet deck. The browser tests use `?qa`, which is quiet as well.

## Limits

- The launch crew appears at the next catapult, it does not walk there. Nobody walks in front of a tractor or a taxiing aircraft.
- Aircraft that wait with running engines show no heat or nozzle movement. Only the one that launches has an afterburner.
- Lights on deck are not dark while taxiing at night, as they would be in service.
- An aircraft that goes below disappears at the bottom of the lift. There is no hangar.
- A light copy and a rigged double differ slightly when one replaces the other.
- About as many triangles as a single launch before (5.5 million at the most). Not measured on a real graphics card or phone.
