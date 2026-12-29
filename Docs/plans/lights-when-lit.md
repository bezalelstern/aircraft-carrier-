# Lights of the ship and the aircraft: when each one burns

Research of 27 December 2026, asked for by Bezalel. Compared with the viewer on `main` at 1834f36 (code read, viewer not run). **L1, L2, L4 and L7 are built in round I32** (27 December, branch `feature/lights-in-use`, commit 5f768ca, pull request 36, waits for Bezalel's approval), in the free flight, the deck story and on the living deck, together with the white strobe by day. Rules in the repo: `apps/experience/lightrules.js` and `LIGHTS.md`. Island windows, by his wish of 27 December, 19:29: primary flight control keeps a faint violet glow, much weaker than in the photo of Ford, and all other windows are a dim yellow. On the real ship the bridge is dark at night. Where each light sits and its color: `Docs/Ford-Lights.md`, `Aircraft/F18F/Docs/Lights-and-Afterburner.md` in the repo.

**How sure:** M = manual, read in extracts. S = manual, seen only in search results. F = study cards or a forum. D = deduced by us. Most manuals describe Nimitz-class ships and are 15 to 25 years old.

## F/A-18F

| Light | By day | Night, on deck | Night, launch | Night, landing |
| --- | --- | --- | --- | --- |
| Position (red, green, white) | Off or no matter | Off [1] M | On, steady, at full power: this is the salute [1] M [3] S | On until the trap, then off at once [4] S |
| Formation strips | Off D | Off, same master switch [3] S | On with the master switch | On D |
| Red strobes | General rule: on while engines run, except where they disturb work on deck [2] S | Off, same master switch | On with the master switch D | On D, off with the master after the trap |
| Approach light | In the air with the gear down | Off | Off | On. **Flashes when the hook is not down** [3] S. An aircraft without it is waved off [5] M |
| White identification strobe | In the air, gear down, master switch **off** [3] S | Off | Off | Off, because the master is on |
| Taxi light | Ashore | Not used on the ship D | Off | Off D |

The master switch on the left throttle controls everything except approach and taxi light [3] S. After tensioning, no lights means: I do not want to go [1] M (4.111).

## E-2D

- Same rule for deck, salute and landing. Position lights are the salute.
- **It has an approach light too:** three small lamps under the nose, green slow, amber right, red fast [6] F. It flashes with the hook up [7] S (C-2/E-2 manual). In the viewer since I32, place of the lamps estimated.
- Beacons: only red ones exist, upper and lower [7] S.

## MH-60R and MH-60S

| Phase at night | Position lights | Red beacons | Source |
| --- | --- | --- | --- |
| Engine start | Steady, dim | Upper on | [8] F |
| Rotor turns, not ready | Flashing, dim | Not settled | [9] M [8] F |
| Ready for take-off | Steady. Dim in one extract, bright in the cards | On | [10] S [8] F |
| Breakdown and launch on a carrier | As above, and formation strips at full | On | [11] F |
| After take-off | | On | [10] S |
| Calls the ball | | Lower one off | [11] F |
| On deck after landing | Flashing | Upper one off too | [11] F |

[10] is for smaller ships, [11] for carriers.

## Ship

| Light | When | Source |
| --- | --- | --- |
| Floodlights (sodium) | Sunset to sunrise at flight quarters, as weak as is safe. On for launches, landings and moves when the situation allows | [1] M 3.8 |
| Blue deck lights, sodium lights, beacon | On for helicopters with night vision goggles | [11] F |
| Landing area: center, edge, ramp, drop line, running flash | Every night or bad-weather **recovery**. Only with leave of the air officer and with the landing officer on the platform. **Off = deck closed** | [1] M 3.8, 5.12. [9] M |
| Landing aid | Only for a recovery, day and night, when the air officer says so | [1] M 5.21 |
| Red wave-off lamps | Flash for a wave-off. Burn all the time while the landing lights are on and no landing officer is ready. MOVLAS: 90 flashes a minute | [1] M 5.12, [5] M |
| Green cut lamps | Only while the landing officer holds the button | [5] M |
| **Deck status light, red or green** | Red = foul, green = clear. Turns red as the wheels touch, green only when the area is clear and the gear is set. Day and night. At the landing officer's platform and near the port midships catwalk | [1] M 5.22, 5.23. [9] M |
| **Beacon for launches** | Red or amber, then green when the wind is in limits. Green is needed before hook-up and before firing | [1] M 4.51 to 4.63 |
| **Beacon for landings, aft** | Red before the recovery, green just before the first landing | [1] M 5.21 |
| **Beacon for helicopters** | Red: start or stop engines. Amber: start or stop rotors. Green: launch or land | [9] M |
| Catapult lamps | Bow and angle safety lights green before tension. Military power green, combat power amber, both flash at final ready. Red suspend lamp flashes for a stop | [1] M 4.52 to 4.63, 4.113 |
| Long-range line-up light | Night recoveries. Yellow on line, green right, red left, faster flashing further out | [12] M |
| Masthead, side, stern lights | Night and poor visibility under way | Navigation rules |
| Red, white, red in a column | Restricted in ability to manoeuvre, which covers flight operations. Carriers may leave out one of the two sets where both together are a hazard | [13] rule. Whether Ford shows it: not known |
| Hangar | White for work. Masked when the deck is under restrictive lighting | [1] M 3.8 |

**Wands at night** [1] M 4.7: catapult officer and safety observers red and green, directors amber, topside petty officer, deflector and weight board white, plane checker blue, deck edge operator red, ordnance red with bands.

## What the viewer does otherwise

Order proposed by Claude, not approved. What is not built is a task in the [dashboard](https://claude.ai/artifact/BwHwA2q5vrgzXKFhLuyFG2) since 27 December, where the status is kept: L3 `lt-status`, L5 `lt-beacons`, L6 `lt-helo`, L8 `lt-wands`, L9 `lt-catapult`, long-range line-up light and red, white, red `lt-nav`, all open questions below `lt-sources`.

| No. | Fix | Now |
| --- | --- | --- |
| L1 | Landing area lights, drop line and landing aid only during a recovery | **Built, I32** |
| L2 | Approach light flashes with the hook up, and an approach light for the E-2D | **Built, I32** |
| L3 | Deck status light: red at touchdown, green when clear. New lamps | Missing. The group `deck_status` is a row of red lamps on the foul line, which is something else |
| L4 | Aircraft lights off right after the trap | **Built, I32**, for the F/A-18F and E-2D |
| L5 | Beacons for launch, landing and helicopters. New lamps | Missing. Place on Ford's island not known |
| L6 | MH-60: flashing position lights, lower beacon off on final | Steady, both beacons |
| L7 | No taxi light on deck outside the living deck either | **Built, I32** |
| L8 | Wands in the colors of each job | Checked in the code: only yellow shirts carry wands, all in one color |
| L9 | Catapult lamps | Missing |

## Still open

- Blue deck edge lights: lit all night in the viewer. Night photos of Ford show them on during flight operations, no source says whether they go off in between.
- F/A-18F strobes during a night landing on the carrier. Only deduced from the master switch.
- What the red lamps along Ford's foul line and the three on the island front are. No source names them.
- Where the beacons stand on Ford, and whether she shows red, white, red.
- E-2D: only C-2/E-2 material found, nothing on the D model.

## Sources

1. Flight and hangar deck manual NAVAIR 00-80T-120, characters 0 to 300,000 of 680,000 read: https://doksi.net/en/get.php?lid=34085
2. OPNAVINST 3710.7U, 5.1.1: https://www.aviation.marines.mil/Portals/11/Documents/3710.7U.pdf
3. F/A-18E/F flight manual, extracts: https://www.scribd.com/document/487987436/
4. F/A-18C checklist made for a flight simulator: https://www.scribd.com/document/617571105/
5. Landing signal officer manual NAVAIR 00-80T-104: https://doksi.net/en/get.php?lid=39043
6. https://forum.finescale.com/t/e-2c-hawkeye-detail-questions/139916
7. C-2/E-2 manual, extracts: https://www.scribd.com/document/777470587/C2E2FlightManual
8. https://www.brainscape.com/flashcards/air-capable-ship-natops-6169025/packs/9272044
9. Signals manual NAVAIR 00-80T-113: https://studylib.net/doc/8722364/navair-00-80t-113
10. Air-capable ships manual NAVAIR 00-80T-122, extracts: https://www.scribd.com/document/644649842/
11. https://www.brainscape.com/flashcards/cv-natops-7769557/packs/12838852
12. https://www.globalsecurity.org/military/library/policy/navy/ntsp/cvvla.htm
13. 32 CFR 706.2, Table Four: https://www.govinfo.gov/content/pkg/CFR-2007-title32-vol5/pdf/CFR-2007-title32-vol5-sec706-2.pdf
