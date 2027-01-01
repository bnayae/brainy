"""python castshot.py WHO VIEW QUALITY SPP    WHO is wave, lamp or bee. VIEW is face, or a mood (happy, curious, oops) for the sheet."""
import sys; sys.path.insert(0, ".")
import kit as K, math
from cast import *
EXP = -.25; who, view, q, spp = sys.argv[1], sys.argv[2], float(sys.argv[3]), int(sys.argv[4]); K.VIEW = "Khronos PBR Neutral"; K.reset(); K.sky(28, 215, .4, .05, .5, "#ffd0a0", 1.5)
RIM = {"bee": ("#ff3fd0", "#25d8ff"), "wave": ("#ff3f8e", "#25d8ff"), "lamp": ("#ffb020", "#25d8ff")}[who]
def lights(z, s=1.0): K.spot((-3.4 * s, -5.0 * s, z + 3.4 * s), 3.2 * s, "#fff1e2", 300 * s * s, (0, 0, z)); K.spot((3.8 * s, 1.8 * s, z + 1.0), 2.0 * s, RIM[0], 380 * s * s, (0, 0, z)); K.spot((-3.8 * s, 1.8 * s, z + 1.4), 2.0 * s, RIM[1], 330 * s * s, (0, 0, z)); K.spot((2.5 * s, -5 * s, z - 1.2), 3.0 * s, "#ffe6f4", 55 * s * s, (0, 0, z))
if view == "face":
    put(CAST[who]("happy", "oops"), rz={"bee": .12, "wave": .20, "lamp": .14}[who]); lights(2.4); K.size(1024, 1024, q); C = {"bee": ((0.0, -13, 2.75), (-.02, 0, 2.78), 19.0), "wave": ((0, -13, 2.6), (-.04, 0, 2.42), 18.5), "lamp": ((0, -13, 2.6), (.0, 0, 2.56), 18.5)}[who]
    K.camera(C[0], C[1], C[2])
else:
    put(CAST[who](view, {"happy": "wave", "curious": "point", "oops": "oops"}[view]), rz={"happy": .22, "curious": -.15, "oops": .12}[view]); lights(1.9, 1.25); K.size(900, 1100, q); K.camera((0, -16, 2.6), (.1 if who != "b" else -.1, 0, 1.98), 20.5)
K.shoot(f"shots/cast-{who}-{view}.png", spp, EXP, "None", True)
