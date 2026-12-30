# Deck engine plan

25 December 2026. Bezalel asked whether a simulation engine would solve the slow work on the deck, and brought a recommendation from Gemini. **Status, 02:30: steps 0 and 1 are built** on branch `feature/deck-engine` (9c70e52, no pull request yet) and are on the deck map as the program "Send an aircraft: it finds its way". Stopped there so that he can try it.

**His goal, 02:12:** load the full layout and let the engine run a whole working day with launches of all types. Proposed order: one wave of F/A-18F, then all types, then a day.

**Status, 07:00: H1 to H4, H6 and H7 are built.** The handler runs 1 to 4 waves of F/A-18F with an E-2D, a rescue helicopter and broken aircraft that go below by lift. Branch `feature/deck-engine`, pull request #17, waits for approval after #16. How it works: `apps/deck/HANDLER.md`. What was decided without him: `claude/deck-own-decisions.md`. Still open: H5 fuel and weapons, H8 faults, H9 lights and calls, H10 a full day.

**Status, 04:05 (older): the handler runs one wave of F/A-18F by itself** (his go-ahead, 02:36). It is the program "Handler: runs a wave by the rules" on the deck map, on branch `feature/deck-engine`, no pull request yet. He will feed it all rules, conventions and limits later: they go into `apps/deck/rulebook.js` as rows, and the handler itself stays as it is. Next: make its decisions quicker, then a second wave, other types and a whole day.

## Result of the first handler, one wave (measured, 04:05, replaced since)

- From the full layout, waves of 4 to 16 aircraft were run: launch, land, park, tow back. All ended with everyone on a spot. A separate check looks at every half second.
- One contact was found at 15 (a tractor on its way home and the parked MH-60R). The path check was made finer after it. The sizes 9 to 16 were not run again with the last version.
- It moves blockers aside, also the one who blocks a blocker. A spot that was emptied for that stays empty until the one behind it is filled.
- Eight aircraft take 1 to 2 minutes to decide, sixteen up to about 5. The page plays while it decides.
- The rulebook has 18 rules and preferences and 21 numbers. Each says published, measured or estimate.

## Result of steps 0 and 1 (measured)

- Planning the event of eight takes 12 s instead of 91. Launches and landings are the same. Aircraft 212 stops slightly elsewhere, so the order of the last tows changed and the event ends 45 s later.
- All 24 movements of the event are found live. Of 600 random ways, 544 were found, none touched anything.
- Full deck, one order each: 52 of 66 done, most of them in 0.1 s. The other 14 were for 212, 214, 215, 224 and 225, which stand boxed in.
- Six decks with random orders while others move: 274 orders, no contact. A tow took up to 6 s to find.
- When there is no way, it names the neighbour that would have to leave. Moving that neighbour is the handler's job (step 3).
- Ways can be more winding than a person would choose. Only the F/A-18F drives so far.

## Answer

Yes, an engine fits. Not the one Gemini describes, because its graph of points is too coarse for this deck. Recommended: an event engine that decides who does what and when, and finds every way live, from where things stand at that moment.

**Changed on 25 December, 01:27:** the first version of this plan had a library of movements computed in advance. Bezalel turned it down, because it would limit him later. He wants everything dynamic. A measurement supports him, see "Live ways".

## Where the time went (measured)

The event of eight aircraft, `apps/deck/cycle.js`, two-core cloud machine:

| Part | Share of one planning run of 91 s |
| --- | --- |
| Shape of the turns, computed again and again (`offset`) | 65% |
| Is the way free of standing aircraft (`open`, all inclusive) | 21% |
| Is it free of moving ones over time (`clash`, all inclusive) | 3% |

- One table for the turns brings the run from 91 to 42 s with exactly the same result. Tried in a throwaway copy, not in the repository.
- The bigger loss was not the computer. Where aircraft wait after landing, and in which order they are towed, was found by hand in about 25 attempts. Nothing in the code searches for it.
- Playing a finished plan is fast: 13,851 moments in 73 ms.

An engine does not help with the browser tests on GitHub (about 50 minutes, shortened by `feature/merge-flow`) or the frame rate of the 3D viewer.

## Live ways (measured)

`findRoute` in `apps/experience/route.js`, which the tractors use today, between random places on a deck with the eight aircraft gone:

| Vehicle | Found | Middle | Slowest tenth from | Worst |
| --- | --- | --- | --- | --- |
| Tractor | 58 of 60 | 35 ms | 163 ms | 320 ms |
| F/A-18F as one rectangle | 58 of 60 | 65 ms | 689 ms | 1,561 ms |

A new map of the deck takes 79 ms. The code is not tuned for speed. Not covered by this: tight spots with the true shape, pushing back with a tow bar, smooth steering, and others that move at the same time.

## Gemini's ideas, checked

| Idea | Verdict |
| --- | --- |
| Rules and algorithms first, no swarm of AI agents | Right |
| Logic apart from the 3D view, plain recordings to play | Right, and already done: `apps/deck` runs without a renderer and writes `Cycle.json` |
| Fixed seed, all settings in one file | Right, missing today |
| Catapults, wires, tractors, spots and crews as things that are taken and given back | Right, only partly there |
| The most urgent aircraft plans first, the others give way | Right, this is what `cycle.js` does |
| Scores for every run | Right, missing |
| Machine learning only later, for disruptions | Right. Probably never needed |
| Graph of points, one aircraft per point | Not for aircraft. Parked neighbours stand 0.84 m apart and an aircraft is 18 m long. Large points forbid real parking, small ones miss a wing. Fine for tractors, people and rough counts |
| Space-time A* in steps of one second | Weak fit. Aircraft wait for minutes, speed up slowly and are pushed backwards. Safe intervals (SIPP) with priorities suit this better, and are used for airport taxiing |
| 1 to 15 s for 1,000 launches | Not measured, and assumes the graph |
| Pair checks are the danger for speed | Not here, 3% |
| TypeScript, `CarrierFlightController` | Not in this repository. It is JavaScript. No reason to change |
| `discrete-sim`, `SimScript` | Both exist. `SimScript` was last changed in 2022. A queue of events is small enough to write here |
| Optuna 5.1.0, OR-Tools 9.15, SimPy 4.1.2 | The versions exist. Only useful once there is an engine to tune |

**Missing in his answer:** where aircraft wait, how a tractor pushes one back into a narrow spot, and what happens when two block each other. That was the hard part.

## Alternatives

| Way | For | Against |
| --- | --- | --- |
| Plan every scene by hand, as now | Nothing to build | Every change costs hours |
| Graph engine, as Gemini | Very fast, good for launches per hour | Positions are not real, cannot be shown in 3D |
| **Event engine with live ways** | Real positions, any layout, any number, reacts to what happens | More computing in each run than a library |
| Event engine with a movement library | Fastest real positions | Only ways that were computed before. Turned down |
| Mathematical optimizer from the start | Best order in theory | In an MIT study the rules of experienced handlers often did better than the optimizer |
| Reinforcement learning | Can react to surprises | Long training, hard to explain, needs the engine first |
| AI agents | Good at inventing scenarios and reading results | Slow, costly and blind to clearances as drivers |

## How it is built

1. **Live way finder.** One search for aircraft, tractors and tows, from any place to any place, with the true shapes, forwards, backwards and with a tow bar. It knows what stands on deck and what will move, and prefers to wait when that is quicker. It may remember a way it has found, but only to save time. It checks the way again before use, and nothing depends on it.
2. **Event engine.** A clock, a queue of events, things that can be occupied, the rules of `rules.js`, a seed.
3. **Handler.** Decides at every event, not once at the start: waiting places, order, tractors. When something changes, everything that has not begun is planned again. First with the rules of real handlers, then by trying variants and keeping the best.
4. **Checker.** `tests/cycle.test.mjs` stays separate and trusts nobody.
5. **Players.** The map now, the 3D viewer later, both from the same recording.

## Steps

| Step | Work | Done when |
| --- | --- | --- |
| 0, done | Table for the turns | Planning takes half the time, same result |
| 1, done | Live way finder with true shapes, push back and moving traffic | All movements of today's event are found live, and also from 200 random places. Goal: usually under 0.1 s for each, not measured yet |
| 2, partly | Event engine with seed and settings file | It makes today's event, and 100 different seeds run without contact or standstill |
| 3, done | Handler finds waiting places and order, up to four waves | Eight, ten and twelve aircraft work without places written by hand |
| 4 | Controls and scores on the map: aircraft, tractors, landing interval, duration of each job. Compare two runs | He changes a value and sees total time, waits and the bottleneck |
| 5 | Disruptions: missed wire, wave-off, broken catapult or tractor | The engine plans again from that moment |
| 6, partly | E-2D, rescue helicopter and lifts are done. Open: fuel, weapons, directors as a limit | Each has its own test |
| 7, done | The recording in the 3D viewer | He asked on 25 December. Built as round I19, see `claude/living-deck-plan.md`. New handler work (H5 and later) has to show in 3D as well. After a change in the handler run `node tools/deck-day.mjs` |

An optimizer such as Optuna can follow step 4 if the simple search is not good enough.

**Risks**

- Pushing back into a narrow spot is the hardest live search. Step 1 shows early whether it is quick enough, so stop and look again after it.
- When decisions are made as things happen, aircraft can block each other. The engine has to notice it and make room, for example by moving one away. This belongs to step 2.
- A run with many aircraft takes longer than playing a recording. The map can compute while it plays. A comparison of hundreds of runs works in the background.

## Sources

- Event simulation with a deck graph, for sortie rate: https://www.sciencedirect.com/science/article/pii/S209267822500055X
- Event simulation with spatial limits, launch only: https://pmc.ncbi.nlm.nih.gov/articles/PMC12293827/
- Priorities with safe intervals for airport taxiing: https://journals.open.tudelft.nl/ejtir/article/download/7459/6165
- Handlers' rules against an optimizer, MIT: https://dspace.mit.edu/handle/1721.1/90332
