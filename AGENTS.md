# Working on CVN-78

- Start from the latest shared revision. Identify the source assets, the base commit and the round ID before editing. Use a feature branch for parallel work and reconcile changes before merging.
- Keep code and technical documentation in English. Keep source asset credits with every derivative.
- Ship work belongs in Models, Source and Web. Aircraft owns the airframes, rigs and placement. Ocean owns the water, weather and base renderer. Simulation owns the independent flight model and sound. The integrated viewer lives in apps/experience with a build entry point in Ocean.
- Consult config/versions.json before changing a dependency. The standalone simulation retains its older model pair. Review rig bindings, placement and animation ownership before promoting a new asset.
- Use metres. Blender uses X forward, Y port, Z up. The web scene uses X forward, Y up, Z starboard. Keep the moving ship transform separate from the model origin offset.
- Test affected standalone viewers and the integrated build. See apps/experience/README.md. Include known limitations and whether tests used a real GPU.
- Read Timelapse/README.md. Save one checkpoint for each completed visual round. Resolve parallel work before assigning the parent. Keep legacy snapshots intact.
- Before a round, reserve its ID: `node tools/rounds.mjs` shows the latest rounds, open claims and next free IDs. `node tools/rounds.mjs claim I14 I13 my-branch "Short title"` writes the claim to config/rounds/I14.json. Push it on the branch of the round before the work starts, then other chats see it. A round without a claim fails the checks.
- GitHub checks every branch: round IDs, film chain, Node tests and a build. Open a pull request to run the browser tests that the change needs. `node tools/affected.mjs origin/main` prints them. When you add a viewer file, tests/tools.test.mjs keeps unknown files on the full set, so list it in tools/affected.mjs only if a few tests cover it.
- Tasks, reviews and merges run through the project dashboard: read Docs/Dashboard.md. Report start, progress and the finished review there. Every merge into main waits for Bezalel's approval in the dashboard, and only the merge agent merges.
- Keep rounds apart, so that they merge without a conflict. Write no current round or version into shared headings and tables, config/versions.json has them. Do not build on a round that waits for approval if the task can start from main. If it has to, say so in the review with `node tools/chain.mjs`.
