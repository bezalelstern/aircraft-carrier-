# Front seat review

Base: I36, G08 airframe and existing pilot. Only the integrated front seat changes.
The original C01 crew, animation, aircraft rig, flight solver and audio stay in place.
No new model or image files are loaded.

The forward eye moves 110 mm ahead to clear the vest while looking down.
Its height stays at HUD zero. The HUD reads the same eye X as the camera.
The normal sightline rises by about 3.6 degrees. The pre-launch glance turns
towards the raised glove. Mobile and reduced motion still skip the glance.

The throttle follows the existing left palm rest point. It is fixed.
The side panels, switch names and positions are illustrative. The three mirror
images are painted in one canvas. They cannot show traffic or deck activity.
The hood, switches, rails and looms use the existing fascia mesh. The upper
faces share the stencil sheet. The fascia has 57,472 triangles, up from 46,348.
There is no extra draw for the third mirror or the new switch panels.

Check Launch in Cockpit at 5 and 8 seconds. Drag down, then look to both sides.
Check Land at 8 seconds by day and 11.5 seconds at night. Double-click to centre.
Check the HUD, indexer and return to exterior view. Check the harness at extreme
angles and the glove at narrow aspect ratios. A later round can add moving controls and live reflections.

Shape references only, no copied assets:
- [General Dynamics, Super Hornet cockpit](https://gdmissionsystems.com/articles/2022/05/26/featured-story-inside-the-nerve-center-of-the-fa-18-super-hornet)
- [Aviation Oil Outlet, fighter fleet upgrades](https://aviationoiloutlet.com/blog/u-s-navy-fighter-fleet-upgrades/)

## Suit and glass

The pilot view reuses the C01 flight material maps. The knee seams, sleeve
folds, glove panels and creases follow the unposed mesh coordinates.
These are shading details. The fingers still use the original mesh and pose.
Look for angular tips on the raised hand and contact with the throttle.

The bow uses continuous seals and ribbed grips. The windshield and canopy
share one transparent material. It uses the view angle, sky light and a
small sample of the live panel texture. This estimates the reflection.
It cannot show nearby aircraft. Check the horizon and HUD by day and night.
Both changes reuse their materials on a second visit and restore the
original materials on exit.

Local review used Chromium with SwiftShader and a saved viewer with the
updated station bundled in. The full seated test stops at the aircraft
count check in that viewer. Run tests/seated.py on the fresh integrated
build before approval. Check on a real GPU and on a phone.

## Pilot close-up

The front view hides the stock harness and shows curved webbing, two
adjusters, a zipper pull and a left kneeboard. They share one mesh
(9,434 triangles) and one 512 px canvas. The old harness returns on exit.
The kneeboard fits the G08 front seat and C01 lap. The log entries are
fictional and fixed. The equipment is visual only.

The vest, sleeves, knees and glove seams use the original bind coordinates.
The shader adds fold shading and surface relief. It does not move vertices.
The straps and board stay still during the hand signal. Check the fit again
if the pilot pose or camera changes.

Local checks used the standalone Free Flight II scene in Chromium with
SwiftShader. Compared five views and tested touch controls at 852 by 393.
A local Three.js check covered view changes and harness restoration.
The integrated seated test, phone and hardware GPU checks remain open.
