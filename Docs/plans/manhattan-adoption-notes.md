# What to adopt from "Manhattan" (patch.gg/blendi/manhattan)

Review of 27 Dec 2026, commit 969d71b. A walkable Manhattan in Three.js/WebGL2 by Blendi. MIT for original code and project-owned art; third-party data and assets keep their own terms. Copying code requires keeping the copyright and license notice.

Read: README, `lens.js`, `city/quality.js`, `city/steady.js`, file list. Not run, not measured.

Source: https://patch.gg/games/blendi/manhattan/source

## Recommended, in order
1. **Auto quality** (`city/quality.js`): first-visit pick from GPU name, cores, memory, touch; adaptive resolution from median and 80th-percentile frame time with hysteresis; a downgrade is remembered for 3 days only. Policy is a pure function tested in Node. Ours defaults to Medium for everyone and `sharpness.js` uses the mean.
2. **A/B URL switches for visual changes** (`?stockLens`, `?classicLight` in `lens.js`): compare before and after in one build.
3. **Temporal steadying of thin parts** (`city/steady.js`): camera jitter plus reprojected history, moving surfaces flagged in alpha. Candidate for nets, railings, masts. Risk: ghosting over moving sea and aircraft. Prototype first, only if shimmer is visible.
4. **Asset manifest** (`ASSET_NOTICES.json`, `tools/assets.cjs`): per shipped file sources, changes, digest, open checks, with an audit command.

## Not worth it
- `lens.js` as a whole: tuned to street canyons with a fixed sun direction. We already have bloom, grain, vignette (cinema lens) and wheel contact shadows.
- Auto exposure and aerial perspective from the same shader: need an HDR pipeline; our sea and sky write final colors.
- City streaming and tile build: we have one ship.

Status: nothing implemented; waiting for the user's choice.
