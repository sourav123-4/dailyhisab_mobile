#!/bin/sh
# Downloads the rigged Z-Anatomy body used by render_anatomy.py (CC BY-SA 4.0, see models/ATTRIBUTION.md).
set -e
cd "$(dirname "$0")"
mkdir -p models
curl -fL -o models/full_body.glb \
  https://raw.githubusercontent.com/xbox002000/dynamic-human-anatomy/main/apps/web/public/models/full_body.glb
echo "saved models/full_body.glb"
