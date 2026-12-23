# Aircraft on deck

Two layouts of the F/A-18F on the current ship, E02. Both are in the construction film, rounds D19 and D20, and in the [ocean simulation](../../Ocean/README.md), round S42.

![Layout A and layout B at sea](../../Previews/D20/Layouts-A-B-Aerial.jpg)

| Layout | Aircraft | Use |
| --- | --- | --- |
| A, parked | 34 parked | Positions from the March 2023 overhead photograph |
| **B, flight operations (default)** | 22 parked, one on catapult 2, one waiting behind the deflector | Landing area and catapult 2 stay clear. A plausible arrangement, no photograph shows it |

Positions are in [Placement.json](Placement.json). All aircraft come from **G06**, the current F/A-18F.

## What changed since the plan

- Rebuilt from G06. The plan used G04.
- The aircraft on catapult 2 moved 2.05 m forward, to x 221.05. Its launch bar now rests on the E02 shuttle.
- Every aircraft has its own number, 200 to 241 without the digits 8 and 9. **The numbers are invented.** They show on the web page. In the Blender files every aircraft still reads 202, and the number is stored in the property `modex`.

## Checks

- [clearance.py](clearance.py) tests every aircraft against the ship, the nine tractors and the other aircraft. It found no contact except the launch bar on its shuttle. [Result](../../Checks/D20/aircraft-clearance.txt).
- The same test reports contact when an aircraft is placed on a tractor, in the island or over the deck edge on purpose.
- The closest aircraft are 0.83 m apart.
- All wheels stand within 6 cm of deck level.

**Not included:** tie-down chains for the aircraft, E-2D, H-60 and other types. In the photograph, some of the 34 aircraft may be F/A-18E or EA-18G.

## After a new ship round

The construction film needs the full model, so a ship round after D20 has to carry the aircraft too. Add them in one step before recording:

```sh
python Aircraft/Layout/place.py NEW-SHIP.blend Aircraft/F18F/Models/F18F-G06-Parked.blend Aircraft/F18F/Models/F18F-G06-Catapult.blend B Ford-NEW.blend
```

NEW-SHIP is the tagged ship file. The script replaces aircraft that are already there and keeps their `tl_id`. The files in `Models` stay without aircraft.

`Ford-D19.blend`, `Ford-D20.blend` and every later snapshot with aircraft are for **non-commercial use only**: [license](../F18F/LICENSE.md).

`fit.py`, `plan.py`, `draw.py` and `sheet.py` made the original plan. They contain absolute paths. The pictures `Deck-Layout-Plan.jpg` and `Layout-*.jpg` also belong to that plan and show ship D18.
