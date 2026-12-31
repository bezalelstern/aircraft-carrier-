# Loading movie

Edit the 15 individual WebP originals in `apps/film/loading/`. The SHOTS array in
`apps/film/loading.mjs` sets the order. Keep the originals for the poster and
the slideshow fallback when playback fails. Reduced motion uses a still.

Run `node apps/film/render-loading.mjs` with FFmpeg and libx264 installed.
The current silent 720p H.264 loop lasts 36 seconds at 30 fps. Each shot
advances after 2.4 seconds with a 0.7 second overlap across the loop seam too.
Music remains under the existing separate playback control.

Build with `node Ocean/experience.mjs`. The offline HTML embeds the movie.
For hosting, run `node tools/split-page.mjs Ocean/dist/Ford-Experience.html web`
and deploy the whole output directory including Loading.mp4 beside the HTML.

The live scene starts behind the player. Graphics preparation adapted from
PR #51 yields between batches with an eight-second soft budget. Individual GPU
calls can still block, especially with software rendering. The arrival sequence
waits for a rendered scene and deck readiness with a planner timeout. It can
dissolve out of any point in the movie into the live, skippable descent.
