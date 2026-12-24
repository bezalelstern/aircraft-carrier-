# Towing and the taxi light

![An F/A-18F on the tow bar at sunset and by day](../../Previews/Towing/Tow-Taxi-Light.jpg)

**Tractors tab → Tow an F/A-18F.** Pick an aircraft and press **Send tractor**. The nearest free tractor drives to it and takes the tow bar. Drive with the arrows, then press **Unhook**. The aircraft stays there until the deck layout changes, a flight starts, or you press **Return aircraft** or **Park all**.

| File | Contents |
| --- | --- |
| `tow.js` | Tow bar model, motion of the towed aircraft, steering help |
| `route.js` | Route search for a tractor, over position and heading with its own turning circle |
| `obstacles.js` | Footprints of aircraft, island, blast deflectors and tractors |
| `tractors.js` | Driving by hand or along a route |
| `jet.js` | Taxi light, and the number of the aircraft that the detailed model stands in for |

## How it moves

- The bar is fixed to the nose axle, so the nose wheels point along it. The main wheels do not slip sideways. The bar keeps its length within 1 mm.
- Forward, an arrow sets the angle between tractor and bar. In reverse it says to which side the tail goes, and the steering keeps the bar from folding.
- Top speed is 2 m/s forward and 1.2 m/s in reverse. This is an estimate, chosen as a brisk walk.
- The tow stops before the aircraft or tractor enters another footprint, and before a wheel leaves the deck. Wings may reach over the edge.
- A lowered blast deflector can be crossed. A raised one is an obstacle.

## Taxi light

The lamp was already in the model: `F18F_Light_Taxi`, on the nose gear strut. Nothing was added to the aircraft. It is on while the wheels roll on deck, in tow and in the launch and landing sequences, and 1.5 s after a tow stops. **Jet → Taxi light** switches it by hand for the aircraft under control.

The beam is a spotlight without shadows. It lights the deck, the tractor and other aircraft. Brightness and beam width are tuned by eye.

## Limits

- Only F/A-18F can be towed. E-2D and MH-60 are parked models.
- 7 of the 58 parked positions in the two layouts cannot be reached at first, because another aircraft stands in front of the nose. The panel names it. Move that one first.
- Footprints are rectangles, measured on the models in slices of one metre.
- The Navy uses an adjustable bar that comes in four lengths. The 6 m here and its shape are estimates.
- There are no people yet: no driver, director or brake rider. Tie-down chains of aircraft are not modeled.
- The tractor has no headlights and no engine sound.
- Aircraft return to the layout when a flight starts.

## Checks

```sh
node --test tests/towing.test.mjs
python3 tests/controls.py
```

The first drives the tow for several minutes of simulated time, forward and in reverse with both tractor types, and checks the bar and the angles. The second sends a tractor, tows, unhooks, fetches the aircraft again and starts a launch, on a desktop and a phone-sized window. Both passed on 24 December 2026 with software WebGL, on `main` at 865a070 and in a trial merge with `integration/flight-deck-i03`, which uses ship E04. **Not tested:** a real phone or graphics card.

No film round is recorded yet. Two open branches both use the ID I03. Towing gets the next free ID when they are on `main`.
