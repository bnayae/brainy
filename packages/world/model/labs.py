"""The research quarter of the street of chemistry, in the blue hour: old brick laboratories held by steel, brass pipes and gauges.

What is made of glass is not here. Tubes, flasks, the beaker, the liquids in them and the balls of the molecules are drawn by
packages/world/src/town/glass.ts, so that one sees through them, they shine and they move. `GLASS_AT` says where each stands
on its house. `glass(b, name)` puts plain stand-ins there for a drawing made in Blender. A front looks to -y.
"""
import math

from kit import *

TAU = math.tau
# On each house: (kind, x, y, z, radius, height, colour of the liquid, how full it is)
GLASS_AT = {
    "lab-gallery": [("tube", -5.0 + 2.0 * i, -0.95, 4.62, 0.74, 5.0, c, f) for i, (c, f) in enumerate((("#a45cff", 0.62), ("#ff9d2e", 0.74), ("#22d6a0", 0.58), ("#ff6f5e", 0.70), ("#3f8cff", 0.52), ("#c04bff", 0.66)))]
    + [("jar", -4.6 + 1.84 * i, -0.85, 10.42, 0.52, 1.25, "#dfe9f5", 0.0) for i in range(6)],
    "lab-flask": [("flask", 0.0, 3.3, 9.72, 2.55, 6.6, "#9a48ff", 0.56)],
    "lab-beaker": [("beaker", -0.6, 4.0, 7.9, 2.75, 6.2, "#7fdcff", 0.0)],
    "lab-cone": [("cone", 0.4, 3.4, 7.42, 1.7, 3.9, "#35c9d8", 0.42)],
}
BRICK = ("#8c4d3a", "#6f392c", "#b79a86")


def steel_(): return metal("#2c323b", 0.45, 0.25)
def warm(): return plain("#ffd79a", 0.4, em=1.5)


def arch(w, h, n=8):
    """A window or a door with a round head, from its sill up."""
    r = w / 2
    return [(-r, 0), (r, 0)] + [(math.cos(math.pi * k / n) * r, h - r * 0.55 + math.sin(math.pi * k / n) * r * 0.55) for k in range(n + 1)]


def window(b, x, z, w, h, lit=True, round_=True):
    """Small panes in iron, under a row of standing bricks."""
    P = [(x + u, z + v) for u, v in (arch(w, h) if round_ else [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)])]
    big = [(x + u * 1.16, z + (v - h / 2) * 1.12 + h / 2) for u, v in (arch(w, h) if round_ else [(-w / 2, 0), (w / 2, 0), (w / 2, h), (-w / 2, h)])]
    b.prism(brick("#a8644c", "#86493a", "#c9ae9a"), big, -0.10, 0.02)
    b.prism(warm() if lit else plain("#26344f", 0.2, coat=1), P, -0.14, -0.08)
    for q in (-0.17, 0.17): b.box(steel_(), (x + q * w, -0.17, z + h * 0.47), (0.07, 0.06, h * 0.92))
    for q in (0.28, 0.55, 0.8): b.box(steel_(), (x, -0.17, z + h * q), (w * 0.96, 0.06, 0.07))
    b.box(concrete("#9b9488"), (x, -0.16, z - 0.09), (w + 0.34, 0.34, 0.18))


def door(b, x, col, w=1.5, h=2.7):
    b.box(concrete("#a8a196"), (x, -0.10, (h + 0.34) / 2), (w + 0.62, 0.26, h + 0.34))
    b.box(plain(col, 0.45, coat=0.4), (x, -0.25, h / 2), (w, 0.08, h))
    b.box(warm(), (x, -0.31, h * 0.70), (w * 0.62, 0.04, h * 0.32))
    from parts import BRASS

    b.box(BRASS(), (x + w * 0.36, -0.34, h * 0.42), (0.10, 0.10, 0.34))


def pipes(b, L, r=0.10):
    """Brass pipes on a wall, with a collar at every bend and a gauge where one is asked for."""
    from parts import BRASS

    for P, gauge in L:
        b.pipe(BRASS(), P, r, n=8)
        for p, q in zip(P, P[1:]):
            d = math.dist(p, q); u = [(q[i] - p[i]) / d for i in range(3)]
            if d > 0.8: [b.cyl(BRASS(), tuple(p[i] + u[i] * t for i in range(3)), tuple(p[i] + u[i] * (t + 0.12) for i in range(3)), r * 1.55, n=8) for t in (0.22, d - 0.34)]
        if gauge:
            x, y, z = gauge
            b.cyl(BRASS(), (x, y, z), (x, y - 0.14, z), 0.27, n=16); b.cyl(plain("#f3ead2", 0.5), (x, y - 0.13, z), (x, y - 0.17, z), 0.21, n=16)
            b.box(plain("#a3281e", 0.5), (x + 0.05, y - 0.18, z + 0.05), (0.18, 0.02, 0.035), (0, -0.8, 0))


def shell(b, w, d, h, top="#5c5862"):
    """Four brick walls on a stone foot, and a flat roof with an edge. Closed behind too."""
    S = brick(*BRICK, 0.5); K2 = concrete("#8f8a86")
    b.box(S, (0, d / 2, h / 2), (w, d, h), skip="bt"); b.box(K2, (0, d / 2, 0.32), (w + 0.16, d + 0.16, 0.64), skip="b")
    b.box(plain(top, 0.8), (0, d / 2, h - 0.02), (w - 0.1, d - 0.1, 0.10)); b.box(K2, (0, d / 2, h + 0.12), (w + 0.30, d + 0.30, 0.26))


def frame(b, w, h, xs, zs):
    """Steel that holds the front: columns and beams with plates where they meet."""
    M = steel_()
    for x in xs: b.box(M, (x, -0.10, h / 2), (0.34, 0.34, h))
    for z in zs: b.box(M, (0, -0.12, z), (w, 0.30, 0.32))


def lab_gallery(b, w=12.4, d=8.0):
    """The long house: a gallery of steel on its front, where a row of tall tubes stands."""
    H = 12.4; M = steel_(); shell(b, w, d, H)
    for x, lit in ((-4.4, 1), (4.2, 1)): window(b, x, 1.15, 2.3, 2.6, lit)
    door(b, -0.6, "#6d2f5e")
    for x in (-4.0, 0.0, 4.0): window(b, x, 6.2, 1.9, 2.9, False)
    for z, y in ((4.40, -1.9), (10.24, -1.7)): b.box(M, (0, y / 2, z), (w, -y, 0.30))
    for x in (-w / 2 + 0.2, 0, w / 2 - 0.2):
        b.box(M, (x, -1.74, 7.3), (0.24, 0.24, 6.1))
        b.pipe(M, [(x, -0.05, 2.9), (x, -1.70, 4.28)], 0.10, n=6)
    for z in (5.10, 5.62): b.cyl(M, (-w / 2 + 0.1, -1.86, z), (w / 2 - 0.1, -1.86, z), 0.045, n=6)
    for i in range(6): b.cyl(M, (-5.0 + 2.0 * i, -0.95, 4.52), (-5.0 + 2.0 * i, -0.95, 4.72), 0.80, n=20)
    for z in (6.6, 8.9): b.box(M, (0, -0.95, z), (w - 0.4, 0.10, 0.12)); [b.pipe(M, [(-5.0 + 2.0 * i + math.cos(math.pi * k / 8) * 0.80, -0.95 - math.sin(math.pi * k / 8) * 0.80, z) for k in range(9)], 0.05, n=5) for i in range(6)]
    pipes(b, [([(-6.0, -0.22, 3.9), (-2.4, -0.22, 3.9), (-2.4, -0.22, 1.6), (-2.4, 0.1, 1.6)], (-2.4, -0.30, 2.9)), ([(1.2, -0.22, 4.1), (1.2, -0.22, 3.6), (6.0, -0.22, 3.6)], None), ([(2.0, -0.22, 3.6), (2.0, -0.22, 1.2), (2.0, 0.1, 1.2)], (2.0, -0.30, 2.4)), ([(-6.0, -0.22, 0.2), (-6.0, -0.22, 11.9)], None)])


def lab_flask(b, w=6.6, d=6.6):
    """The slim one, whose attic is a round flask. All that is brewed in it is made up."""
    H = 9.4; M = steel_(); shell(b, w, d, H); frame(b, w, H, (-w / 2 + 0.17, -1.1, 1.1, w / 2 - 0.17), (3.3, 6.4, H - 0.16))
    door(b, 0, "#1f6a58", 1.35, 2.5)
    for x in (-2.15, 2.15):
        window(b, x, 3.95, 1.05, 1.85, False)
        b.cyl(steel_(), (x, 0.02, 7.8), (x, -0.16, 7.8), 0.88, n=20); b.cyl(warm(), (x, -0.1, 7.8), (x, -0.20, 7.8), 0.70, n=20); b.box(steel_(), (x, -0.22, 7.8), (0.08, 0.05, 1.4)); b.box(steel_(), (x, -0.22, 7.8), (1.4, 0.05, 0.08))
    pipes(b, [([(-2.15, 0.1, 0.9), (-2.15, -0.24, 0.9), (-2.15, -0.24, 2.5), (-2.15, 0.1, 2.5)], None), ([(w / 2 + 0.22, 1.2, 1.4), (w / 2 + 0.22, 1.2, 8.3), (w / 2 - 0.2, 1.2, 8.3)], None), ([(0, -0.24, 7.0), (0, -0.24, 9.0), (0, 0.6, 10.0)], (0, -0.32, 7.9)), ([(-w / 2 + 0.7, 2.2, H), (-w / 2 + 0.7, 2.2, 15.0), (-w / 2 + 1.5, 2.6, 16.2), (-0.7, 3.1, 16.2)], None)], 0.13)
    for k in range(3): a = TAU * k / 3 + 0.5; b.pipe(M, [(math.cos(a) * 2.1, 3.3 + math.sin(a) * 2.1, H + 0.2), (math.cos(a) * 1.75, 3.3 + math.sin(a) * 1.75, H + 1.15)], 0.13, n=6)
    b.pipe(M, [(math.cos(TAU * k / 28) * 1.78, 3.3 + math.sin(TAU * k / 28) * 1.78, H + 1.15) for k in range(29)], 0.12, n=6)
    b.cyl(wood("#a87a45", "#dcb67c", 0.3), (0, 3.3, 16.1), (0, 3.3, 16.95), 0.66, 0.74, n=20)


def lab_beaker(b, w=9.0, d=8.0):
    """A house of two floors that carries a measuring glass in a cradle of steel."""
    H = 7.4; M = steel_(); shell(b, w, d, H)
    door(b, 2.6, "#235f78")
    for x in (-2.6, 0.2): window(b, x, 1.05, 1.9, 2.4, x < 0)
    for x in (-2.9, 0.0, 2.9): window(b, x, 4.55, 1.35, 1.9, x > 0, False)
    b.box(M, (0, -0.10, 3.95), (w, 0.28, 0.26)); x0, y0 = -0.6, 4.0
    for z, r in ((8.3, 2.86), (11.9, 2.90)): b.pipe(M, [(x0 + math.cos(TAU * k / 32) * r, y0 + math.sin(TAU * k / 32) * r, z) for k in range(33)], 0.13, n=6)
    for k in range(6): a = TAU * k / 6 + 0.26; b.pipe(M, [(x0 + math.cos(a) * 3.3, y0 + math.sin(a) * 3.3, H + 0.2), (x0 + math.cos(a) * 2.95, y0 + math.sin(a) * 2.95, 12.1)], 0.12, n=6)
    pipes(b, [([(-4.0, -0.22, 0.6), (-4.0, -0.22, 6.6)], None), ([(4.1, -0.22, 7.0), (4.1, -0.22, 3.2), (4.1, 0.1, 3.2)], (4.1, -0.30, 5.4))])


def lab_cone(b, w=7.6, d=6.8):
    """A small one, with the flask that stands on every table."""
    H = 7.0; shell(b, w, d, H, "#4f4c58"); door(b, -2.2, "#7a5a24", 1.4, 2.5)
    window(b, 1.2, 1.05, 2.4, 2.4)
    for x in (-2.2, 0.4, 2.7): window(b, x, 4.35, 1.2, 1.8, x < 0, False)
    M = steel_(); b.cyl(M, (0.4, 3.4, H + 0.24), (0.4, 3.4, H + 0.42), 1.95, n=28); pipes(b, [([(3.4, -0.22, 0.5), (3.4, -0.22, 6.4)], None)])


def lab_gate(b, w=9.8, d=8.0):
    """Tall brick with a lattice of steel, and an old arch. The iron gate in the arch is a part of its own."""
    H = 13.2; M = steel_(); shell(b, w, d, H); K2 = concrete("#a59d92")
    A = [(2.0 + u, v) for u, v in arch(3.5, 5.0, 12)]; B = [(2.0 + u * 1.28, v * 1.10) for u, v in arch(3.5, 5.0, 12)]
    b.prism(brick("#a8644c", "#86493a", "#c9ae9a"), B, -0.16, 0.02); b.prism(plain("#0e121d", 0.9), A, -0.20, -0.10); b.box(K2, (2.0, -0.20, 5.32), (0.62, 0.34, 1.0))
    for s in (-1, 1): b.box(K2, (2.0 + s * 2.1, -0.16, 0.7), (0.9, 0.5, 1.4))
    window(b, -2.4, 1.15, 2.4, 2.7); frame(b, w, H, (-w / 2 + 0.17, -0.55, w / 2 - 0.17), (6.6, H - 0.16))
    for x in (-3.4, -1.7): window(b, x, 7.6, 1.15, 2.2, x < -2, False)
    for x in (1.0, 3.2): window(b, x, 7.6, 1.5, 3.0, x > 2)
    # the lattice at its corner carries a crane beam
    for (x0, z0), (x1, z1) in (((-w / 2, 6.8), (-0.6, 13.0)), ((-0.6, 6.8), (-w / 2, 13.0))): b.pipe(M, [(x0, -0.32, z0), (x1, -0.32, z1)], 0.09, n=5)
    b.box(M, (-w / 2 + 0.2, -1.4, 12.2), (0.34, 3.2, 0.42)); b.cyl(M, (-w / 2 + 0.2, -2.6, 12.0), (-w / 2 + 0.2, -2.6, 9.4), 0.03, n=5); b.pipe(M, [(-w / 2 + 0.2, -2.6, 9.4), (-w / 2 + 0.36, -2.6, 9.1), (-w / 2 + 0.2, -2.6, 8.85), (-w / 2 + 0.05, -2.6, 9.0)], 0.05, n=6)


def iron_gate(b):
    """Two leaves of old iron with points. Where air and water reach it, it rusts."""
    M = metal("#3a3d45", 0.6, 0.3); W, H = 3.3, 4.2; y = -0.30
    for z in (0.35, 2.0, 3.5): b.box(M, (0, y, z), (W, 0.10, 0.13))
    for i in range(11):
        x = -W / 2 + 0.06 + (W - 0.12) * i / 10; h = H - abs(x) * 0.42 - 0.15; b.cyl(M, (x, y, 0.12), (x, y, h), 0.050, n=6); b.cyl(M, (x, y, h), (x, y, h + 0.36), 0.095, 0.01, n=6)
    b.box(M, (0.42, y - 0.08, 2.0), (0.46, 0.14, 0.62)); b.cyl(plain("#0e121d", 0.8), (0.42, y - 0.14, 2.06), (0.42, y - 0.17, 2.06), 0.07, n=8)


def gold_stall(b):
    """Bars of gold under a warm lamp. The gold is as it is; its rows of atoms come out when somebody is near."""
    W_ = wood("#4a2f1c", "#7a5030", 0.3); C = (plain("#b9774e", 0.8), plain("#ead2ac", 0.8))
    for x in (-2.0, 2.0): [b.box(W_, (x, y, 1.75), (0.18, 0.18, 3.5)) for y in (-0.9, 0.9)]
    b.box(W_, (0, 0, 0.62), (3.9, 1.7, 1.2)); b.box(W_, (0, -0.05, 1.27), (4.2, 2.0, 0.12)); b.box(plain("#2c2a3a", 0.9), (0, -1.0, 0.98), (2.6, 0.06, 0.62)); b.box(W_, (0, 0.86, 2.3), (3.9, 0.08, 2.2))
    for i in range(8):
        x = -2.24 + 0.56 * i + 0.28; b.slab(C[i % 2], [(x - 0.28, -1.65), (x + 0.28, -1.65), (x + 0.28, 0.0), (x - 0.28, 0.0)], 3.30, 3.36) if 0 else b.face(C[i % 2], [(x - 0.28, -1.62, 3.05), (x + 0.28, -1.62, 3.05), (x + 0.28, 1.05, 4.05), (x - 0.28, 1.05, 4.05)], group="flat")
        b.prism(C[i % 2], [(x - 0.28, 3.05), (x - 0.28, 2.82), (x - 0.14, 2.70), (x + 0.14, 2.70), (x + 0.28, 2.82), (x + 0.28, 3.05)], -1.64, -1.60)
    G = metal("#ffc53a", 0.22, 0.05)
    for x0 in (-0.95, 0.75):
        for r, n in enumerate((4, 3, 2)):
            for i in range(n): b.prism(G, [(x0 + (i - (n - 1) / 2) * 0.40 + u, 1.34 + r * 0.19 + v) for u, v in ((-0.19, 0), (0.19, 0), (0.14, 0.18), (-0.14, 0.18))], -0.55, 0.35)
    b.cyl(steel_(), (0, -0.2, 3.4), (0, -0.2, 2.95), 0.02, n=5); b.cyl(steel_(), (0, -0.2, 2.66), (0, -0.2, 2.96), 0.34, 0.08, n=18); b.cyl(plain("#ffe2a8", 0.4, em=3), (0, -0.2, 2.62), (0, -0.2, 2.67), 0.24, n=14)


def round_pool(b, R=2.7):
    """Dark stones in a ring, with a step round them. The water is a thing of its own."""
    from parts import ring

    K2 = concrete("#6d6a70"); D = concrete("#5a5860")
    ring(b, D, (0, 0), R + 0.35, R + 0.95, 0, 0.17, 40); ring(b, D, (0, 0), R + 0.02, R + 0.50, 0, 0.46, 40)
    n = 16
    for i in range(n):
        a0, a1 = TAU * i / n + 0.008, TAU * (i + 1) / n - 0.008; P = [(math.cos(a0 + (a1 - a0) * k / 4) * r, math.sin(a0 + (a1 - a0) * k / 4) * r) for r, ks in ((R - 0.04, range(5)), (R + 0.62, range(4, -1, -1))) for k in ks]; b.slab(K2, P, 0.43, 0.60)


def candle_post(b):
    """One big candle in an iron stand, on a block of stone."""
    M = steel_(); b.box(concrete("#7d7980"), (0, 0, 0.45), (1.2, 1.2, 0.9)); b.box(concrete("#8f8a90"), (0, 0, 0.94), (1.4, 1.4, 0.14))
    b.cyl(M, (0, 0, 1.0), (0, 0, 1.08), 0.55, n=20); b.cyl(plain("#f1e3c6", 0.45), (0, 0, 1.06), (0, 0, 2.15), 0.30, 0.28, n=20); b.cyl(plain("#fff3d8", 0.4, em=0.5), (0, 0, 2.14), (0, 0, 2.20), 0.24, n=16); b.cyl(plain("#2a211c", 0.9), (0, 0, 2.18), (0, 0, 2.36), 0.025, n=5)
    for k, (x, r) in enumerate(((0.27, 0.07), (-0.24, 0.05), (0.05, 0.06))): b.cyl(plain("#f1e3c6", 0.45), (x, -math.sqrt(max(0, 0.0864 - x * x)) if x else -0.29, 1.5 + 0.1 * k), (x, -math.sqrt(max(0, 0.0864 - x * x)) if x else -0.29, 2.14), r, r * 0.8, n=6)


def iron_lamp(b):
    """A street lamp with four panes."""
    M = steel_(); b.cyl(M, (0, 0, 0), (0, 0, 0.5), 0.26, 0.18, n=12); b.cyl(M, (0, 0, 0.5), (0, 0, 4.5), 0.085, 0.065, n=8); b.cyl(M, (0, 0, 4.0), (0, 0, 4.12), 0.16, n=10)
    b.cyl(plain("#ffe0a0", 0.4, em=3), (0, 0, 4.55), (0, 0, 5.25), 0.20, 0.31, n=4); b.cyl(M, (0, 0, 5.25), (0, 0, 5.62), 0.42, 0.06, n=4); b.cyl(M, (0, 0, 4.48), (0, 0, 4.56), 0.24, n=4)


def mol_stand(b):
    """Three legs and a drum that carry the big molecule."""
    M = steel_(); b.cyl(concrete("#6d6a70"), (0, 0, 0), (0, 0, 0.42), 2.1, n=32); b.cyl(concrete("#5a5860"), (0, 0, 0.42), (0, 0, 0.70), 1.7, n=32)
    for k in range(3): a = TAU * k / 3 + 0.5; b.pipe(M, [(math.cos(a) * 1.35, math.sin(a) * 1.35, 0.7), (math.cos(a) * 0.28, math.sin(a) * 0.28, 3.3)], 0.11, n=6)
    b.cyl(M, (0, 0, 0.7), (0, 0, 3.9), 0.15, n=10); b.cyl(M, (0, 0, 3.2), (0, 0, 3.5), 0.36, n=14)


LABS = {
    "lab-gallery": (lab_gallery, "house", None), "lab-flask": (lab_flask, "house", None), "lab-beaker": (lab_beaker, "house", None), "lab-cone": (lab_cone, "house", None), "lab-gate": (lab_gate, "house", None),
    "iron-gate": (iron_gate, "thing", None), "gold-stall": (gold_stall, "thing", None), "round-pool": (round_pool, "thing", None), "candle-post": (candle_post, "thing", None), "iron-lamp": (iron_lamp, "thing", None), "mol-stand": (mol_stand, "thing", None),
}
