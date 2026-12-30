# Repository review

Written 24 December 2026, 13:10. **Carried out at Bezalel's request, 24 December, 16:50, at `main` 00d9225.**

## Recommendations and what became of them

| No. | Recommendation | State |
| --- | --- | --- |
| 1 | Test before merging | **Done.** `.github/workflows/checks.yml`: every branch gets round IDs, film chain, all Node tests and a build in about a minute. Pull requests and `main` also get browser tests |
| 2 | Close the test gaps | **Done.** All browser tests run, chosen by `tools/affected.mjs` from the changed files. An unknown file asks for all of them. `Ocean/weather.test.mjs` works again. Content that passed once is not tested again |
| 3 | Large files in GitHub Releases | **Blocked.** GitHub access of the work environment may not create releases (403). Bezalel approved it. It needs a computer with his own access |
| 4 | Claim round IDs in the repository | **Done.** `config/rounds.json` and `tools/rounds.mjs`, with tests. Finished film rounds cannot be edited unnoticed |
| 5 | Port the motion branch | **Done as I13.** See `apps/experience/MOTION.md` in the repo |
| 6 | Split `index.js` | **Done.** 2,051 lines became about 540, plus eleven files in `apps/experience/panels/`. No change in behaviour |
| 7 | Clean up | **Partly.** Pull requests #1 to #3 are closed. Deleting branches and turning on automatic deletion are blocked for the work environment (403) |
| 8 | Measure on a real phone and computer | **Open, needs Bezalel** |

## Automation time

| Test | Before | Now |
| --- | ---: | ---: |
| `controls.py` on the server | 1,173 s | 291 to 621 s |
| All browser tests | Not run | 13 to 26 min, eight tests |
| Model workflow without a new model | 26 min | About a minute |
| Film workflow | Downloads the whole repository | Skips the 1 GB of snapshots, checks the latest source of each track |

The server is not equally fast on every run.

## Left for Bezalel

- Delete these branches, all fully in `main`: `aircraft-g07`, `aircraft-versions-wip`, `feature/air-wing-flight`, `feature/crew-on-deck`, `feature/deck-crew`, `feature/deck-story`, `feature/f02-weapons`, `feature/night-wireframe`, `feature/towing`, `infra/checks`, `integration/flight-deck-i01`, `integration/flight-deck-i03`, `ocean-s01-s16`, `ocean-s17-s21`, `ocean-s22-s26`, `ocean-s27-s31`, `ocean-s32-s35`, `sea-wake`.
- Superseded, not in `main` as such: `integration/i02-motion-contact` (now I13), `ocean-s36-s39` and `ocean-s40-s41` (moved by hand), `auto/models-ship-E04-main`, `-F01-main`, `-F02-main`.
- Settings → General → Automatically delete head branches.
- Releases for the snapshots, or the decision to leave them in Git.

## Size

- 2.8 GB in the current tree. Film snapshots 1.0 GB, F/A-18F 389 MB, Models 307 MB, Archives 262 MB, Web 203 MB.
- Ship round F02 added 137 MB. At that pace the repository passes 5 GB after about 16 more ship rounds.
- GitHub advises under 1 GB and strongly advises under 5 GB per repository.
- Branch protection is not available for a private repository on the current GitHub plan, so a failed check warns but does not stop a merge.
