# Project notes

Bezalel's notes from the memory of the claude.ai project "Aircraft Carrier", copied on 29 December 2026. They record his wishes and decisions from the planning chats. Dated lines are what he said on that day; later decisions may replace them.

## Repository and workflow

- Repository: https://github.com/bezalelstern/aircraft-carrier- with a shared construction film pipeline under Timelapse/ (Timelapse/README.md is the reference).
- Timelapse capture is a permanent completion criterion for every development round, intermediate ones included: full cumulative model, unique tl_id on new objects, short English summary, run Timelapse/Scripts/record.py with the real latest parent and a unique round ID, verify, then commit and push with the development work.
- Never overwrite historical checkpoints, force push, create a competing timeline, or redesign the pipeline. Reconcile parallel changes before registering.
- If GitHub is unavailable, export the new checkpoint files as a ZIP preserving their paths.
- All textual documentation is in English; only the chat replies are in Hebrew.
- Decided 2026-12-24: every merge waits for his approval for now.
- 2026-12-24: approved merging the integrated flight-deck viewer into main; repo settings set for the model-promotion automation (Actions may open PRs, 7-day artifact retention).
- 2026-12-26: also has ChatGPT build parts on its own branches in parallel (crew passes and aircraft sound branches).
- 2026-12-27: GitHub spending limit reached, no GitHub tests until 1 January 2027; what to do meanwhile is in [plans/github-tests-paused.md](plans/github-tests-paused.md).
- His own computer: strong CPU, integrated Intel graphics only, no separate graphics card.

## Targets and end goal

- Target: Three.js first, Unreal Engine maybe later; for Unreal, plans (2026-12-24) to rent a GPU by the hour and wants to keep the rented time short to save money.
- End goal: a living, active ship where parts move, aircraft take off and land, people direct them and tractors drive around.
- Wants the integrated environment to eventually show project changes in near real time, with models, deck layout, sea and standalone simulation updating automatically.
- Decided 2026-12-24: the simulation viewer only watches, without giving orders.
- Decided 2026-12-24: small differences between model dimensions and real ones are not important.
- 2026-12-25: wants a cinematic video of the ship later, in the style of the Top Gun: Maverick opening.

## Aircraft

- Aircraft: F/A-18F Super Hornet like those serving on the Ford; chose bohmerang's free Sketchfab model as the base, starting with building its landing gear.
- When making comparisons for the aircraft, pay attention to the differences between the F/A-18 variants.
- Idea for the deck: parked aircraft shown as a light version, swapped for the full version when an aircraft starts to move.
- Other aircraft types on the Ford: use free, verified, detailed models, each with a light version for distant views; Hawkeye and Seahawk first. On 2026-12-24 asked for lights, full propeller/rotor rigs, take-offs and landings for these two.

## Ship

- Wants a later round adding wear and paint to the ship's stern and all parts below the flight deck, which feel too smooth.
- Decided 2026-12-27: steam on the catapults modelled on Nimitz-class ships, lingering and swirling on deck, though the real Ford doesn't work that way.

## Dashboard and living deck

- Project management dashboard (approved 2026-12-24, computer first, iPhone later): environment beside a task board, view each finished model against its previous version, approve merges himself, one dedicated agent doing merges.
- Living deck (2026-12-24): sequence of 8 aircraft based on real flight deck behaviour and times. 2026-12-25: deck handler moved to 3D and on by default, before handler task 5.
- 2026-12-25: weighing a simulation engine for the living deck because planning deck movements takes too long; wants everything dynamic; turned down a library of precomputed movements.
- 2026-12-25: go-ahead for a deck handler; will feed it rules and limits later; idea of it running a whole working day from the full aircraft layout.
- 2026-12-25: open questions list for the deck handler is [plans/deck-open-questions.md](plans/deck-open-questions.md); handler tasks 1 to 4 = dashboard tasks h01 to h04.
