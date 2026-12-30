# First Light • Deck life and recovery

I55 extends I52. It needs the camera system from I30 and the launch cut from I52. Neither existing timeline is replaced. Source assets and credits are unchanged. The full edit keeps the launch camera paths with the five original mechanical buzz settings and no handheld noise.

## Playback

Build the experience as described in FirstLight.md. In Scene → Cinematic use **Deck life + landing** for the 38 recovery shots only, or **First Light · 1:56.5** for all 58. Arrow keys cut in both directions. Escape restores the previous settings. The new edits use the sunset film grade, calm water, 22 knots and a 60-person crew. Use the default flight settings for the arrested pass.

| Film time | Cut | What to watch |
| --- | --- | --- |
| 0–53.5 s | 1–20 | Launch and departure |
| 53.5–60 s | 21–22 | Aerial return and island watch |
| 60–83 s | 23–37 | Parked jets, maintenance, fuel team, tractors, crash crew, lifts, arresting crew and the approach watch |
| 83–107.5 s | 38–55 | Approach, HUD, landing gear, hook, ramp crossing, touchdown, cable, rollout, release |
| 107.5–116.5 s | 56–58 | Rise above the landing area and pull out over the sea |

The edit uses flight time separately from screen time. The ship and team cutaways use the landing setup with a distant inbound jet. It is a separate approach, not a continuous return by the launch aircraft. Touchdown and arrest overlap deliberately across cameras. The reference pass touches at about 13.10 simulation seconds, stops at 16.40 and releases at 18.68. Changing wind, load or the flight seed may miss those cuts. The deck cutaways use the crew rigs and staged tractors, not the scheduler for live tow operations. Shots 24 to 26 and 29 to 33 play the short scenes described under "Crew action through a cut" in README.md. The landing team follows the pass as described under "The landing watch" there.

## Wire close-ups

Choose **Scene → Cinematic → Wire close-ups** for the 108-frame loop. The same three angles appear directly after shot 47 in the full film. All previous shots retain their durations. Each camera is 0.13 m above the flight deck, the nominal resting height of the wire. The aim point follows the posed hook shoe. No camera shake is added.

| Shot | Film start | ID | Flight speed | Framing |
| --- | --- | --- | --- | --- |
| 48 | 96.75 s | wire_line | 1/12 | Look along wire 2 from just beside the cable so it does not block the lens. The reference catch is between frames 16 and 17. |
| 49 | 98.25 s | wire_shoe | 1/8 | Follow the hook from the side as the cable lifts off the deck. |
| 50 | 99.75 s | wire_draw | 1/4 | Follow from aft to keep the two taut legs in frame. |

These views revisit the same physical event. The shot rate scales flight time and shutter duration, with output at 24 fps. Keep the original capture sound on one cut only. Reference framing assumes the default arrested landing. A different approach may catch a different wire.

## Capture

Build the viewer before rendering. Use independent, empty directories for different edits and settings. These commands render pictures only.

```sh
python apps/film/render.py wire-test --recovery --size 960x402 --samples 4 --still wire_line:17 --still wire_shoe:10 --still wire_draw:16
python apps/film/render.py proof --recovery --size 960x402 --samples 4 --still mains:9 --still catch:9 --still wire:12
python apps/film/render.py work --recovery --size 1920x804 --samples 16
python apps/film/render.py movie --full-film --size 1920x804 --samples 16
python apps/film/cut.py movie First-Light.mp4
```

Expect 1,512 frames for the extension or 2,796 for the full edit. Confirm a complete render before cutting. The standalone review uses the I51 sunset viewer with the same camera list. The branch uses the older I52 asset baseline. Check crew placement in that build before committing to a final render.

## Production priorities

1. Animate a complete two-person service action. Match a hand signal to the driver, hitch contact, wheel rotation, a short tow and a stop. Reuse the live tow solver, driver and aircraft rigs. Add a camera-safe deterministic playback segment.
2. Make inspection read from hand distance. Add a tool, gloves with grip poses, a light that tracks the wrist, contact against the aircraft and a check-back gesture. Fix sleeve compression on the shooter and test knees and boots against the moving deck.
3. Stage a hose connection. Add the hose reel, coupling, service hatch and a crew partner. Pose hands on the same coupling and keep the hose on deck.
4. Give the landing team a shared eyeline and a timed reaction. Use an observer with binoculars, headset movements and an acknowledgment after arrest. Animate the landing station and deck clearance signals.
5. Review the hook against the actual cable at high shutter speed. Keep the existing touchdown effects. Tune smoke opacity, cable contrast, tire compression, rebound and release to keep the contact visible.
6. Reuse the simulator's lifts, aircraft and helicopter for later inserts. Animate the lift with chocks, a guide and load, and a passing rotor wash response. Add localized crew clothing, loose straps and a moving wind indicator.
7. Build a separate synchronized mix. Use distant engines, close machinery, deck wind, radio, a brief tire impact and cable payout. Avoid repeating the same impact when the edit revisits the catch.
