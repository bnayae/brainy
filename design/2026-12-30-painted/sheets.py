"""python sheets.py QUALITY SPP SHEET,...   Straight-on pictures of the parts, with no perspective, for painting. What is painted on them goes back onto the parts along the same straight lines (paint.py)."""
import sys, os, json, math, random
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import bpy, kit as K, world as W, parts as P
from mathutils import Vector
from kit import *
from areas import SIGN
Q, PI = math.pi / 2, math.pi
# sheet: (width in metres, picture size, tilt from straight ahead in degrees, middle height, [part, x, y, z, turn, scale])
SHEETS = {
    "table": (33.5, (1530, 2040), 0, 19.6, [("table-house", 0, 0, 0, 0, 1)]),
    "arcade": (31.6, (1920, 1080), 0, 8.4, [("table-house", 0, 0, 0, 0, 1)]),
    "left": (35.0, (1920, 1080), 0, 9.2, [("count-house-24", -5.9, 0, 0, 0, 1), ("count-house-12", 9.0, 0, 0, 0, 1)]),
    "right": (39.5, (1920, 1080), 0, 10.6, [("count-house-28", -6.6, 0, 0, 0, 1), ("count-house-20", 10.4, 0, 0, 0, 1)]),
    "far": (35.0, (1920, 1080), 0, 9.3, [("count-house-16", -8.8, 0, 0, 0, 1), ("count-house-18", 6.2, 0, 0, 0, 1)]),
    "south": (31.5, (1920, 1080), 0, 8.6, [("city-cream", -8.2, 0, 0, 0, 1), ("city-teal", 6.6, 0, 0, 0, 1)]),
    "things": (17.6, (1920, 1080), 28, 2.7, [("sign-times", -3.4, 5, 0, 0, .72), ("fruit-stand-1", 5.6, 5, 0, 0, 1), ("fruit-stand-2", -6.0, -1.6, 0, 0, 1), ("bench", -1.6, -1.6, 0, 0, 1), ("planter", 1.4, -1.6, 0, 0, 1), ("scooter", 3.6, -1.6, 0, 0, 1), ("bin", 5.2, -1.6, 0, 0, 1), ("bollard", 6.0, -1.6, 0, 0, 1), ("lamp", 8.0, -4.6, 0, 0, 1)]),
    "floor": (15.8, (1500, 1500), 90, 0, [("floor-table", 0, 0, 0, 0, 1)]),
    # the fountain square. A part that is met from two sides is pictured twice; a seventh number is its true size where the picture enlarges it
    "corner": (40.6, (1920, 1440), 0, 14.7, [("city-white", -9.4, 0, 0, 0, 1), ("city-corner", 8.6, 8, 0, 0, 1)]),
    "fountain": (19.6, (1920, 1440), 26, 3.6, [("fountain-ring", 0, 0, 0, 0, 1)]),
    "signs": (17.4, (1920, 1080), 0, 4.75, [("board-geometry", -.5, 0, 8.4, 0, 2, 1), ("board-fractions", .8, 0, 8.4, 0, 2, 1), ("board-division", -.5, 0, 6.1, 0, 2, 1), ("board-times", .8, 0, 6.0, 0, 2, 1), ("puzzle-board", 2.0, 0, .2, 0, 2.4, 1), ("depth-gauge", -3.2, 0, 2.9, 0, 1.2, 1), ("signpost", -6.4, 0, .1, 0, .9, 1)]),
    "ride": (28.0, (1920, 1080), 22, 3.0, [("tram", 2.6, 6, 0, Q, 1), ("tram", 10.6, 6, 0, 0, 1), ("bridge-stone", -8.6, -6.4, 1.75, 0, 1), ("boat", 1.6, -3.4, .2, 0, 1), ("boat-blue", 1.6, -7.6, .2, 0, 1), ("quay", 9.4, -6.6, 2, 0, 1)]),
    "round": (22.4, (1500, 1500), 90, 0, [("floor-round", 0, 0, 0, 0, 1)]),
    # the place of shapes. A house, its roof and a tent are pictured from the front and again from the side
    "roofs": (17.6, (1920, 1440), 0, 6.35, [("statue-1", -5.6, 0, .1, 0, 1), ("statue-stand-1", -5.6, 0, .1, 0, 1), ("statue-2", -.6, 0, .1, 0, 1), ("statue-stand-2", -.6, 0, .1, 0, 1), ("statue-3", 4.2, 0, .1, 0, 1), ("statue-stand-3", 4.2, 0, .1, 0, 1), ("roof-house-1", -6.2, 0, 4.5, 0, 1), ("roof-house-2", -1.4, 0, 4.5, 0, 1), ("roof-house-3", 4.6, 0, 4.5, 0, 1), ("roof-1", -6.2, 0, 8.7, 0, 1), ("roof-2", -1.4, 0, 8.7, 0, 1), ("roof-3", 4.6, 0, 8.7, 0, 1)]),
    "sides": (17.6, (1920, 1080), 0, 3.9, [("roof-house-1", -4.0, 0, 0, Q, 1), ("roof-house-2", 1.5, 0, 0, Q, 1), ("roof-house-3", 7.0, 0, 0, Q, 1), ("roof-1", -4.0, 0, 4.3, Q, 1), ("roof-2", 1.5, 0, 4.3, Q, 1), ("roof-3", 7.0, 0, 4.3, Q, 1)]),
    "tall": (45.6, (1920, 1440), 0, 16.7, [("hive", -12.6, 0, 0, 0, 1), ("pyramid", 11.4, 0, 0, 0, 1), ("loop", 6.4, 0, 18.3, 0, .74, 1), ("cube", 18.6, 0, 18.3, 0, .62, 1)]),
    "tents": (29.0, (1920, 1440), 0, 10.2, [("tent-1", -9.6, 0, 10.6, 0, 1), ("tent-1", 0, 0, 10.6, -math.pi / 3, 1), ("tent-1", 9.6, 0, 10.6, -2 * math.pi / 3, 1), ("tent-2", -9.6, 0, 0, 0, 1), ("tent-2", 0, 0, 0, -math.pi / 3, 1), ("tent-2", 9.6, 0, 0, -2 * math.pi / 3, 1)]),
    "marks": (26.4, (1920, 1080), 0, 7.2, [("shape-wall", -6.1, 0, 0, 0, 1), ("art-wall", -6.1, 0, 3.3, 0, 1), ("sign-shapes", -5.6, 0, 6.5, 0, .84, .74), ("protractor", 5.9, 0, 9.9, 0, .9, 1), ("kite-1", -10.8, 0, 12.8, 0, 1.4, 1), ("kite-2", -7.8, 0, 12.7, 0, 1.4, 1), ("compass", 7.6, 0, 1.0, 0, 1.3, 1)]),
    "play": (12.4, (1920, 1080), 26, 1.9, [("kite-stall", -2.9, 0, 0, 0, 1.3, 1), ("ruler-bench", 3.3, 0, .9, 0, 1.3, 1), ("ruler-bench", 3.3, -2.4, 0, math.pi, 1.3, 1)]),
    "ground": (10.4, (1920, 1440), 90, 0, [("floor-shapes", 0, 0, 0, 0, 1)]),
    # the place of fractions. A house is pictured from the front and from the side, half a house from all its four sides
    "shore": (36.6, (1920, 1080), 0, 9.9, [("canal-house-1", -14.0, 0, 0, 0, 1), ("canal-house-1", -9.4, 0, 0, -Q, 1), ("canal-house-2", 4.7, 0, 0, 0, 1), ("canal-house-2", 8.4, 0, 0, -Q, 1)]),
    "shore-low": (39.6, (1920, 1080), 0, 9.9, [("canal-house-3", -14.6, 0, 0, 0, 1), ("canal-house-3", -9.1, 0, 0, -Q, 1), ("canal-house-4", 5.9, 0, 0, 0, 1), ("canal-house-4", 10.6, 0, 0, -Q, 1)]),
    "broken": (35.4, (1920, 1080), 0, 7.6, [("half-house", -18.6, 0, .4, 0, 1), ("half-house", -5.4, 0, .4, -Q, 1), ("half-house", 7.6, 0, .4, PI, 1), ("half-house", 12.2, 0, .4, Q, 1)]),
    "quarters": (41.6, (1920, 1080), 0, 6.4, [("three-quarters", -15.2, 0, .1, 0, 1), ("three-quarters", -8.7, 0, .1, -Q, 1), ("three-quarters", 6.4, 0, .1, Q, 1), ("last-quarter", 9.6, 0, .1, 0, 1), ("last-quarter", 12.7, 0, .1, -Q, 1)]),
    "slices": (43.0, (1920, 1440), 0, 14.6, [("tower-slices", -13.0, 0, 0, 0, 1), ("crane-yellow", 13.6, 0, .1, 0, 1)]),
    "bank": (25.0, (1920, 1080), 24, 4.1, [("bridge-quarters", -6.2, 7.5, 2.2, 0, 1), ("bridge-thirds", 6.2, 7.5, 2.2, 0, 1), ("pie-stall", -8.4, -4.4, 0, 0, 1.15, 1), ("fill-tubes", -1.6, -4.4, 0, 0, 1.15, 1), ("boat", 7.0, -3.6, .5, 0, 1)]),
    "walls": (25.6, (1920, 1080), 0, 6.4, [("fraction-wall", -6.4, 0, .1, 0, 1), ("quay", 7.0, 0, 2.4, 0, 1.3, 1), ("sign-broken", -8.4, 0, 6.2, 0, .98, .86), ("sign-broken", .4, 0, 6.2, PI, .98, .86), ("loose-bricks", 8.6, 0, 2.6, 0, .98, 1)]),
    "bloom": (17.4, (1920, 1080), 0, 4.4, [("tree-blossom-1", -4.5, 0, 0, 0, 1), ("tree-blossom-2", 4.0, 0, 0, .8, 1)]),
    "wild": (26.4, (1920, 1080), 0, 7.2, [("palm", -10.0, 0, 7.2, 0, .92), ("fir", -3.0, 0, 7.2, 0, .92), ("tree-1", 3.6, 0, 7.2, 0, .92), ("tree-2", 10.2, 0, 7.2, 0, .92), ("banana", -9.6, 0, .1, 0, 1.3), ("banana", -2.9, 0, .1, 2.2, 1.3), ("fern", 4.0, 0, .1, 0, 1.55), ("fern", 10.0, 0, .1, 1.3, 1.55)]),
    "stones": (24.0, (1920, 1440), 90, 0, [("pie-square", -5.4, 2.4, 0, 0, 1), ("deck-quarters", -5.4, -6.6, 0, 0, 1), ("deck-thirds", 7.2, 7.0, 0, 0, 1), ("floor-stones", 0, 0, 0, 0, 1)]),
    # the harbour of equal shares
    "stores": (37.8, (1920, 1080), 0, 10.0, [("warehouse-1", -12.5, 0, 0, 0, 1), ("warehouse-2", -.6, 0, 0, 0, 1), ("warehouse-1", 5.2, 0, 0, -Q, 1), ("warehouse-2", 5.2, 0, 0, -Q, 0)]),
    "stores-tall": (41.6, (1920, 1080), 0, 11.2, [("warehouse-3", -13.3, 0, 0, 0, 1), ("warehouse-3", -5.6, 0, 0, -Q, 1), ("sign-crates", 14.8, 0, .1, 0, 1), ("quay", 14.8, 0, 12.6, 0, 1.1, 1)]),
    "dam": (41.4, (1920, 1080), 0, 9.0, [("falls-wall", 0, 0, .1, 0, 1)]),
    "dock": (19.4, (1920, 1080), 24, 3.2, [("bridge-iron", -4.9, 6.4, 1.1, 0, 1), ("marble-stall", 5.6, 6.6, 0, 0, 1.15, 1), ("barge", -5.4, -2.6, .4, 0, 1), ("hand-cart", 1.5, -3.4, 0, 0, 1.3, 1), ("slate-17-5", 4.6, -3.4, 0, 0, 1.2, 1), ("crate", 6.7, -3.4, 0, 0, 1.3, 1), ("barrel", 8.3, -3.4, 0, 0, 1.2, 1)]),
    "setts": (13.0, (1920, 1440), 90, 0, [("floor-setts", 0, 0, 0, 0, 1), ("deck-iron", 0, 3.1, 0, 0, 1)]),
    # the living garden. A turn may be two numbers: round itself, and then leaning to the painter, so that a cap is met from above and from below
    "helix": (57.0, (1920, 1440), 0, 20.8, [("dna-tower", -22.6 + 11.2 * i, 0, 0, Q * i, 1) for i in range(4)] + [("dna-tower", 22.6, 0, 8, (0, -Q), 1)]),
    "cells": (27.0, (1920, 1440), 4, 9.0, [("round-cell", -8.8, 0, .4, 0, 1), ("round-cell", -.6, 0, .4, PI, 1), ("leaf-cell", -8.4, 0, 8.6, 0, 1), ("leaf-cell", .4, 5.6, 8.6, PI, 1), ("sign-grown", 8.2, 0, 14.6, 0, .92), ("microscope", 7.4, 0, .4, 0, 1), ("microscope", 8.2, 0, 7.6, PI, .8, 1)]),
    "bones": (30.0, (1920, 1440), 0, 10.6, [("whale-ribs", -3.4, 0, 12.0, Q, 1), ("whale-ribs", -10.8, 0, 3.4, 0, 1), ("whale-ribs", -2.8, 0, 3.4, PI, 1), ("leaf-roof", 5.4, 0, .3, 0, 1), ("leaf-roof", 11.4, 0, 5.2, (0, Q), 1), ("life-circle", 10.0, 0, 15.8, (0, Q), .9, 1)]),
    "caps": (28.0, (1920, 1440), 0, 10.4, [(f"mushroom-{i + 1}", x, 0, z, t, 1) for i, L in enumerate((((-9.4, .3), (-9.4, 15.8), (0, 15.8)), ((-1.6, .3), (8.2, 16.6), (-1.0, 9.6 + 0)), ((4.4, .3), (6.2, 9.6), (11.0, 9.6)))) for (x, z), t in zip(L, (0, (0, Q), (0, -Q)))]),
    "garden": (54.0, (1920, 1080), 0, 12.6, [("garden-house-1", -20.0, 0, 0, 0, 1), ("garden-house-1", -2.6, 0, 0, Q, 1), ("garden-house-2", 6.2, 0, 0, 0, 1), ("garden-house-2", 26.0, 0, 0, Q, 1)]),
    "turf": (14.4, (1920, 1080), 90, 0, [("floor-turf", 0, 0, 0, 0, 1)]),
    # the street of words
    "old": (49.0, (1920, 1080), 0, 9.4, [("word-house-1", -19.4, 0, 0, 0, 1), ("word-house-1", -2.8, 0, 0, Q, 1), ("word-house-2", 5.4, 0, 0, 0, 1), ("word-house-2", 22.6, 0, 0, Q, 1)]),
    "print": (30.0, (1920, 1440), 6, 10.4, [("printing-press", -10.4, 0, .1, .5, 1), ("printing-press", -1.6, 0, .1, PI + .5, 1), ("type-sign", 8.2, 0, 13.4, 0, 1), ("type-sign", 8.2, 0, 5.0, PI, .9, 1), ("printing-press", -8.8, 0, 11.6, -.9, 1), ("printing-press", .2, 0, 11.6, PI - .9, 1), ("type-heap", 7.0, 0, .1, 0, 1, 1), ("type-heap", 11.4, 0, .1, PI, 1, 1)]),
    "words": (23.0, (1920, 1440), 0, 8.4, [(f"word-{k}-{e}", -9.4 + 4.1 * i, 0, 15.4 - 1.5 * j, 0, 1, 1) for i, k in enumerate(("every", "word", "opens", "new", "door")) for j, e in enumerate(("he", "en"))] + [("page-line-1", 0, 0, 12.9, 0, 1), ("page-line-2", 0, 0, 9.0, 0, 1), ("book-stall", -8.2, 0, .1, 0, 1.15, 1), ("book-stall", -1.8, 0, .1, PI, 1.0, 1), ("comma-bench", 3.0, 0, 3.2, (0, Q), 1.0, 1), ("comma-bench", 3.2, 0, .1, 0, 1.0, 1), ("wow-post", 5.2, 0, .1, 0, 1.6, 1), ("brackets", 8.6, 0, .1, 0, .9, 1), ("brackets", 8.6, 0, 3.8, Q, .8, 1)]),
    "library": (52.0, (1920, 1080), 0, 9.4, [("book-hall", -13.6, 0, 0, 0, 1), ("book-hall", 5.4, 0, 0, Q, 1), ("book-hall", -13.6, 0, 17.6, (0, Q), .8), ("book-hall", 17.8, 0, 0, PI, .5)]),
    # the street of chemistry
    "glassware": (47.0, (1920, 1440), 0, 16.9, [("beaker-house", -18.6, 0, 0, 0, 1), ("beaker-house", -4.2, 0, 0, Q, 1), ("tube-house", 4.0, 0, 0, 0, 1), ("tube-house", 21.4, 0, 0, Q, 1), ("still-house", -18.6, 0, 16.2, 0, 1), ("still-house", -4.4, 0, 16.2, Q, 1), ("beaker-house", 4.0, 0, 16.2, PI, 1), ("tube-house", 16.0, 0, 16.2, PI, 1)]),
    "elements": (36.0, (1920, 1080), 0, 9.6, [("element-house", -5.2, 0, 0, 0, 1), ("element-house", 14.4, 0, 0, Q, .92)]),
    "potions": (36.0, (1920, 1440), 0, 13.0, [("potion-house", -13.0, 0, 0, 0, 1), ("potion-house", .6, 0, 0, Q, 1), ("potion-house", 7.6, 0, 0, PI, 1), ("cauldron", 14.4, 0, 0, 0, 1.4, 1), ("cauldron", 16.0, 0, 8.4, PI, 1.4, 1), ("cauldron", 14.8, 0, 16.6, Q, 1.3, 1)]),
    "lab": (30.0, (1920, 1440), 4, 10.8, [("tube-sign", -9.6, 0, .2, 0, 1.12, 1), ("tube-sign", -9.6, 0, 6.6, PI, 1.12, 1), ("goggles-post", -12.4, 0, 12.8, 0, 1.2, 1), ("goggles-post", -7.6, 0, 12.8, PI, 1.2, 1), ("mixer", 1.4, 0, .2, 0, 1), ("mixer", 10.4, 0, .2, PI, 1), ("mixer", -.6, 0, 9.4, Q, 1), ("mixer", 4.0, 0, 9.4, -Q, 1), ("glass-way", 0, 0, 18.6, 0, 1), ("glass-way", 0, 0, 21.0, (0, Q), .9, 1), ("goggles-post", 9.2, 0, 10.4, Q, 1.2, 1)]),
    "atoms": (30.0, (1920, 1440), 0, 10.9, [("atom-table", -11.0, 0, .2, 0, 1.15, 1), ("atom-table", -11.0, 0, 4.4, PI, 1.15, 1), ("methane-statue", -4.4, 0, .2, 0, 1), ("methane-statue", .2, 0, .2, PI, 1), ("methane-statue", 4.8, 0, .2, Q, 1), ("co2-bench", 10.6, 0, .2, 0, 1.4, 1), ("co2-bench", 10.6, 0, 2.6, PI, 1.4, 1), ("co2-bench", 10.6, 0, 6.6, (0, Q), 1.4, 1), ("water-statue", -11.2, 0, 8.6, 0, 1), ("water-statue", -4.0, 0, 8.6, PI, 1), ("water-statue", 3.2, 0, 8.6, Q, 1), ("water-statue", 10.4, 0, 12.4, (0, Q), 1), ("atom-table", -10.8, 0, 17.6, (0, Q), 1.15, 1), ("methane-statue", -3.0, 0, 17.8, (0, Q), 1), ("atom-table", 2.6, 0, 15.8, Q, 1.15, 1)]),
    "names": (12.6, (1920, 940), 0, 2.95, [(SIGN, 0, 0, .1, 0, 1, 1)]),
    "molecules": (22.4, (1920, 1440), 0, 8.2, [(f"mol-{k}", -8.3 + 5.5 * i, 0, .1 + 8.2 * (t > 0), t, 1, 1) for i, k in enumerate(("caffeine", "vanilla", "orange", "sugar")) for t in (0, PI)]),
    "monuments": (25.6, (1920, 1440), 0, 9.3, [(n, x, 0, z, t, 1, 1) for n, x in (("mol-coffee", -5.6), ("mol-ice-cream", 5.6)) for z, t in ((.1, 0), (9.6, PI))]),
    "giant": (27.0, (1920, 1080), 0, 7.2, [("mol-giant", -6.7, 0, .1, 0, 1, 1), ("mol-giant", 6.7, 0, .1, PI, 1, 1)]),
    "tubes": (26.0, (1920, 1440), 0, 9.6, [("tube-organ", -9.6, 0, .2, 0, 1, 1), ("tube-organ", -2.8, 0, .2, PI, 1, 1), ("tube-rack", 3.6, 0, .2, 0, 1, 1), ("tube-rack", 9.0, 0, .2, PI, 1, 1)] + [("flasks", -10.4 + 4.0 * i, 0, 4.2, Q * i, 1, 1) for i in range(4)] + [("mol-salt", 5.4, 0, 4.2, 0, 1, 1), ("mol-salt", 9.4, 0, 4.2, PI, 1, 1), ("mol-ball", -10.0, 0, 8.6, 0, 1, 1), ("mol-ball", -6.0, 0, 8.6, Q, 1, 1), ("tube-organ", 8.4, 0, 8.6, Q, 1, 1), ("tube-rack", 10.6, 0, 8.6, Q, 1, 1), ("water-line", 1.0, 0, 18.6, 0, 1, 1)]),
    "ruler": (20.0, (1920, 1200), 0, 6.3, [(f"ph-{n}", -8.6 + 2.45 * (n % 8), 0, 11.0 - 2.3 * (n // 8), (0, Q), 1) for n in range(15)] + [(f"ph-stand-{k}", -8.6 + 2.0 * i, 0, .2, 0, 1.1, 1) for i, k in enumerate(("lemon", "tomato", "water", "egg", "soap"))] + [(f"ph-stand-{k}", -8.6 + 2.0 * i, 0, 3.4, PI, 1.1, 1) for i, k in enumerate(("lemon", "tomato", "water", "egg", "soap"))] + [("crystals-1", 3.2, 0, .6, 0, 1), ("crystals-2", 7.4, 0, .7, 0, 1), ("crystals-3", 3.0, 0, 4.2, 0, 1), ("crystals-1", 6.2, 0, 4.4, PI, 1), ("crystals-3", 9.0, 0, 4.4, PI, .9)]),
    "hexes": (12.4, (1920, 1080), 90, 0, [("floor-hexes", 0, 0, 0, 0, 1)]),
    "lanes": (12.8, (1920, 1080), 90, 0, [("floor-lanes", 0, 0, 0, 0, 1)]),
    "ladder": (11.6, (1920, 1120), 90, 0, [("ladders", 0, 0, 0, 0, 1)]),
    # from the equator to the pole
    "warm": (47.0, (1920, 1080), 0, 9.8, [("stilt-house", -17.4, 0, 0, 0, 1), ("stilt-house", -4.0, 0, 0, Q, 1), ("mud-house", 6.6, 0, 0, 0, 1), ("mud-house", 22.2, 0, 0, Q, 1), ("mud-house", -14.0, 0, 11.4, PI, .8)]),
    "cold": (54.0, (1920, 1080), 0, 14.2, [("beam-house", -20.8, 0, 0, 0, 1), ("beam-house", -5.8, 0, 0, Q, 1), ("log-house", 4.6, 0, 0, 0, 1), ("log-house", 20.4, 0, 0, Q, 1), ("ice-station", -16.0, 0, 14.6, 0, 1), ("ice-station", 1.4, 0, 14.6, Q, 1), ("ice-station", 12.0, 0, 14.6, PI, .9)]),
    "backs": (43.0, (1920, 1200), 0, 13.0, [(f"back-{k}", (-14.2, 0, 14.2, -14.2, 14.2)[i], 0, .1 + (0 if i < 3 else 14.4), 0, 1) for i, k in enumerate(("taiga", "ice", "jungle", "dune", "hill"))]),
    "travel": (35.2, (1920, 1440), 0, 12.8, [("globe", -13.8, 0, .1, 0, 1), ("globe", -7.2, 0, .1, PI, 1), ("departures", -11.8, 0, 8.6, 0, 1), ("balloon", 13.2, 0, .1, 0, 1), ("balloon", 5.0, 0, .1, Q, 1), ("globe", 12.8, 0, 17.4, Q, 1), ("globe", -2.4, 0, 8.4, -Q, 1), ("sledge", -1.6, 0, .1, .7, 1.2, 1), ("sledge", .9, 0, .1, PI + .7, 1.2, 1)] + [(f"lat-{d}", -15.6 + 2.2 * i, 0, 17.6, (0, Q), 1, 1) for i, d in enumerate((0, 15, 30, 45, 60, 75, 90))] + [(f"lat-sign-{d}", -14.2 + 6.4 * i, 0, 20.6, 0, 1.9, 1) for i, d in enumerate((0, 23, 66, 90))]),
    "climes": (15.0, (1920, 960), 90, 0, [("floor-climes", 0, 0, 0, 0, 1)]),
    "bricks": (5.25, (1500, 1500), 90, 0, [("floor-bricks", 0, 0, 0, 0, 1)]),
}
# the two pictures of the houses and roofs, one above the other: painted apart, so they are sharp, and used as one
SHEETS["homes"] = (17.6, (1920, 2520), 0, 11.3, SHEETS["roofs"][4] + [(n, x, y, z + 14.0, a, k) for n, x, y, z, a, k in SHEETS["sides"][4]])
def quay(b, n=8.0): K2 = concrete("#b9b1a4"); b.box(K2, (0, 0, .10), (n, .7, .32)); b.box(tiles("#9c8f82", "#7f7469", .6, .3, .5), (0, .1, -1.0), (n, .5, 1.9))
def floor_round(b):
    b.box(tiles("#a89f93", "#8d857a", .42, .21, .5), (0, 0, -.05), (30, 30, .1), group="flat"); L_ = lambda a, c: tiles(a, c, .5, .5)
    for R0, R1, a, c in ((7.6, 8.0, "#d8cfc0", "#c9bfae"), (9.8, 10.6, "#5f5a57", "#4c4846"), (10.6, 10.9, "#d8cfc0", "#c9bfae")): P.ring(b, L_(a, c), (0, 0), R0, R1, -.05, .012, 96)
    for i in range(12): a = math.tau * i / 12; b.box(L_("#d8cfc0", "#c9bfae"), (math.cos(a) * 8.9, math.sin(a) * 8.9, .004), (1.8, .34, .012), (0, 0, a))
def floor_shapes(b):
    """Three floors in one picture: six-sided stones on the left, square slabs above, and painted ground below. The page takes single stones out of it."""
    floor_hex(b); T = tiles("#e3d9c8", "#d2c6b2", .9, .9); b.box(T, (2.7, 1.95, .05), (5.0, 3.9, .1), group="flat"); b.box(paint("#e9e6dc", .30), (2.7, -1.95, .05), (5.0, 3.9, .1), group="flat")
def floor_hex(b, a=.95):
    b.box(concrete("#8f867c"), (0, 0, -.13), (20, 20, .2), skip="b"); r = random.Random(3); H_ = [concrete(c) for c in ("#cfc4b2", "#c5b9a6", "#d8cdbb", "#bdb1a0")]
    [b.slab(r.choice(H_), [(i * a * 1.732 + (j % 2) * a * .866 + math.cos(Q / 3 + math.tau * k / 6) * a * .97, j * a * 1.5 + math.sin(Q / 3 + math.tau * k / 6) * a * .97) for k in range(6)], -.08, 0, group="flat") for j in range(-6, 7) for i in range(-6, 7)]
def floor_setts(b): b.box(tiles("#8b9096", "#747a82", 1.3, .65, .5), (0, -1.95, -.05), (13, 6.5, .1), group="flat")
def floor_stones(b):
    """The warm stones of the ground, and under them the pale stone that the cut ones are made of."""
    b.box(tiles("#d39a72", "#c98a62", 1.2, 1.2), (7.2, 1.2, -.03), (7.2, 7.2, .1), group="flat")
    with b.push(3.6, -7.8, 0): b.box(tiles("#ead9bd", "#e2cfb0", 2.4, 2.4), (3.6, 2.4, -.03), (7.2, 4.8, .1), group="flat")
def floor_turf(b):
    """Grass on the left, and on the right the round stones of a garden path."""
    r = random.Random(8); b.box(plain("#4f8a3a", .95), (-3.6, 0, -.05), (7.2, 9, .1), group="flat"); L_ = [plain(c, .9) for c in ("#3f7a34", "#5f9e42", "#79b04a", "#4a8a3a")]; b.box(plain("#6b6552", .95), (3.6, 0, -.05), (7.2, 9, .1), group="flat"); St = [concrete(c) for c in ("#cfc8b2", "#bdb7a2", "#dcd6c2", "#aba892")]; D = []
    for _ in range(9000): x, y, a = -7.2 + r.random() * 7.2, -4.1 + r.random() * 8.2, r.random() * 6.28; l = .05 + r.random() * .10; b.face(r.choice(L_), [(x, y, .001), (x + math.cos(a) * l + .012, y + math.sin(a) * l, .03), (x + math.cos(a) * l * 2, y + math.sin(a) * l * 2, .05)], group="flat")
    for _ in range(5200):
        x, y, q = .35 + r.random() * 6.6, -4 + r.random() * 8, .13 + r.random() * .22
        if all((x - u) ** 2 + (y - v) ** 2 > (q + w + .025) ** 2 for u, v, w in D): D.append((x, y, q)); k = r.random() * 6; b.slab(r.choice(St), [(x + math.cos(t) * q * (1 + .08 * math.sin(3 * t + k)), y + math.sin(t) * q * (1 + .08 * math.cos(2 * t + k))) for t in [math.tau * i / 14 for i in range(14)]], -.02, .02, group="flat")
def floor_climes(b):
    """Six grounds side by side, each two metres and a half: the floor of a rain forest, sand, a meadow, moss under snow, ice, and the slabs of the path."""
    r = random.Random(9); M_ = [plain(c, .95) for c in ("#5a3f28", "#e3bd7c", "#6fa548", "#dfe8ee", "#c6e6f0")]
    for i, m in enumerate(M_): b.box(m, (-6.25 + 2.5 * i, 0, -.05), (2.5, 7.6, .1), group="flat")
    for _ in range(2600): x, y, a = -7.5 + r.random() * 2.5, -3.75 + r.random() * 7.5, r.random() * 6.28; l = .07 + r.random() * .12; b.face(plain(r.choice(("#3f7a34", "#2f6b34", "#7a5a2c", "#96743a", "#5f9e42")), .9), [(x, y, .004), (x + math.cos(a - .5) * l, y + math.sin(a - .5) * l, .012), (x + math.cos(a) * l * 2, y + math.sin(a) * l * 2, .02), (x + math.cos(a + .5) * l, y + math.sin(a + .5) * l, .012)], group="flat")
    for j in range(34): y = -3.7 + j * .22; b.pipe(plain("#efd09a", .95), [(-5 + 2.5 * k / 20, y + .05 * math.sin(k * .9 + j * .7), .0) for k in range(21)], .035, n=5)
    for _ in range(4200): x, y, a = -2.5 + r.random() * 2.5, -3.75 + r.random() * 7.5, r.random() * 6.28; l = .05 + r.random() * .09; b.face(plain(r.choice(("#4f8a3a", "#7fb04f", "#8fc05a")), .9), [(x, y, .001), (x + .02, y + .01, .02), (x + math.cos(a) * l * 2, y + math.sin(a) * l * 2, .04)], group="flat")
    for _ in range(90): x, y, q = .1 + r.random() * 2.3, -3.6 + r.random() * 7.2, .08 + r.random() * .22; b.slab(plain(r.choice(("#7a8a5a", "#8f7a4a", "#5f6f4a")), .95), [(x + math.cos(t) * q * (1 + .3 * math.sin(3 * t + q * 40)), y + math.sin(t) * q) for t in [math.tau * i / 12 for i in range(12)]], -.02, .004 + _ * .0004, group="flat")
    for _ in range(26):
        x, y, a = 2.6 + r.random() * 2.3, -3.6 + r.random() * 7.2, r.random() * 6.28; P_ = [(x, y)]
        for k in range(5): a += (r.random() - .5) * 1.2; x, y = min(4.95, max(2.55, x + math.cos(a) * .4)), y + math.sin(a) * .4; P_.append((x, y))
        b.pipe(plain("#f4fbfe", .5), [(u, v, .0) for u, v in P_], .018, n=5)
    b.box(tiles("#d8cfbc", "#c4b9a2", 1.25, .62, .5), (6.25, 0, -.045), (2.5, 7.6, .1), group="flat")
P.PARTS.update({"floor-climes": (floor_climes, "thing", None)})
def floor_hexes(b):
    """Six-sided stones, a pale one beside a grey one. Every stone of the street is one of these."""
    r = random.Random(4); s = .62; h = s * math.sqrt(3); G = [concrete(c) for c in ("#d9cfd2", "#cfc3ca", "#e2d8d6", "#c6bcc8", "#d3c6bf")]; b.box(plain("#7f7583", .95), (0, 0, -.06), (16, 10, .1), group="flat")
    for i in range(-8, 9):
        for j in range(-5, 6): x, y = i * s * 1.5, (j + .5 * (i % 2)) * h; b.slab(r.choice(G), [(x + math.cos(k * PI / 3) * s * .97, y + math.sin(k * PI / 3) * s * .97) for k in range(6)], -.05, 0, group="flat")
P.PARTS.update({"floor-hexes": (floor_hexes, "thing", None)})
def floor_lanes(b):
    """The stones of an old street, a hand wide, in rows that are never quite straight."""
    r = random.Random(12); C = [concrete(c) for c in ("#c9b08a", "#b89c76", "#d6c09c", "#a98d6a", "#c2a27e")]; b.box(plain("#8f765a", .95), (0, 0, -.045), (14, 9, .1), group="flat"); y = -4.2; j = 0
    while y < 4.2:
        h = .36 + r.random() * .08; x = -7 - r.random() * .4
        while x < 7: w = .38 + r.random() * .30; e = .02; q = lambda: (r.random() - .5) * .03; b.slab(r.choice(C), [(x + e + q(), y + e + q()), (x + w / 2, y + e - .008), (x + w - e + q(), y + e + q()), (x + w - e + q(), y + h - e + q()), (x + w / 2, y + h - e + .008), (x + e + q(), y + h - e + q())], -.02, .02 + r.random() * .012, group="flat"); x += w
        y += h; j += 1
P.PARTS.update({"floor-lanes": (floor_lanes, "thing", None), "floor-turf": (floor_turf, "thing", None), "floor-setts": (floor_setts, "thing", None), "floor-stones": (floor_stones, "thing", None), "floor-shapes": (floor_shapes, "thing", None), "quay": (quay, "thing", None), "floor-round": (floor_round, "thing", None), "floor-bricks": (lambda b: b.box(tiles("#a89f93", "#8d857a", .42, .21, .5), (0, 0, -.05), (12, 12, .1), group="flat"), "thing", None)})
surf_, P.fall, P.jet = P.surf, (lambda *a: None), (lambda *a, **k: None); P.surf = lambda b, m, *a, **k: m and surf_(b, m, *a, **k)      # the water moves, so it is not in a painting
P.blade = lambda *a, **k: None                                              # the round numbers hang on the houses as a thing of their own
def view(name):
    w, size, tilt, h, L = SHEETS[name]; c = bpy.data.cameras.new("c"); o = bpy.data.objects.new("c", c); s = bpy.context.scene; s.collection.objects.link(o); s.camera = o; c.type = "ORTHO"; c.ortho_scale = max(w, w * size[1] / size[0]); c.clip_end = 400
    a = math.radians(tilt); d = Vector((0, -math.cos(a), math.sin(a))); o.location = Vector((0, 0, h)) + d * 90; o.rotation_euler = (math.radians(90 - tilt), 0, 0); return o
def stand(q):
    o = P.place(*q[:4], 0 if isinstance(q[4], tuple) else q[4], q[5])
    if isinstance(q[4], tuple): from mathutils import Matrix; o.rotation_euler = (Matrix.Rotation(q[4][1], 3, "X") @ Matrix.Rotation(q[4][0], 3, "Z")).to_euler()
def build(name): [stand(q) for q in SHEETS[name][4] if q[5]]                 # size 0: not placed, it borrows the picture of the part beside it
if __name__ == "__main__":
    q, spp = float(sys.argv[1]), int(sys.argv[2]); os.makedirs("shots/paint", exist_ok=True)
    for n in sys.argv[3].split(","):
        K.reset(); P._made.clear(); P._W.clear(); P._G.clear(); K.FOG.update(density=0, start=999); build(n); K.size(*SHEETS[n][1], q); view(n); air = n in ("bloom", "wild", "backs"); b = Build("bg"); air or b.box(plain("#9a9a9a", 1), (0, 0, -.06), (200, 200, .1)); b.done(0, 1)      # trees stand on nothing: they are cut out
        W.light_(0, 58, off=205, s=2.6, clouds=.9, st=.30, warm="#ffe9cf"); K.shoot(f"shots/paint/sheet-{n}.png", spp, clear=air); print(n)
