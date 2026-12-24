# Lights and afterburner

Round G06 adds working exterior lights, nozzles that open and close, and an afterburner jet. All of it is visible in the [interactive viewer](../F18F-Lights-Afterburner.html): download the file and open it in a browser. It works offline and does not load the ship.

![Day and night: side, nozzles and approach](../Previews/F18F-G06-Day-Night.jpg)

## Lights

The number, place and color of the lights follow the F/A-18E/F flight manual (NATOPS). The base model already had most of the unlit lenses painted in the right places. The build cuts each lens out of the surface, so the lit shape matches the paint.

| Light | Number | Place | When it works |
| --- | ---: | --- | --- |
| Position, red | 3 | Port wing tip, port leading edge extension, front of the port aileron fairing | Master on |
| Position, green | 3 | Same places, starboard | Master on |
| Position, white | 1 | Trailing edge of the starboard fin, below the tip | Master on |
| Formation strips, green | 10 | Nose, aft fuselage, fins, above and below each wing tip rail | Master on |
| Strobe, red | 2 | Outer face of each fin | Master on. Three flashes, then a pause of 2.44 s |
| Approach, green, amber, red | 1 unit | Nose gear strut | In the air with the gear down. Green is slow, amber on speed, red fast |
| Day identification strobe, white | 1 | Below the approach light | In the air with the gear down and the master **off** |
| Landing and taxi | 1 | Nose gear strut | Gear down. Not used for carrier landings |

**Strength since G07.** In G06 all lights were equally strong and stood out too much. Two stay strong, the rest are dimmer. This is an artistic choice, not a measurement. `k` multiplies the brightness in the viewer and at sea:

| Light | `k` |
| --- | ---: |
| Red and green wing tip | 1.00 |
| Approach | 0.45 |
| Strobe, taxi | 0.35 |
| Formation strips, white identification strobe | 0.30 |
| Other position lights | 0.22 |

**Estimates:** brightness, the 0.32 s between strobe flashes, one flash per second for the white strobe, and the exact height of the white tail light.

**Not included:** the refueling probe light, because the model has no probe, and the infrared modes.

## Nozzles

Each nozzle has 12 outer and 24 inner flaps. They are now one object, `F18F_Nozzle`, with two shape keys. The exit radius goes from 0.23 m closed to 0.38 m fully open. The flaps widen as they open, so no gaps appear. The real flaps keep their width and slide over seals.

| Power | Nozzle |
| --- | --- |
| Idle on the ground | Mostly open |
| Military power | Closed |
| Afterburner | Opens with the flame |

Behind the nozzle there is now a liner, a flame holder, the last turbine stage and a tail cone. Their shapes are estimates. The F414 flame holder is described as radial, and this one is too.

## Jet

The jet is a volume that the graphics card steps through, not a stack of transparent cones. It can be viewed from any side, including straight into the nozzle.

| Part | How it is set |
| --- | --- |
| Distance between shock diamonds | Prandtl-Pack formula: 1.306 × √(M² − 1) × D. A pressure ratio of 3.6 (estimate) gives jet Mach 1.51 and 1.05 m with the nozzle open |
| First diamond | About 1 m behind the exit. The rule 0.67 × D × √(pressure ratio) gives 0.9 m |
| Diamonds | A bright lens at each shock, thin oblique shocks between them, fading downstream |
| Length | 3.4 m at minimum and 9.6 m at full afterburner, set by eye from a 2005 Navy night launch photo |
| Color at night | White core, then blue and violet. The blue is light from the CH and C2 radicals in a clean flame |
| Color by day | Pale orange. The blue is still there but too faint against the sky |
| Edge | Smooth at the exit, rougher downstream |
| Air behind the engines | Shimmers at every power setting above idle |
| Light-off | The burner lights after military power is reached. The starboard engine follows 0.16 s later |

![Light-off, 0.13 s to 1.6 s](../Previews/F18F-G06-Light-Off.jpg)

Turbulence, brightness and light-off timing are tuned by eye. This is a visual model, not a flow simulation.

## Sound

The **Sound** button in the viewer starts the engine sound. It is off until tapped. `Viewer/sound.js` does not depend on three.js.

| Layer | Source | Follows |
| --- | --- | --- |
| Turbine whine | Two recordings, cut into random overlapping grains so that no loop is heard | Power. Strongest in front |
| Roar | Computed noise, peak near 330 Hz | Power. Strongest about 45° off the jet |
| Burner | Computed noise, peak near 175 Hz, steepened into crackle | Afterburner of each engine |
| Rumble | Computed, below 60 Hz | Power and afterburner |
| Light-off | Computed thump for each engine | The moment the burner lights |

Sound also gets duller and quieter with distance and arrives late at 343 m/s. Levels are far below reality. Balance and tone are estimates and still need approval by ear. [Plan and status](../../../Simulation/Docs/Sound-Plan.md)

## Controls in Blender

These properties are on `F18F`, next to the older ones in [Rig.md](Rig.md).

| Property | Range | Effect |
| --- | --- | --- |
| `ab` | 0 to 1 | Jet and hot metal |
| `nozzle` | -1 to 1 | Closed, as modeled, open |
| `light_position`, `light_formation`, `light_strobe` | 0 to 1 | Brightness |
| `light_taxi`, `light_id` | 0 to 1 | Nose gear lights |
| `light_slow`, `light_onspeed`, `light_fast` | 0 to 1 | Approach light: green, amber, red |

`F18F_Plume_L` and `F18F_Plume_R` are volumes for Cycles renders and use a simpler version of the same formulas. They are not exported to the web.

## Web files

`F18F-G07-web.glb` has the lenses as separate `F18F_Light_*` nodes. `F18F-rig.json` has two new sections:

- `lamps`: node, group, color, strength `k`, centre, outward direction, half length and area of each of the 38 lens patches
- `nozzle`: exit position, radii and the names of the shape keys

The viewer code is in [Viewer](../Viewer): `plume.js` is the jet, `post.js` the glow and heat shimmer, `main.js` everything else. `plume.js` and `post.js` do not depend on the aircraft. The [integrated viewer](../../../apps/experience/README.md) uses `plume.js` since I08. The separate flight deck simulation still shows G05 with its simple flame.

## Sources

- F/A-18E/F NATOPS flight manual, A1-F18EA-NFM-000, section on exterior lights, read through search excerpts
- [VRS Super Hornet cockpit systems](https://forums.vrsimulations.com/support/index.php/Cockpit_Systems): light positions and strobe patterns
- [Afterburner flame colour](https://migflug.com/afterburner/afterburner-flame-colour-blue-orange-russian-american-myth/), with a U.S. Navy photo of an F/A-18F of VFA-41, 15 July 2005
- [Shock diamonds explained](https://migflug.com/afterburner/shock-diamonds-mach-diamonds-explained-afterburner-rocket-exhaust/): first diamond rule
- [F-16.net on nozzles](https://www.f-16.net/forum/viewtopic.php?p=18552): F414 flame holder
