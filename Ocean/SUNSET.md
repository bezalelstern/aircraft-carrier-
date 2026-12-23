# Sunset • S36–S39

Time of day is independent of storm intensity. The D08 mesh and the
construction timeline are unchanged. Changing the light preserves
the wave phase, camera, hull field or foam history.

## Sky study

Measured from the upper half of Poly Haven 2K Radiance files. Use
[the CC0 assets](https://polyhaven.com/license) from their original download
links. U is the horizontal coordinate of the brightest luminance pixel.
Altitude is its elevation in degrees. An occluded sun may have its peak
on a cloud edge. These are orientation cues, not astronomical data.

| Sky | Peak U | Altitude | Use |
|---|---:|---:|---|
| [Qwantani Sunset](https://polyhaven.com/a/qwantani_sunset_puresky) | 0.59985 | 6.06° | Embedded in the viewer |
| [Kloppenheim 06](https://polyhaven.com/a/kloppenheim_06_puresky) | 0.61304 | 4.66° | More cloud structure and interrupted sunlight |
| [Belfast Sunset](https://polyhaven.com/a/belfast_sunset_puresky) | 0.60474 | 2.02° | Muted, storm-adjacent alternative |

## Implementation and review

* **S36 • Sky.** Add Day and Sunset controls alongside Calm and Storm.
  Pack only the selected upper hemisphere in the offline build. Use a separate
  solar direction and art-directed apparent size and brightness.
  Mask the baked sun before rendering one analytical disc. Use spherical
  coordinates for alignment, without applying S31 horizon compression to
  the solar position. Fade over four seconds in linear light.
* **S37 • Water.** Derive the key light, sky and reflection vector from one
  world-space solar direction. Start at azimuth -147° for the Waterline view.
  The shader samples the sky at U = azimuth / 360 + offset. Use offset
  0.00819 modulo 1 for Qwantani. Apply a roughness-dependent highlight
  along moving wave facets, with foam attenuation and hull occlusion.
  Protect the dark blue far side of the sea. The light stays fixed on orbit.
* **S38 • Ship and air.** Move the directional light with the sky. Refit
  the orthographic shadow bounds to the transformed ship and refresh the
  cached shadow when the sun changes. Use a cool sky fill, warm highlights
  on spray, and the same near-horizon haze in the dome and water. Cloud
  cover attenuates the disc and glitter together. Keep lightning independent.
* **S39 • Review.** Compare Hero, Waterline, Wake and Impact at identical
  times in Day and Sunset at storm 0, 50 and 100 percent. Orbit past the
  seam and confirm that the disc, highlights and shadows agree. Check
  exposure and deck detail, a paused toggle, both FFT paths and offline
  startup. Target under 1 MB added to the standalone build. Test device
  performance before making any phone frame-rate claims.

## Reproduction

The selected panorama is already bundled in assets/sunset.jpg. To
regenerate it use Node with ImageMagick 6 from the Ocean directory.

```sh
node pack-sunset.mjs /path/to/qwantani_sunset_puresky_2k.hdr
node build.mjs
```

The upper 2048 × 512 pixels are stored with logarithmic compression.
The solar disc is replaced by an annular average before compression.
The sky, water, hull lighting and shadows share a unit direction.
The water shader approximates ship occlusion with two envelopes.
Spray and the shadowed side of the hull retain a cool fill. This is a
visual approximation, with no geographic time or solar ephemeris.

For comparison, use an 864 × 486 viewport, 22 knots and `?qa`.
Set #mix to 0, 50 or 100 and dispatch an input event. Warm up with
`shot("Hero",3.36)` then `shot("Hero",3.48)`. For each view call
`lightQA(0)`, `shot(view,3.6)`, save the canvas and repeat with `lightQA(1)`.
Compare the pose arrays. The six values in fit are the extrema of the
ship box in shadow clip space. Their absolute values should stay below 1.
Use `orbitQA(azimuthRadians)` followed by `shot(null,4.24)` near zero
to check the longitude seam. For CPU FFT use `?qa&quality=lite`.

The S36–S39 captures belong to the sea track. The model and construction
history remain independent. All browser performance measurements here
are for software WebGL.
