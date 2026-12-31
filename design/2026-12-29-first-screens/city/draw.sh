#!/usr/bin/env bash
# Draws the world's pictures again, in color and in lines, and leaves them in pictures/. Takes about an hour on four cores.
set -euo pipefail
cd "$(dirname "$0")"
mkdir -p shots fonts
python3 - <<'PY'
from fontTools.ttLib import TTFont
for short, name in (("heb", "hebrew"), ("lat", "latin")):
    font = TTFont(f"../node_modules/@fontsource/rubik/files/rubik-{name}-700-normal.woff2")
    font.flavor = None
    font.save(f"fonts/{short}.ttf")
PY
node art.mjs
python3 ../../2026-12-30-city/map.py .75 20 n_times,n_division,n_fractions,n_geometry,n_dna,n_words,n_earth,page,pagephone,wide,login_wide,login_tall,door_wide,door_phone ink
python3 ../../2026-12-30-city/map.py .6 14 c1,c2,c3,c4,c5,c6,c7,c8,c9,d_stand,d_number,d_floor,d_boats
python3 ../../2026-12-30-city/square.py .75 24 wide,phone,tall ink
python3 ../../2026-12-30-city/square.py .6 18 d_signs,d_puzzle,d_next,d_gauge
python3 ../../../packages/world/model/parts.py sheet 1 20
for scene in fractions table division geometry mine; do python3 go.py "$scene" .75 14 ink; done
for thing in cup coin quarter triangle card boat tower compass; do python3 go.py "t_$thing" 1 30 ink; done
python3 ink.py
python3 develop.py pictures
