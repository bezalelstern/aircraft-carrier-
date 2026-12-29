# Air wing models: E-2D Hawkeye and Seahawk

**Status, 24 December 2026: round W02 is on GitHub `main`, commit 8301119.** Reference: `Aircraft/AirWing/README.md` in the repo. Film rounds: W01 in D21 (ship) and S45 (sea), W02 in S46 (sea). The next ship round picks up W02.

**W05, asked for by Bezalel on 24 December: new tires, and landing smoke for the E-2D.** On branch `feature/tires`, commit 8577abe, viewer round I18, pull request #15. Waits for his approval, after `release/i17-f03`. Preview: https://claude.ai/artifact/EeMnxPGDbgShtMSUdCejKz

- One tire shared with the F/A-18F: `Aircraft/Tires/README.md`. Parked and rolling tires are pressed flat on the deck. How far is chosen by eye
- An E-2D stands 16 mm and an MH-60 20 mm lower than before
- The E-2D landing has the same smoke, rubber marks and wet spray as the F/A-18F

**W04, asked for by Bezalel on 24 December: landings of the E-2D and MH-60.** On branch `feature/air-wing-landing`, commit a1a1aa1, viewer round I16, pull request #9. Waits for his approval, after I14 and I15. Preview: https://claude.ai/artifact/MhWrgRNMGimTmSk921bZt9

- New moving parts: A-frame tail hook (62°, the end of the travel is an estimate), elevators and main struts of the E-2D, tailplane of the MH-60
- E-2D: the landing model of the F/A-18F (`Landing/Web/recovery.js`) with its own numbers in `apps/experience/touchdown.js`. 104 kn at 20 t, stops in 100 m, about 1.1 g. Published for the E-2C: 103 and 115 kn
- MH-60: 80 kn approach along the port side, hover at 4.2 m, touchdown at 0.6 m/s, rotor stop and folding. The path is an estimate
- The dashboard's model library still shows W03 as the latest round

**W03, asked for by Bezalel on 24 December: lights, full rigs, propellers and rotors, take-offs.** On `main` since 24 December, 15:36, viewer round I11.

- E-2D: gear, launch bar, flaps, ailerons, rudders, wing fold, radome, two 8-blade propellers at 1,106 rpm. MH-60R and MH-60S: rotor and tail fold, main rotor 258 rpm, tail rotor 1,190 rpm
- Lights on all three types, parked and running. Places without a visible lens on the model are estimates
- E-2D launch from all four catapults: 135 kn at 23.5 t. MH-60 vertical take-off from the two spots of the overhead photo
- Not moving in W03: elevators, tail hook, struts, stabilator of the MH-60. W04 adds most of these
- The parked models are unchanged, so no new ship film round

**W02, asked for by Bezalel on 24 December:**

- E-2D: the wings looked detached because the folded panels had been placed by eye. They now turn about one skewed hinge, with a working fold (`wing_fold` 0 to 1), root door, cylinder and jury struts. Page to try it: https://claude.ai/artifact/FZBtzqJV13T14oX8i3GavH
- Color and wear on the E-2D and both MH-60, to the standard of the F/A-18F. The scheme is invented, Bezalel does not need squadron accuracy
- Folded panels are 9.20 m apart, published 8.94 m. The root door and the shapes of the fittings are estimates

Bezalel's request: free, detailed models of the other aircraft types on the Ford, **parked only**, no gear or motion work, plus a light version for distant views. For now only the Hawkeye and the Seahawk.

## Result

| Type | Base model | License | Near / light triangles |
| --- | --- | --- | ---: |
| E-2D, VAW-124, wings folded | "Grumman E-2D Advanced Hawkeye" by Muhamad Mirza Arrafi, Sketchfab | CC BY 4.0 | 41,399 / 8,664 |
| MH-60R, HSM-70, blades spread or folded | mgg8, Sketchfab | CC0 | 36,000 / 4,580 |
| MH-60S, HSC-9, blades spread or folded | UH-60A by mgg8, changed to Navy | CC0 | 36,000 / 4,580 |

- Bezalel chose the E-2D over the E-2C. The same mesh appears under other names on Sketchfab, so the aircraft stays in its own files with credit and can be removed.
- Layout A: 3 E-2D, 2 MH-60R and 2 MH-60S, positions solved from the overhead photo of March 2023. Layout B: one of each.
- Clearance test: no contact in both layouts.

## Assumed

- Which of the three spread helicopters are R or S. The folded one is an S, because of its tail wheel.
- Aircraft numbers, except 600.
- The place of the MH-60R in layout B, next to blast deflector 1.

## Open

- C-2A, EA-18G and F/A-18E: not started, waiting for Bezalel.
- A part for the E-2D and MH-60 in the deck story.
- Moving struts of the MH-60 and of the E-2D nose gear.
- No tie-down chains.
