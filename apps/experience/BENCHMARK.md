# Benchmark

**Picture and sound → Benchmark** in the panel, or `?bench` after the address. It takes about four minutes. Keep the window in front.

Nine scenarios on medium, the whole ship, flight deck and launch also on light and high, and the whole ship once more. Code: `bench/scenarios.js`.

- Drawn at 1920 x 1080 with pixel ratio 1, whatever the window. The automatic resolution is off.
- The normal drawing loop runs. A fixed random seed per scenario. The simulation follows the real clock, so every run covers the same seconds of the scene.
- The screen caps the loop at its refresh rate. JavaScript time and graphics card time show what is left.
- **Targets** (proposed, `bench/stats.js`): median 33.3 ms and 95% 50 ms. The film: 41.7 ms and 50 ms.
- Software drawing (no graphics card) is marked. Its times do not count.
- `?bench` also reports the load time.
- Closing the report reloads the page. The saved quality choice is not changed.

## Full experiments

**Full experiments** beside the button, or `?bench=limit`, takes about ten minutes. The flight deck, the launch and the night each run as they are and then with one thing changed (`bench/scenarios.js`, `Ocean/experiments.js`): four picture sizes, Light and High, lens, sea reflection, sun shadows, shadow edges, surrounding light, texture filtering, materials, sea, sky, ship, aircraft, people, lamps, time standing still, one combination, and as it is again. **GPU saved** is the graphics card time against the first run of the scene. The last run shows the noise. The parts overlap, so the savings do not add up.

The report offers **Test without antialiasing**: the page reloads and runs the three scenes as they are. Compare its GPU time with the first report.

## Secondary motion of the crew

`?bench=secondary` plays shots 04, 11, 13 and 36 of First Light, each alone and over and over: with all of the secondary motion, without the wind, without the jet, without the straps, with none, and with all again. About four minutes. **GPU saved** and the difference in **JS ms** against the first run of the same shot are the cost of that layer. The last run of a shot shows the noise. `only=shot04` runs one shot.

Not yet covered by a test.

Address options for tests: `warm=` and `secs=` seconds, `only=ship,film`, `size=640x360`, `levels=medium`, `frames=1`.

Plan and next stages (switches that find the limit, counter budgets, history): `claude/benchmark-plan.md` in the project.
