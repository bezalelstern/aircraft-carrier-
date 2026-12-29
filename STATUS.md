# Status

Last updated 29 December 2026, on `main` f8be05c (PR #52 merged). Check it against `git log`, the open pull requests and the dashboard before relying on it, and update it when a round lands.

## Now on main

| Part | Round |
| --- | --- |
| Integrated viewer | I44: worn blast deflectors and catapult steam, steam Off by default |
| Ship | F05: hangar look after reference photos |
| Equipment | Q01: nine tow tractors |
| F/A-18F | G08 |
| Air wing | W05 (E-2D, MH-60R, MH-60S) |
| Deck layout | D21 |
| Sea | S52 |

Next free IDs from `node tools/rounds.mjs`: F06, S53, I45. PR #50 already claims I38 to I51 on its branch, so check claims on open branches before taking an I number.

Recently merged: I35 weapons, carts and holdback bar (#48), loading screen (#49), I36 crew transitions (#46), film download (#44), I31 cockpit (#43), F05 and I33 hangar (#42).

## Open pull requests

| PR | What | State on 29 Dec |
| --- | --- | --- |
| #53 `fix/review-performance` | Fixes from the deep review: cheaper pictures, the frame loop survives an error, a cost budget; CI only for PRs and main | Ready, no conflict. Local tests passed (23 browser, 140 Node, software graphics). Bezalel decided local tests are enough before 1 Jan. Merge waits for his yes. Will conflict with #51, #50 and #33 |
| #51 `feature/preload` | Prepare shaders and textures behind the loading screen; sound allowed on the loading screen carries into the viewer | Conflicts with main (`tests/livedeck.py`). Waits for his check on PC and phone |
| #45 `feature/film-file` | The Film screen's download delivers the rendered film | Ready, no conflict. Full tests not run |
| #50 `feature/daylight-realism` | I38 to I51: daylight, moonlight, aircraft finishes, sunset styles | Draft, conflicts with main |
| #47 `feature/cockpit-depth` | I37: front cockpit sightline, throttle, side consoles | Draft |
| #33 `feature/cinematic-coverage` | I30: ten cinematic camera angles | Draft, conflicts with main (I35) |

Merge one at a time and update the next branch from main after each merge.

## Performance

Benchmark on Bezalel's PC (integrated Intel graphics, Medium, 1920x1080), I44 against PR #53: living deck 14.8 to 16.9 fps, launch 15.1 to 16.8, landing 12.3 to 12.8, film 11.7 to 11.8. One run each.

What costs the frame (experiments of 27 Dec, about 55 to 58 ms): the sea 17 to 21 ms, ship and aircraft materials 15 to 20 ms, shadows 3 to 8 ms. Pixels, not draw calls, are the limit. KTX2 textures mostly save memory. Nothing has been measured on a phone yet.

## Top findings of the deep review (28 Dec)

- The living deck redraws shadows every frame, and at night two 2048 depth maps for the floodlights. Partly handled in #53.
- Texture memory about 660 MB as decoded RGBA8; some textures oversized or loaded twice.
- The frame loop stopped on any exception, with no handling of a lost WebGL context. Handled in #53.
- The quality controller reads 30 Hz throttling (iOS Low Power Mode) as a slow device and locks the ceiling.
- Flight solves run on the main thread in the living deck.
- There was no performance budget gate. Draw calls grew from 279 (I02) to 1,848 (I36). #53 adds a cost budget.
- No open PR had green GitHub checks, and push plus PR ran CI twice.

## Open work by category

Task numbers are the dashboard's (`tasks/<id>`). Full list in the dashboard.

- **Decisions for Bezalel:** target computer, phone and frame rate (102); landing sound (103); how to share given the non-commercial F/A-18F license (106); Q04 small items (104) and more aircraft types (105); deck handler H5 fuel and arming (h05); film M01 shot order, render place, music (m01); engine choice.
- **Performance:** cheaper sea and materials where the difference does not show; budgets for triangles, calls and page size (202); light mode for phones (204); shadows at 15 to 20 Hz, landing solver in a Worker, simple ship at distance, lazy loading (OPTIMIZATION.md); F/A-18F light versions over budget; phone benchmark.
- **Camera and replay:** line-of-sight check before each cut; full-scene replay; draggable deck story timeline; third-person walk camera.
- **Film:** M03 to M18, film soundtrack, final 4K master.
- **Crew:** all deck crew placed with roles (808), MH-60 guide, colored wands at night, hangar crew, unused crew clips.
- **Living deck:** H8 failures (missed wire, wave-off, stopped launch), H9 and H10, all four catapults together (904), full day loop (905), collision avoidance (705), lift pairs.
- **Aircraft:** stowed wheel clearance, moving struts on MH-60 and E-2D nose, tie-down chains (504), folded widths, targeting pod.
- **Ship:** crash crane Q02 (401), hangar doors and weapons elevators (307, 308), lift rails (313), deflectors rise as one panel, wear below the flight deck.
- **Lights:** sources for open questions, deck status light, MH-60 signals, beacons and catapult lights, lit deck reflected in the water, turning ship with curved wake.
- **Sound:** all running aircraft heard, landing sounds, PA calls, mixing and voice limit, cockpit sounds.
- **Release:** compare the living deck with photos, credits and licenses, unverified E-2D model author.

## Next steps

1. Bezalel: say whether to merge #53. After it, update #51, #45 and the drafts from main one at a time.
2. A PR that makes the sea and the materials cheaper away from the camera, with before and after pictures, then the benchmark again on the PC.
3. Benchmark on a phone, old and new build.
4. 1 January 2027: GitHub checks come back. Re-run checks on open PRs and set the dashboard reviews to the real result (Docs/plans/github-tests-paused.md).
5. Engine choice after the measurements.
