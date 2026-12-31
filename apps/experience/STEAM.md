# Catapult steam

The Ford launches with electric motors and has no steam catapults. Bezalel asked for steam on 27 December 2026, because it looks better. It follows Nimitz-class ships. **Ship > Catapults and blast deflectors > Steam** switches between Off, Light and Full. Off is the default.

## Light

Light recreates one visual reading of three U.S. Navy photographs of USS Nimitz (CVN 68). The density, timing and wind response are artistic estimates. The photos document different launches.

| Stage | What to look for | Photo |
| --- | --- | --- |
| Taxi and hookup | A few low wisps, then a thicker patch at the nose gear and just ahead of it as power builds. | [F/A-18F on the catapult](https://www.dvidshub.net/image/147812/uss-nimitz-flight-deck-operations) |
| Stroke | The line opens progressively behind the shuttle. Thin gaps break up the white column. | [Launch along the deck](https://www.dvidshub.net/image/7075431/f-18f-launches-flight-deck) |
| Release and climb | A short swell near release, a low ribbon over the slot and separated curls drifting aft. The trail stays on the ship. | [CVW-17 fly-off](https://www.dvidshub.net/image/9426379/cvw-17-fly-off) |

`lightsteam.js` samples the existing 60 Hz shuttle table for both the F/A-18F and E-2D. Each patch has its own crossing time, so a paused seek and a replay show the same launch. The E-2D does not need a raised deflector. The first sheet fades over 3.8 seconds. Smaller leaks taper for up to nine seconds after each crossing. The solved wind sets the aft drift. A manual shot uses the moving shuttle and default wind instead. Returning the shuttle does not fire it again.

To review, select Light and start either fixed-wing launch. Check the nose from the side before release, then look forward from behind the jet as it clears the bow. Rewind the same shot. Switching to Full clears the Light buffers. No ship model, track, aircraft motion, sound or camera changes are required.

Run `node --test tests/lightsteam.test.mjs` for the two aircraft, manual shots, replay and desktop and touch buffer limits.

## Full

| Where | When | How sure |
| --- | --- | --- |
| The whole track, thin threads | Always | The crew heats the track with steam before flying [1]. That it goes on between launches is an estimate |
| Around the shuttle and the nose wheel, thick | While an aircraft is hooked up | Photo of USS John C. Stennis [2] |
| Behind the shuttle, a lot | During the stroke | Text on the first U.S. steam catapult: steam spurts out behind the aircraft and wisps drift from the track [3] |
| The end of the track, one burst | The pistons reach the water brake | The brake is documented [4], the size of the burst is an estimate |
| The track after the shot | About half a minute, less and less | Estimate |

Most of the used steam of a real launch does not reach the deck. It leaves overboard below the waterline while the pistons come back [4].

### How Full works

`steam.js` follows the shuttles and deflectors in `machinery.js`, so single shots, the launch, the deck story and the living deck all make steam without code of their own. It moves up to 2400 puffs, 900 on touch screens, and draws them in one call. The wind is fixed at 25 knots from ahead and is slow close to the deck: there the steam stays and curls. Eddies stir it, and a raised deflector holds it back and lets it roll over the top and round the ends.

### Limits of Full

- More steam that stays longer than on most real launches, on purpose.
- Puffs pass through aircraft and people. Exhaust of a running engine does not blow them away.
- The ship's speed and course do not change the wind.
- No sound of its own. The steam does not dim the lights or cast a shadow.
- After a jump to another moment of a flight, steam starts anew from the tracks.
- Frame rate not measured on a phone or a real graphics card.

## Sources

1. "Steam smothering to heat up catapult track four", USS George H.W. Bush, 7 May 2025: https://www.dvidshub.net/image/9028258/daily-operations-aboard-uss-george-hw-bush-cvn-77
2. USS John C. Stennis, March 2007: https://www.dvidshub.net/image/9216279/steam-steam-powered-catapult-surrounds-flight-deck-crewman
3. Proceedings, October 1954: https://www.usni.org/magazines/proceedings/1954/october/catapults-come-age
4. EPA, water brake tank and retraction exhaust, 1999: https://19january2021snapshot.epa.gov/sites/static/files/2015-08/documents/2007_07_10_oceans_regulatory_unds_tdddocuments_appacatapultbrake.pdf
