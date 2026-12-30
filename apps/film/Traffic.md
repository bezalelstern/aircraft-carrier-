# Deck Cycle • Traffic

The 2:16 cut adds 573 frames after rc29. It keeps the 83-shot edit and its source timing available separately. Choose **Scene → Cinematic → Start at lift** to review the inserts or **Deck Cycle · 2:16** to start at the beginning. Use the flight deck layout, 60 crew, catapult 2 and default flight parameters.

| Frame at 24 fps | Camera | Staging |
|---:|---|---|
| 1184 | liftPair | Look down over the port aft edge, then move back 6.1 m and tilt up as C1 and C2 rise together. Hold at deck level before cutting. |
| 1340 | taxiGap | Hold near the D6 row as the taxiing jet crosses behind it. |
| 1418 | taxiTail | Shift forward to the D7 row to see the cockpit pass through the gap. |
| 1490 | taxiLow | Drop to 67 cm and follow the final braking movement. |
| 1544 | holdIn | Follow the holdback worker approaching the nose wheel and kneeling. |
| 1589 | holdOut | Reverse the view as the worker runs clear. |
| 1655 | directorRun | Pan with the director leaving the track and bracing. |
| 1709 | holdBoots | Repeat the clearing run at 27 cm above the deck for a footfall insert. |

The three taxi angles overlap one F/A-18F taxi to the shuttle. The parked rows provide real foreground geometry. The crew shots follow two moving characters by their existing role keys. The edit reuses the launch choreography and keeps camera shake off.

The lift follows a smooth 5.95 s cinematic rise of 10.52 m. The stage samples the existing machinery from flight time and updates the parked aircraft height on each sample. Seeking away or ending playback restores the previous lift height. A different parking layout can leave the lift empty.

After building the viewer, use a dedicated output folder.

```sh
node Ocean/experience.mjs
python3 apps/film/render.py /tmp/traffic --deck-traffic --size 1280x536 --samples 8
python3 apps/film/cut.py /tmp/traffic /tmp/traffic.mp4
```

For isolated review add `--shots liftPair,taxiGap,taxiTail,taxiLow,holdIn,holdOut,directorRun,holdBoots` to the render command. The original `--reference-cut` still produces 2,691 frames. The extended version produces 3,264. Source assets and credits are unchanged.
