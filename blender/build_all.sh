#!/usr/bin/env bash
# Rebuilds every 3D asset. Needs: pip install bpy numpy pillow
set -euo pipefail
cd "$(dirname "$0")/.."
PY=${PYTHON:-python3}; T="npx --yes @gltf-transform/cli@4"
mkdir -p blender/out
$PY blender/build_figures.py public
$PY blender/build_stepwell.py public "${1:-2048}" "${2:-64}"
for n in stepwell figures; do
  mv public/models/$n-raw.glb blender/out/$n-raw.glb
  $T weld blender/out/$n-raw.glb blender/out/$n.glb
  $T meshopt blender/out/$n.glb public/models/$n.glb --level medium
done
