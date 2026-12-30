# CLAUDE.md

USS Gerald R. Ford (CVN-78): a Blender model of the ship and an offline Three.js viewer, the "Flight Deck", where the sea, the ship, deck equipment, a rigged F/A-18F, E-2D and MH-60 air wing, deck crew, a living deck, lights, sound and a cinematic film run together. Owner: Bezalel. The end goal is a living ship: parts move, aircraft launch and land, people direct them and tractors drive around. Three.js first, Unreal Engine maybe later.

@AGENTS.md

## Start here

- [STATUS.md](STATUS.md): where the project stands, open pull requests, open work, next steps. Read it first, check it against `git log` and the open PRs, and update it when a round lands.
- [Docs/project-notes.md](Docs/project-notes.md): Bezalel's wishes and decisions from the planning chats.
- [Docs/plans/](Docs/plans/README.md): plans and working notes from the claude.ai project. Their status lines are dated and can be stale. Older text that says `claude/<name>.md` means `Docs/plans/<name>.md`.
- [Docs/Dashboard.md](Docs/Dashboard.md): tasks, reviews and merges. [apps/experience/README.md](apps/experience/README.md): the viewer. [Timelapse/README.md](Timelapse/README.md): the construction film.
- `config/versions.json` names the current round of each part (experience, ship, equipment, aircraft, airwing, layout, sea). Never write a current round into shared headings or tables.

## Map

| Folder | What lives there |
| --- | --- |
| Models, Source, Web | The ship: Blender files, scripts, standalone web viewers |
| Aircraft | F18F, AirWing (E-2D, MH-60R/S), Layout (parked aircraft) |
| Ocean | Water, weather, base renderer, and `experience.mjs`, the build entry of the viewer |
| apps/experience | The integrated viewer (`index.js`, `panels/`, living deck, lights, sound, bench) |
| apps/deck, apps/film, apps/dashboard | Deck map and deck engine, cinematic film, project dashboard page |
| Simulation, Landing | Standalone flight model and sound, arrested landing |
| Crew, Stores | Deck crew, weapons, tanks, carts |
| Timelapse | Construction film: manifests, frames, indexes, snapshot records (Assets), scripts |
| config/rounds | Round claims. tools: rounds, chain, affected, promote, deck tools. tests: Node and browser tests |

A shallow clone of main is about 1.6 GiB packed plus a 2.2 GB checkout, mostly old model versions in Aircraft, Models, Archives and Web. The full history is larger, because the moved snapshots stay in it. A clone with `--filter=blob:none` or a sparse checkout is enough for code and docs work.

Timelapse snapshot files (.blend, .html) live in the private, append-only repository bezalelstern/aircraft-carrier-snapshots (`config/snapshots.json`), never in this one. Fetch one with `python3 Timelapse/Scripts/assets.py fetch ID` (into Timelapse/Snapshots, which Git ignores). See Timelapse/README.md.

## Build, run, test

Node 22+, Python 3.12, Playwright for Python and a Chromium for the browser tests.

```sh
npm ci --prefix Ocean
node Ocean/experience.mjs              # builds Ocean/dist/Ford-Experience.html, open it in a WebGL 2 browser
node tools/rounds.mjs check origin/main
node --test tests/*.test.mjs
for f in Ocean/*.test.mjs Landing/Source/test.mjs Simulation/Source/test.mjs; do node "$f" || echo "FAILED $f"; done
(cd Timelapse && python3 -c "import sys; sys.path.insert(0,'Scripts'); from film import timeline; timeline()")
node tools/affected.mjs origin/main    # names the browser tests the change needs
CHROMIUM=/path/to/chrome python3 tests/NAME.py
```

- Benchmark: open the built page with `?bench`, or Scene, Picture and sound, Benchmark. About 4 minutes at 1920x1080. See apps/experience/BENCHMARK.md and OPTIMIZATION.md.
- Browser tests draw with software graphics (SwiftShader). Say in every review whether a real GPU or phone was used.
- Bezalel's computer runs Windows with a strong CPU and integrated Intel graphics only. The Timelapse scripts are tested on Linux and need Blender 4.3.2, Pillow and FFmpeg.

## Working rules

- Chat with Bezalel in Hebrew. Code, commits, PRs and all documents in English.
- Every development round, intermediate ones included, ends with a Timelapse checkpoint: full cumulative model, unique `tl_id` on new objects, short English summary, `Timelapse/Scripts/record.py` (or `integration.py` for I rounds) with the real latest parent and a unique round ID, which stores the snapshot file in the snapshot repository and writes `Timelapse/Assets/ID.json`, verify, then commit the manifest, frame, index and record and push them with the work. Never commit a snapshot file.
- Claim the round ID first with `node tools/rounds.mjs claim ...` on the branch of the round.
- Never force push, never overwrite a historical checkpoint, never create a competing timeline or redesign the pipeline. Reconcile parallel changes before registering. If GitHub is unavailable, hand over the new checkpoint files as a ZIP with their paths.
- One feature branch per round. Every merge into main waits for Bezalel's explicit approval, in the dashboard or in the chat. Merge only after he says so.
- GitHub Actions are off until 1 January 2027 (spending limit). Run the tests above locally and report them as local results. Details: Docs/plans/github-tests-paused.md.
- Other agents (other Claude chats, ChatGPT) work on their own branches in parallel. Before starting, look at open PRs and claims for the same files.

## Key decisions

- Merges wait for Bezalel. The simulation viewer only watches, it gives no orders.
- Small differences between model and real dimensions are not important.
- F/A-18F Super Hornet as on the Ford, based on bohmerang's Sketchfab model (CC BY-NC-SA 4.0, non-commercial only). Mind the differences between F/A-18 variants.
- Every aircraft type gets a light version for distant views. Parked aircraft use it and swap to the full model when they move.
- The living deck is dynamic, run by a deck handler with rules. No library of precomputed movements.
- Catapult steam is modelled on Nimitz-class ships, though the real Ford does not work that way. Default steam is Off.
- Engine: not decided. A Claude comparison (29 Dec) suggests Unreal 5.9 only after a vertical slice is measured against the web viewer, and staying on the web viewer on a machine with integrated graphics. Keep the web viewer for iPhone and link sharing either way.
