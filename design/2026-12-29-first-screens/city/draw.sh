#!/usr/bin/env bash
# Draws the city's pictures again, one scene after the other, and leaves them in pictures/. Takes about an hour on four cores.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p shots
node art.mjs
for thing in cup coin quarter triangle card boat tower compass; do python3 go.py "t_$thing" 1 40; done
for scene in world login map door fractions table division geometry mine; do python3 go.py "$scene" .75 24; done
python3 develop.py pictures
