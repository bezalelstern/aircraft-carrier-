# Aircraft on deck

Two layouts on the current ship, E02, with the F/A-18F and the [E-2D and MH-60](../AirWing/README.md). Film rounds: D19 is layout A and D20 is layout B, both with the F/A-18F only. D21 adds the E-2D and MH-60 to layout B. The [ocean simulation](../../Ocean/README.md), round S46, shows both layouts in full.

![Layout A and layout B at sea](../../Previews/D20/Layouts-A-B-Aerial.jpg)

| Layout | Aircraft | Use |
| --- | --- | --- |
| A, parked | 34 F/A-18F, 3 E-2D, 2 MH-60R and 2 MH-60S | Positions from the March 2023 overhead photograph |
| **B, flight operations (default)** | 24 F/A-18F: 22 parked, one on catapult 2, one waiting behind the deflector. 1 E-2D, 1 MH-60R and 1 MH-60S | Landing area and catapult 2 stay clear. A plausible arrangement, no photograph shows it |

Positions are in [Placement.json](Placement.json). At sea the F/A-18F come from **G07** and the other types from **W02** since round S46. The ship film round D21 still holds G06 and W01. The E-2D and MH-60 are under `air_wing`. In layout A they stand where the overhead photo shows them. In layout B the two behind the island keep their place, and the MH-60R next to blast deflector 1 is an assumption.

## What changed since the plan

- Rebuilt from G06. The plan used G04.
- The aircraft on catapult 2 moved 2.05 m forward, to x 221.05. Its launch bar now rests on the E02 shuttle.
- Every aircraft has its own number, 200 to 241 without the digits 8 and 9. **The numbers are invented.** They show on the web page. In the Blender files every aircraft still reads 202, and the number is stored in the property `modex`.

## Checks

- [clearance.py](clearance.py) tests every aircraft against the ship, the nine tractors and the other aircraft. It found no contact except the launch bar on its shuttle. [Result for G06 and W01](../../Checks/D21/aircraft-clearance.txt), [result for G07 and W02](../../Checks/S46/aircraft-clearance.txt). The second one prints `launch bar on the shuttle: False`: the script looks for the tip of the G06 bar, while the tip itself is in the same place within millimetres.
- The same test reports contact when an aircraft is placed on a tractor, in the island or over the deck edge on purpose.
- The closest aircraft are 0.83 m apart.
- All wheels stand within 6 cm of deck level.

**Not included:** tie-down chains for the aircraft, C-2A, EA-18G and F/A-18E. In the photograph, some of the 34 aircraft may be F/A-18E or EA-18G.

## After a new ship round

The construction film needs the full model, so a ship round after D21 has to carry the aircraft too. Add them in one step before recording:

```sh
python Aircraft/Layout/place.py NEW-SHIP.blend Aircraft/F18F/Models/F18F-G07-Parked.blend Aircraft/F18F/Models/F18F-G07-Catapult.blend Aircraft/AirWing/Models/AirWing-W02.blend B Ford-NEW.blend
```

NEW-SHIP is the tagged ship file. The script replaces aircraft that are already there and keeps their `tl_id`. The files in `Models` stay without aircraft.

`Ford-D19.blend`, `Ford-D20.blend`, `Ford-D21.blend` and every later snapshot with aircraft are for **non-commercial use only**: [license](../F18F/LICENSE.md).

`fit.py`, `plan.py`, `draw.py` and `sheet.py` made the original plan. They contain absolute paths. The pictures `Deck-Layout-Plan.jpg` and `Layout-*.jpg` also belong to that plan and show ship D18.
