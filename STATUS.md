# Status

Last updated 31 December 2026, with PR #47, PR #50, PR #57, PR #64 and PR #63 merged. Check it against `git log`, the open pull requests and the dashboard before relying on it, and update it when a round lands.

## Now on main

| Part | Round |
| --- | --- |
| Integrated viewer | I67: the film look "Same as the film" goes with every sunset of the menu, and a distant ship no longer glows orange in Golden Haze, over I65: every ship lamp has a body, a place on the ship and light on the deck, and the landing aid has twelve cells whose ball follows the eye, over I58: the launch officer kneels and stands up with planted boots and a whole sleeve, over I51: daylight, moonlight, aircraft finishes and three optional sunsets (I38 to I51), over the front cockpit of I37 and the blast deflectors of I44. The marine air round of PR #50 is I52, because main already had an I44 |
| Ship | F05: hangar look after reference photos |
| Equipment | Q01: nine tow tractors |
| F/A-18F | G08 |
| Air wing | W05 (E-2D, MH-60R, MH-60S) |
| Deck layout | D21 |
| Sea | S52 |

Next free IDs: F06, S53, I68. The First Light branches claim I59 to I63 and I66. I64 was the first record of the film look round, before I65 landed. It is stored but not part of the film: I67 replaces it. PR #33 claims I30 on its branch, PR #58 I53, the First Light branches I52 (taken on main, needs a new number), I55 and I57. Check claims on open branches before taking an I number.

Recently merged: film look with every sunset (#63), deck lights and landing aid (#64), launch officer stance (#57), daylight and sunsets (#50), front cockpit (#47), snapshot repository (#55), I35 weapons, carts and holdback bar (#48), loading screen (#49), I36 crew transitions (#46), film download (#44), I31 cockpit (#43), F05 and I33 hangar (#42).

## Open pull requests

| PR | What | State on 30 Dec |
| --- | --- | --- |
| #58 `feature/launch-order` | I53: launch order (bar down before the stop, salute after full power, control check and burner, catapult at 13.4 s) and a shuttle that brakes over 12.6 m | Draft. Node tests and the deck recordings done locally. Browser tests and the I53 checkpoint not run yet (no Chromium in that environment). Merge waits for his yes |
| #53 `fix/review-performance` | Fixes from the deep review: cheaper pictures, the frame loop survives an error, a cost budget; CI only for PRs and main | Ready. Local tests passed (23 browser, 140 Node, software graphics). Bezalel decided local tests are enough before 1 Jan. Merge waits for his yes. Now conflicts with main. On the Intel card it was about 5% faster in the launch and about 5% slower at night (three clean runs each). Find the cause first |
| #51 `feature/preload` | Prepare shaders and textures behind the loading screen; sound allowed on the loading screen carries into the viewer | Conflicts with main. On the Intel card the first MH-60 take-off stalled 0.1 s instead of 0.8 to 0.95 s, and golden hour 0.13 to 0.18 s instead of 0.8 to 1.0 s. Browser tests not finished |
| #45 `feature/film-file` | The Film screen's download delivers the rendered film | Ready, no conflict. Full tests not run |
| #58 `feature/launch-order` | I53: launch bar, full power, control check, burner, then the salute | Draft. Its parent has to change from I51 to I67 |
| #59 `feature/deck-recovery-i55` | I55: First Light, deck crews, recovery and final reveal. Contains #33 | Conflicts with main |
| #33 `feature/cinematic-coverage` | I30: ten cinematic camera angles | Draft, conflicts with main (I35) |

Merge one at a time and update the next branch from main after each merge.

## Performance

Benchmark on Bezalel's PC (integrated Intel graphics, Medium, 1920x1080), I44 against PR #53: living deck 14.8 to 16.9 fps, launch 15.1 to 16.8, landing 12.3 to 12.8, film 11.7 to 11.8. One run each.

What costs the frame (experiments of 27 Dec, about 55 to 58 ms): the sea 17 to 21 ms, ship and aircraft materials 15 to 20 ms, shadows 3 to 8 ms. Pixels, not draw calls, are the limit. KTX2 textures mostly save memory. Nothing has been measured on a phone yet.

I51 against I44 on 30 December (same PC and settings, two runs each, one of I44 disturbed): no slowdown in the whole ship, parked deck, launch and night. Daylight was not measured.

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

1. Bezalel: say whether to merge #53. After it, update #51, #45 and #33 from main one at a time.
2. A PR that makes the sea and the materials cheaper away from the camera, with before and after pictures, then the benchmark again on the PC.
3. Benchmark on a phone, old and new build.
4. 1 January 2027: GitHub checks come back. Re-run checks on open PRs and set the dashboard reviews to the real result (Docs/plans/github-tests-paused.md).
5. Engine choice after the measurements.
