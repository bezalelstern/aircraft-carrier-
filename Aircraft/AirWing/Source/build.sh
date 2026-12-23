#!/bin/sh
# Rebuild all models. usage: build.sh E2D-SOURCE.glb WORK_DIR   (the E-2D source file is not in the repository, see LICENSE.md)
# Needs PYTHON with bpy 4.3, scipy, shapely and Pillow, a C compiler, and Node with @gltf-transform and meshoptimizer.
set -e; H=$(cd "$(dirname "$0")" && pwd); P=${PYTHON:-python3}; E=$(realpath "$1"); mkdir -p "$2"; W=$(realpath "$2")
cc -O3 -march=native -shared -fPIC -o "$H/ras.so" "$H/ras.c" -lm
for k in mh60r uh60; do node "$H/decode.mjs" "$H/$k.glb" "$W/${k}_d.glb" "$W/$k"; done
"$P" "$H/build_e2d.py" "$E" "$W/E2D.blend" "$W/tex_e2d"
for k in R S; do "$P" "$H/build_h60.py" $k "$W/mh60r_d.glb" "$W/uh60_d.glb" "$W/tex_h60" "$W/MH60$k.blend"; done
"$P" "$H/versions.py" "$W" "$W/tex_e2d" "$W/tex_h60" "$W/AirWing-W01.blend" "$W/AirWing.glb"
node "$H/pack.mjs" "$W/AirWing.glb" "$W/AirWing-W01-web.glb"
