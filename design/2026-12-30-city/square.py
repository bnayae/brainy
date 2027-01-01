"""python square.py QUALITY SPP VIEW,...   The square again, as the middle of a real city: houses all around, a canal on one side, a tram on the other."""
import sys, os, json, math, random, time
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import kit as K, world as W, lines, parts as P
from future import *
from world import go, put, who, lamp
from scenes3d import V
OUT = "shots/world"; ELEV, OFF = 34, 205
def quay(b):
    """The ground: the square, the canal, the far bank and the two streets that leave it."""
    S = tiles("#a89f93", "#8d857a", .42, .21, .5); K2 = concrete("#b9b1a4"); D = tiles("#6f6a66", "#5d5955", .30, .15, .5)
    b.slab(S, [(-17, -60), (34, -60), (34, 170), (-17, 170)], -3, 0, group="flat"); b.slab(S, [(-60, -60), (-25, -60), (-25, 170), (-60, 170)], -3, 0, group="flat")
    for x in (-17.0, -25.0): b.box(K2, (x, 55, .10), (.7, 230, .32)); b.box(K2, (x + (.1 if x < -20 else -.1), 55, -1.4), (.5, 230, 2.8))
    b.box(shallow("#1f7f86"), (-21, 55, -1.55), (8, 230, .1), group="flat")
    for x in (13.6, 15.05): b.box(steel("#8a8d90"), (x, 55, .012), (.07, 230, .03))                      # tram rails
    b.box(D, (14.3, 55, .004), (3.4, 230, .012)); [b.box(K2, (14.3 + s * 1.75, 55, .01), (.16, 230, .03)) for s in (-1, 1)]
    for R0, R1, a, c in ((7.6, 8.0, "#d8cfc0", "#c9bfae"), (11.4, 12.4, "#5f5a57", "#4c4846"), (12.4, 12.7, "#d8cfc0", "#c9bfae")): ring(b, tiles(a, c, .5, .5), (0, 0), R0, R1, -.05, .012, 96)
    for i in range(24):
        a = TAU * i / 24
        if i % 2 == 0: b.box(tiles("#d8cfc0", "#c9bfae", .5, .5), (math.cos(a) * 9.7, math.sin(a) * 9.7, .004), (3.4, .34, .012), (0, 0, a))
def arrows(b, x=-8.7, y=-14.2):
    """The signpost at the edge of the square. Every board is made of what it leads to."""
    P.place("signpost", x, y)
    for n, z, a in (("fractions", 4.35, -.10), ("geometry", 3.55, .12), ("times", 2.77, -.04), ("division", 2.0, .16)): P.place("board-" + n, x, y - .12, z, a)
def riddles():
    """Small things for whoever looks twice: a row of house numbers with its next one missing, a gauge that goes below zero, and the cafe's board."""
    for n, y in (("next", 5.6), ("13", 20.2), ("8", 34), ("5", 47.2), ("3", 60.6), ("2", 75)): P.place("number-" + n, 25, y, 4.0, -math.pi / 2)
    P.place("depth-gauge", -24.3, 11.06, .12); P.place("puzzle-board", 16.6, -8.8, 0, -.5)
def people():
    """The player, and others on their way."""
    who("walk", -3.6, -15.2, math.pi * .93, sc=1.0)
    for i, (p, x, y, a, h, s, t) in enumerate((("walk", 7.4, -10.4, 2.0, "#c9472b", "#2b2f38", "#3a4660"), ("stand", 8.6, 4.6, -1.2, "#e9e2d2", "#e9e2d2", "#2b2f38"), ("walk", -9.6, 9.5, 2.9, "#3a3f74", "#c9c4b8", "#23262f"), ("walk", 3.2, 24.5, .5, "#6a8f3f", "#2b2f38", "#4a3f38"), ("stand", 17.0, -13.5, 1.9, "#b0567a", "#2b2140", "#23262f"), ("walk", 11.2, 22, 3.0, "#2b2f38", "#d8a23a", "#5a4a3a"))): W.HM.hero(p, (x, y, 0), a, .96 + .02 * (i % 3), hoodie=h, sleeves=s, pants=t, pack=i % 3 == 0, bag="#5a4632", res=.016)
def houses():
    """The houses around the square, all of them parts from the shelf."""
    J = [("city-loft", -29, -34, 1), ("city-cream", -29, -20.2, 1), ("city-white", -29, -6.6, 1), ("city-teal", -29, 7.6, 1), ("city-rose", -29, 21.6, 1), ("city-pale", -29, 36, 1), ("city-cream", -29, 50, 1), ("city-loft", -29, 64, 1), ("city-red", -29, 78.6, 1),
         ("city-pale", 25, -31, -1), ("city-red", 25, -16.4, -1), ("city-rose", 25, -2.4, -1), ("city-white", 25, 12.4, -1), ("city-loft", 25, 27, -1), ("city-cream", 25, 40.4, -1), ("city-teal", 25, 53.4, -1), ("city-pale", 25, 68, -1)]
    for n, x, y, s in J: P.place(n, x, y, 0, s * math.pi / 2)
def build():
    b = Build("q"); quay(b); b.done(.02, 1); P.place("fountain-ring", 0, 0); houses()
    P.place("city-corner", -1.4, 39); P.place("tram", 14.32, 17); P.place("bridge-stone", -21, 13.5); P.place("bridge-stone", -21, 46)
    P.place("cafe-cream", 19.3, -22, 0, math.pi / 2); P.place("cafe-red", 19.4, -4.5, 0, math.pi / 2); P.place("cafe-green", -4.8, 28.6)
    for i, (x, y, a, c) in enumerate(((-21.2, -17, math.pi / 2, "#7a3a22"), (-22.4, 1, math.pi / 2, "#1f6f78"), (-19.6, 24, math.pi / 2, "#c98a2a"))): P.place("boat-blue" if i % 2 else "boat", x, y, -1.45, a)
    for i, (x, y, s) in enumerate(((-13.6, -23, 1.0), (-13.8, -8.5, .95), (-13.6, 6.5, 1.05), (-13.7, 20.5, 1.0), (-13.6, 35, 1.0), (10.2, 21, .95), (10.3, 33.5, 1.0), (18.2, 18, .9), (18.4, 34, .95), (10.4, -21, .9))): P.place(("tree-1", "tree-2")[i % 2], x, y, 0, i * 1.7, s); P.place("tree-grate", x, y)
    for x, y, a in ((-11, -4.6, 0), (-11, 13, 0), (9.6, 11, math.pi), (9.6, -12, math.pi), (-11, 28, 0)): P.place("lamp", x, y, 0, a + math.pi / 2)
    for x, y, a in ((-11.4, -3, math.pi / 2), (-11.4, 1.6, math.pi / 2), (10, 3, -math.pi / 2), (-11.4, -18.6, math.pi / 2)): P.place("bench", x, y, 0, a)
    for x, y in ((-12, -12.6), (9.2, -8.6), (9.4, 16)): P.place("bin", x, y)
    for i in range(9): P.place("bollard", 12.0, -30 + i * 5.6)
    for i, (x, y, a, c) in enumerate(((-11.7, 8.4, .3, "#17c3b2"), (-11.9, 9.2, .4, "#ffc21f"), (9.7, 13.2, -.5, "#ff6a3c"))): P.place("scooter", x, y, 0, a)
    for i in range(4): P.place("planter", 22.6, -26 + i * 13.6, 0, math.pi / 2)
    b = Build("st"); strings(b, (24.9, -9.4, 6.4), (10.1, -12, 5.6), 12, .8); strings(b, (24.9, 5, 6.4), (10.1, 11, 5.6), 12, .8); strings(b, (-28.9, -1, 6.6), (-11, -4.6, 5.6), 14, .9); strings(b, (-28.9, 14, 6.6), (-11, 13, 5.6), 12, .8)
    for y in (-20, 6, 32): b.pipe(plain("#1b1b1b", .5), [(9.6, y, 6.2), (24.9, y, 6.6)], .012, n=4)
    b.pipe(plain("#1b1b1b", .5), [(14.32, -60, 5.4), (14.32, 120, 5.4)], .012, n=4); b.done(0)
    # the neighbourhoods go on from the ends of the streets
    go("tw", twist, -20.5, 108, 0, 0, 4, 9, 60, 1.75); go("py", pyramid, -13, 84, 0, .12, 15, 13); go("mo", mobius, -46, 128, 4, .1, 15, 7)
    go("sh", split_house, 9.6, 78, 0, -.06, 2.6, .07, 1); go("cl", clock_tower, 21.5, 88, 0, -.05, 6, 26)
    for i, (x, y, w, H) in enumerate(((-66, 120, 18, 62), (48, 118, 20, 74), (70, 90, 18, 52), (-52, 88, 16, 44), (30, 150, 22, 88), (4, 175, 20, 66))): tower("tw", x, y, 0, w, 14, H, seed=i + 4).done(0)
    b = Build("sg"); arrows(b); b.done(.01); riddles()
    people()
SHOT = dict(wide=V((-6.4, -29, 3.4), (.4, 20, 7.6), 58), phone=V((-6.4, -29, 3.4), (.4, 20, 6.4), 47), tall=V((-5.0, -29, 3.4), (.6, 20, 9.5), 74), high=V((4, -48, 26), (-1, 14, 3), 52),
    d_signs=V((-8.9, -21.4, 2.6), (-8.9, -14.2, 3.0), 41), d_puzzle=V((14.2, -12.4, 1.55), (16.9, -8.4, 1.0), 40), d_next=V((11.4, -8.5, 2.6), (22.4, 12, 4.6), 42), d_gauge=V((-17.0, 5.4, 1.35), (-22.6, 11.4, -.05), 42))
MARK = dict(geometry=(-13, 84, 15), fractions=(21.5, 88, 30), tower=(62, 6, 14), division=(-3, 60, 44))
SIZE = dict(phone=(1560, 720), tall=(720, 1560), wide=(1920, 1200), high=(1920, 1200))
if __name__ == "__main__":
    q, spp, L = float(sys.argv[1]), int(sys.argv[2]), sys.argv[3].split(","); ink = "ink" in sys.argv; K.reset(); K.FOG.update(density=.0016, start=60); build(); W.T[0] = (0, 0, 0, 0)
    for v in L:
        w, h = SIZE.get(v, (1920, 1200)); K.size(w, h, q); a = W.cam(None, SHOT[v]); bpy.context.view_layer.update(); json.dump({k: K.mark(p) for k, p in MARK.items()}, open(f"{OUT}-{v}.json", "w")); W.light_(0, ELEV, off=OFF, s=5.4, clouds=.6, st=.14, warm="#ffc48a"); spp and K.shoot(f"{OUT}-{v}.png", spp)
        if ink: K.size(w, h, min(.9, q * 1.34)); lines.passes(f"{OUT}-{v}", 5)
