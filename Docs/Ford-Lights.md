# Ship lights

![The ship at night](../Previews/I07/Ship-Lights.jpg)

Round I07, 24 December 2026. The first night mode had a guessed layout. This version replaces it. Every group of lights now states what it is based on.

- Data: [Lights.json](../Ford/Data/Lights.json), made by [ship_lights.py](../Source/D/ship_lights.py) from ship E04
- [light_places.mjs](../Source/D/light_places.mjs) then puts every lamp on the deck, on a lift or on a bracket. It needs no Blender: `node Source/D/light_places.mjs`
- Code: [shiplights.js](../Ocean/shiplights.js) draws the glow, [fittings.js](../Ocean/fittings.js) the bodies of the lamps, [lamp-pools.js](../Ocean/lamp-pools.js) their light on the deck, [landing-aid.js](../Ocean/landing-aid.js) the landing aid, [floods.js](../Ocean/floods.js) lights the ship
- Checks: `node --test tests/lights.test.mjs` and `python3 tests/lights.py`

## What was wrong before

| Before | Now |
| --- | --- |
| Landing area edge lights 16.67 m from the center line. That is half the length of an arresting wire | 12 m, on the painted edge |
| Landing lights visible from everywhere | They point aft. From ahead they are dark, as in the video |
| Warm light in all windows | Primary flight control glows a faint blue-violet, weaker than in photo [3]. Since round I32 the other island windows are a dim yellow, a choice by Bezalel: on the real ship the bridge is dark |
| One red masthead light | White masthead light, red and green side lights, white stern light |
| No light fell on the deck | Amber and blue floodlights with shadows from the island |

## Bodies and places, round I65

![A deck lamp and an edge lamp, before on the left and after on the right](../Previews/I65/Deck-Lamps.jpg)

Until I65 a lamp was a glow 0.5 to 0.9 m wide with nothing behind it. A check against the ship model showed that some also stood in empty air: blue edge lights up to 14 m outside the deck at the stern corners, the stern light 3.3 m behind the hull, two red foul line lights inside the covers of the arresting gear, and the drop line free in the stern opening.

- Every lamp now has a body: a low steel dish with a slot for the landing area, a dome for the foul line, a guarded lamp for the deck edge, a round housing on a pipe for the hull, mast and island. The drop line hangs on a steel ladder. Shapes and sizes are estimates.
- Close by the glass shines and the wide glow steps back. Far away only a small point is left.
- Lamps light the deck around them, through its relief. Lamps of the landing area throw a tongue of light aft.
- Seven edge lights ride on the lifts and go down with them.

## Landing aid, round I65

![The landing aid before I65, then on the glide path, low, and in a wave-off](../Previews/I65/Landing-Aid.jpg)

| Part | Number | Evidence |
| --- | ---: | --- |
| Cells of the lens | 12, together 1.7° | Navy training manual [9] |
| Datum lamps | 10 on each side | The manual [9] says "increased to 10". The older lens has six on each side [10], so ten are read as ten on each side |
| Wave-off lamps | 9 on each side | In columns beside the lens, with three further out [10]. The number in a column is an estimate |
| Cut lamps | 4 above the lens | From the older lens [10]. They light when the landing officer asks for power, here while the ball is in its red cells |
| Red cells | The lowest 2 | Estimate. The older lens has one of five [10] |
| Beam | 20° to each side of the landing line | From the older lens [10] |

**Each eye sees its own ball.** Which cell is lit depends on the angle from which the camera looks, as in the real lens. Outside the beam the cells only glow faintly, so from the deck there is no ball. The beam holds still against roll, pitch and heave, as the stabilized lens does. Within 120 m the heave of the ship shows more and more, because the light can only come from the lens itself. In a night landing the ball from the cockpit agrees with the flight model to less than one cell of 0.14° (`tests/lights.py`).

## Sources by group

**Rule** is a published regulation for this ship. **Document** is a Navy text, mostly about the Nimitz class. **Photo** and **video** show CVN-78 herself.

| Group | Lights | Color | Evidence | Still an estimate |
| --- | ---: | --- | --- | --- |
| Masthead light | 1 | White | Rule: 31.57 m to starboard of the keel [1]. Photo for height [3] | Position along the ship |
| Side lights | 2 | Red, green | Rule: 0.13 m below the flight deck, arc of 115.6° [1] | Position along the ship |
| Stern light | 1 | White | Navigation rules, arc of 135° | Position |
| Landing area center line | 17 | White | Document: 17 lights about 45 ft apart that flash in sequence toward the bow [2]. Photo for color [4] | Flash speed |
| Landing area edges | 34 | White | Photo [4], paint measured on the model | Spacing |
| Row across the ramp | 6 | White | Document: "athwartship lights" are named [6] | Number |
| Drop line on the stern | 6 | Red | Documents [6] [7] | Number and spacing |
| Foul line | 14 | Red | Video [5]. Spacing of 13.7 m was measured against deflector 2 in one frame | Meaning. They were lit while aircraft landed |
| Deck edge | 66 | Blue | Photo [4], video [5] | Spacing of 12 m |
| Landing aid | 20 + 1 + 18 + 4 | Green, amber, red, green | Documents [9] [10], photo [4] | See above |
| Amber floodlights | 12 | Amber | Video [5], photos [3] [8] | Strength |
| Blue floodlights | 27 | Cyan | Video [5], photo [8] | Strength |
| Lamps under the island overhang | 5 | Amber | Video [5], photo [3] | Position within 1 m |
| Red lights on the island front | 3 | Red | Video [5] | Position within 1 m, and meaning |
| Red light on the mast | 1 | Red | Photo [3] | Position within 1 m |

The lamp heads on the island were already in the model since round D06. Their places match the video: two rows of cyan on the yard, amber at both sides of the crown, cyan on the crown front and above flight control, and amber on the port side.

## Sources

1. [81 FR 36463, 7 June 2016](https://www.federalregister.gov/d/2016-13260): certification of USS Gerald R. Ford under 32 CFR 706.2, Tables Two, Three and Five
2. [Navy Training System Plan, carrier visual landing aids](https://www.globalsecurity.org/military/library/policy/navy/ntsp/cvvla.htm)
3. [DVIDS 9559710](https://www.dvidshub.net/image/9559710), March 2026: island at dusk from the port side
4. [DVIDS 9559695](https://www.dvidshub.net/image/9559695), March 2026: landing area at deck level, seen toward the bow
5. [DVIDS video 557155](https://www.dvidshub.net/video/557155/uss-gerald-r-ford-cvn-78-night-flight-operations), 5 October 2017: first fixed-wing night operations. Seen toward the stern
6. [Excerpt of the CVN Flight/Hangar Deck NATOPS manual](https://doksi.net/en/get.php?lid=34085), section 3.8
7. [Skyhawk Association, carrier landing aids](https://www.skyhawk.org/page/flight-operations)
8. [DVIDS 9461176](https://www.dvidshub.net/image/9461176) and [9461186](https://www.dvidshub.net/image/9461186), December 2025: island from the forward deck
9. [Navy flight training manual P-1211, improved Fresnel lens](https://navyflightmanuals.tpub.com/P-1211/Improved-Fresnel-Lens-Optical-Landing-System-Iflols-P-12110021-21.htm)
10. [The same manual, parts of the older Fresnel lens](https://navyflightmanuals.tpub.com/P-1211/Component-Description-18.htm)

## In the viewer

Lights come on by themselves at sunset, at night and in bad weather. Under **More**:

- **Ship lights:** auto, on, off
- **Floods:** amber and blue, amber, blue, off. The manual describes blue floodlights that suit night vision goggles
- **Landing lights:** since round I32 they are lit only while aircraft land, as on the real ship. **On** lights them at any time. See [LIGHTS.md](../apps/experience/LIGHTS.md)

Floodlights light the ship, parked aircraft, tractors and the aircraft you control. They give shadows and reflect in a wet deck. Lamps show as streaks on the water.

## Known limits

- Lamps are brighter than real ones, so that they can be seen on a phone.
- Shadows are drawn again when the deck changes. A moving aircraft has none from the floodlights.
- Far away the landing aid lamps are drawn larger than the other lamps, so that they can be read from the cockpit. They flash red in a wave-off (I08). During a landing they are lit by day too. The flash rate is an estimate.
- The long-range line-up light, the homing beacon, anchor lights, lift lights and the lens arrays on the aft roof are not lit. No source showed them on CVN-78.
- One photo [3] shows a cyan light set flush in the deck near the landing area. Its purpose is not known, so it is left out.
- The light of a deck lamp falls on the deck only, not on wheels, boots or aircraft beside it.
- I65 was checked on integrated Intel graphics, not on a phone.
