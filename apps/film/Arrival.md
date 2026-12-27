# Flight deck loading sequence

The integrated viewer embeds eleven WebP stills before the game bundle. No video decoder, audio permission, server or CDN is required. The sequence follows the I30 camera study with the wing still omitted and two additional crew close-ups. The playable camera list remains intact. These are project renders from the earlier I10 environment and C01 crew studies. Retain the existing model and texture credits in Ocean/LICENSES.txt.

- Build the usual viewer with `node Ocean/experience.mjs` after installing Ocean dependencies. The standalone sea viewer does not include the introduction.
- The stills loop while resources load. The first successful scene render, the live deck's readiness and a minimum 2.1 seconds since the loader appeared gate the reveal. If the live planner is delayed, a rendered scene can still take over after eight seconds. The player never needs to wait for the full loop.
- The overhead image comes from the live camera. The overlay fades over 850 ms. The camera holds overhead for another 700 ms and descends for 5.6 seconds. Its coordinates stay relative to the hull. At 26.5 m above the waterline, about 6.5 m above the deck, OrbitControls take over with the same eye and target. The living deck keeps running. This ends in free orbit, not walking mode.
- Skip intro, Escape or reduced motion goes to the endpoint on the next available scene frame. Use `?intro=0` to keep the former startup. Explicit view, live=0, QA and benchmark URLs bypass the introduction.
- The static layer belongs to loading.mjs. The flight path, timing and handoff belong to arrival.mjs. The integration invokes pose after the deck tick and painted after the final scene pass. Use the existing cinematic quality coverage during the descent.
- Run `node --test tests/arrival.test.mjs` for image integrity, frame fit and flight path checks. No browser verification was performed for this change. Review the transition on real hardware before promotion.
