#!/bin/sh
# Rebuild all W02 and W04 models. usage: build.sh WORK_DIR
# The unchanged E-2D download is not in the repository, so the E-2D starts from Models/E2D.blend of round W01 (made by build_e2d.py).
# Needs PYTHON with bpy 4.3, numpy<2, scipy, opencv, shapely and Pillow, a C compiler, and Node with @gltf-transform and meshoptimizer.
set -e; H=$(cd "$(dirname "$0")" && pwd); P=${PYTHON:-python3}; mkdir -p "$1"; W=$(realpath "$1")
cc -O3 -march=native -shared -fPIC -o "$H/ras.so" "$H/ras.c" -lm
"$P" "$H/spread_e2d.py" "$H/../Models/E2D.blend" "$W"
"$P" "$H/paint_e2d.py" "$W/e2spread.npz" "$W/e2tex" "$W/e2paint"
"$P" "$H/fold_e2d.py" "$W" "$W/e2paint" "$W/E2D-W02.blend"
for k in mh60r uh60; do node "$H/decode.mjs" "$H/$k.glb" "$W/${k}_d.glb" "$W/$k"; done
for k in R S; do "$P" "$H/build_h60.py" $k "$W/mh60r_d.glb" "$W/uh60_d.glb" "$W/tex_h60" "$W/MH60$k-W02.blend"; done
"$P" "$H/versions.py" "$W" "$W/e2paint" "$W/tex_h60" "$W/AirWing-W02.blend" "$W/AirWing.glb"
node "$H/pack.mjs" "$W/AirWing.glb" "$W/AirWing-W02-web.glb"
"$P" "$H/export_e2d.py" "$W/E2D-W02.blend" "$W/E2D.glb" "$W/E2D-rig.json"
node "$H/pack.mjs" "$W/E2D.glb" "$W/E2D-W02-web.glb" rig
"$P" "$H/export_e2d.py" "$W/E2D-W02.blend" "$W/E2D-geometry.glb" "$W/E2D-geometry.json" geometry
node "$H/pack.mjs" "$W/E2D-geometry.glb" "$W/E2D-W02-Geometry-web.glb" rig
# Round W04: everything that moves, and the lights.
"$P" "$H/rig_e2d.py" "$W/E2D-W02.blend" "$W/E2D-W04.blend"
for k in R S; do "$P" "$H/rig_h60.py" $k "$W" "$W/MH60$k-W04.blend"; done
for t in E2D MH60R MH60S; do
 "$P" "$H/export_rig.py" "$W/$t-W04.blend" $t "$W/$t-W04.glb" "$W/$t-W04-rig.json"
 node "$H/pack.mjs" "$W/$t-W04.glb" "$W/$t-W04-Geometry-web.glb" rig
done
# The parked models did not change.
cp "$W/AirWing-W02-web.glb" "$W/AirWing-W04-web.glb"
"$P" "$H/lamps_air.py" "$H/../Web" W04
# Round W05: the shared tires. It reads the W04 and W02 files in Models.
"$P" "$H/../../Tires/Source/fit_wing.py" "$H/../Models" "$W"
node "$H/pack.mjs" "$W/AirWing-W05.glb" "$W/AirWing-W05-web.glb"
for t in E2D MH60R MH60S; do
 "$P" "$H/export_rig.py" "$H/../Models/$t-W05.blend" $t "$W/$t-W05.glb" "$W/$t-W05-rig.json"
 node "$H/pack.mjs" "$W/$t-W05.glb" "$W/$t-W05-Geometry-web.glb" rig
done
