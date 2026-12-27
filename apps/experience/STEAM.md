# Catapult steam

The Ford launches with electric motors and has no steam catapults. Bezalel asked for steam on 27 December 2026, because it looks better. It follows Nimitz-class ships. **Ship > Catapults and blast deflectors > Steam** switches between Off, Light and Full. Full is the default.

## What steams and why

| Where | When | How sure |
| --- | --- | --- |
| The whole track, thin threads | Always | The crew heats the track with steam before flying [1]. That it goes on between launches is an estimate |
| Around the shuttle and the nose wheel, thick | While an aircraft is hooked up | Photo of USS John C. Stennis [2] |
| Behind the shuttle, a lot | During the stroke | Text on the first U.S. steam catapult: steam spurts out behind the aircraft and wisps drift from the track [3] |
| The end of the track, one burst | The pistons reach the water brake | The brake is documented [4], the size of the burst is an estimate |
| The track after the shot | About half a minute, less and less | Estimate |

Most of the used steam of a real launch does not reach the deck. It leaves overboard below the waterline while the pistons come back [4].

## How it works

`steam.js` follows the shuttles and deflectors in `machinery.js`, so single shots, the launch, the deck story and the living deck all make steam without code of their own. It moves up to 2400 puffs, 900 on touch screens, and draws them in one call. The wind is fixed at 25 knots from ahead and is slow close to the deck: there the steam stays and curls. Eddies stir it, and a raised deflector holds it back and lets it roll over the top and round the ends.

## Limits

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
