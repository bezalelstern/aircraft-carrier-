# Sunset • lighting proposal

**Status:** built in S44. See [the README](README.md#s44--sunset-aircraft-lights-and-clear-canopies). The text below is the original proposal. Its four steps, S43 to S46, became one round.

Keep time of day independent of storm intensity. The ship mesh and the
construction timeline are unchanged. A lighting preset must not reset
the wave phase, camera, hull field or foam history.

## Sky study

Measured from the upper half of Poly Haven 2K Radiance files. Use
[the CC0 assets](https://polyhaven.com/license) from their original download
links. U is the horizontal coordinate of the brightest luminance pixel.
Altitude is its elevation in degrees. An occluded sun may have its peak
on a cloud edge. These are orientation cues, not astronomical data.

| Sky | Peak U | Altitude | Use |
|---|---:|---:|---|
| [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky) | 0.59985 | 6.06° | First choice for a readable, golden path on the water |
| [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky) | 0.61304 | 4.66° | More cloud structure and interrupted sunlight |
| [Belfast Sunset](https://polyhaven.com/a/belfast_sunset_puresky) | 0.60474 | 2.02° | Muted, storm-adjacent alternative |

## Proposed work

* **S43 • Sky.** Add Day and Sunset controls alongside Calm and Storm.
  Pack only the selected upper hemisphere in the offline build. Preserve
  sharp peaks by storing a separate sun direction, source size and energy.
  Mask the baked sun before rendering one analytical disc. Use spherical
  coordinates for alignment, without applying S31 horizon compression to
  the solar position. Fade over four seconds in linear light.
* **S44 • Water.** Derive the key light, sky and reflection vector from one
  world-space solar direction. Start at azimuth -147° for the Waterline view.
  The shader samples the sky at U = azimuth / 360 + offset. Use offset
  0.00819 modulo 1 for Qwantani. Apply a roughness-dependent highlight
  along moving wave facets, with foam attenuation and hull occlusion.
  Protect the dark blue far side of the sea. The light stays fixed on orbit.
* **S45 • Ship and air.** Move the directional light with the sky. Refit
  the orthographic shadow bounds to the transformed ship and refresh the
  cached shadow when the sun changes. Use a cool sky fill, warm highlights
  on spray, and the same near-horizon haze in the dome and water. Cloud
  cover attenuates the disc and glitter together. Keep lightning independent.
* **S46 • Review.** Compare Hero, Waterline, Wake and Impact at identical
  times in Day and Sunset at storm 0, 50 and 100 percent. Orbit past the
  seam and confirm that the disc, highlights and shadows agree. Check
  exposure and deck detail, a paused toggle, both FFT paths and offline
  startup. Target under 1 MB added to the standalone build. Test device
  performance before making any phone frame-rate claims.
