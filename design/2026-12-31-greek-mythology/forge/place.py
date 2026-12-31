"""The forge of Hephaestus in numbers: what stands where, what is painted on which sheet, and the light.

Here x goes right, y goes up and z comes towards us, as in the app. A turn of 0 looks at us.
"""
import math

PI, Q = math.pi, math.pi / 2
FURNACE, AIM = (-3.7, 0.0), 0.95
ahead = lambda far, aside=0.0: (
    FURNACE[0] + far * math.sin(AIM) + aside * math.cos(AIM),
    FURNACE[1] + far * math.cos(AIM) - aside * math.sin(AIM),
)
TALOS = (2.0, -17.0)
BENCH = (-0.9, 10.2, 0.06)
RING = [s * math.radians(a) for a in (52, 82, 112, 142) for s in (1, -1)]
LEFT, RIGHT = (13.4, 5.2, -3.0, -11.2), (12.8, 4.3, -4.2, -12.7)
between = lambda z: [((a + b) / 2) for a, b in zip(z, z[1:])]

# Each part, and where it stands: x, height, z, turn
SPOTS = {
    "cave-left": [(0, 0, 0, 0)],
    "cave-right": [(0, 0, 0, 0)],
    "cave-roof": [(0, 0, 0, 0)],
    "cave-back": [(0, 0, 0, 0)],
    "cave-front": [(0, 0, 0, 0)],
    "greek-column": [(-8.5, 0, z, 0) for z in LEFT] + [(8.5, 0, z, 0) for z in RIGHT],
    "greek-beam": [(-8.5, 9.4, z, Q) for z in between(LEFT)] + [(8.5, 9.4, z, Q) for z in between(RIGHT)],
    "balustrade": [(-12.5, 0, z, Q) for z in (10.7, 6.7, 2.7, -3.3, -7.3, -11.3)],
    "forge-furnace": [(FURNACE[0], 0, FURNACE[1], AIM)],
    "casting-channel": [(ahead(3.5)[0], 0, ahead(3.5)[1], AIM)],
    "casting-mould": [(ahead(7.15)[0], 0, ahead(7.15)[1], AIM)],
    "bellows-stand": [(FURNACE[0] + 3.95 * math.sin(AIM + a), 0, FURNACE[1] + 3.95 * math.cos(AIM + a), AIM + a) for a in RING],
    "bellows": [(FURNACE[0] + 3.95 * math.sin(AIM + a), 0.32, FURNACE[1] + 3.95 * math.cos(AIM + a), AIM + a) for a in RING],
    "work-bench": [(BENCH[0], 0, BENCH[1], BENCH[2])],
    "metal-shelf": [(6.75, 0, 5.4, -Q)],
    "wheeled-table": [(4.5, 0, 1.2, 0.4), (3.6, 0, -2.6, 1.2)],
    # Its block is let into the floor, so that its top is where a hand is when the arm hangs down
    "anvil": [(2.0, -0.2, 7.4, 0.66)],
    "clay-jars": [(9.6, 0, -0.6, -1.0), (-9.6, 0, 0.9, 0.7)],
    "scaffold": [(-4.4, 0, -16.4, 0.12), (8.0, 0, -17.4, -0.12)],
    "lifting-crane": [(-3.4, 0, -11.6, 0.35)],
    "cave-lamp": [(-6.6, 0, 11.4, 0), (6.4, 0, 9.6, 0), (6.2, 0, -7.4, 0)],
    "talos-seat": [(TALOS[0], 0, TALOS[1], 0)],
    "talos-body": [(TALOS[0], 0, TALOS[1], 0)],
}
PLATES = ("foot", "shin", "thigh", "belly", "shoulder", "upper", "fore", "face")
# What the game moves, adds or takes away. It stays apart in the file, around its own middle
LIVE = {
    "talos-arm": (TALOS[0], 0, TALOS[1], 0),
    **{f"talos-plate-{k}": (TALOS[0], 0, TALOS[1], 0) for k in PLATES},
    **{f"talos-frame-{k}": (TALOS[0], 0, TALOS[1], 0) for k in PLATES},
    "bellows": None,
    "wheeled-table": None,
    "scale-post": None,
    "scale-beam": None,
    "scale-pan": None,
    "bar-copper": None,
    "bar-tin": None,
    "bar-bronze": None,
    "bar-gold": None,
    "smith-hammer": None,
    "smith-tongs": None,
}
T = -Q
# Pictures of the parts, straight on, with no perspective, to be painted. A sheet: how wide it is in metres, the size of
# its picture, and each part on it: x and height of its foot there, its turn, how much of it is from above (0 or 1), its size
F, R, L_, B = 0, -Q, Q, PI
_bronze = ["talos-body", "talos-arm", *(f"talos-plate-{k}" for k in PLATES)]
_frame = [f"talos-frame-{k}" for k in PLATES]
SHEETS = {
    "talos": (44.0, (1920, 1080), [
        *((n, -17.0, 0.4, 0, 0, 1) for n in _bronze),
        *((n, -9.9, 0.4, Q, 0, 1) for n in _bronze if n not in ("talos-body", "talos-arm")),
        *((n, 3.7, 0.4, -Q, 0, 1) for n in ("talos-body", "talos-arm")),
        *((n, 10.3, 0.4, 0, 0, 1) for n in _frame),
        *((n, 13.9, 0.4, Q, 0, 1) for n in _frame),
        ("lifting-crane", -19.6, 14.6, 0, 0, 0.74),
        ("greek-beam", -9.0, 21.6, 0, 1, 1),
        ("greek-beam", -9.0, 18.6, 0, 0, 1),
        ("talos-seat", 1.4, 15.4, 0, 0, 1),
        ("talos-seat", 8.4, 15.4, Q, 0, 1),
        ("talos-seat", 16.0, 18.6, 0, 1, 1),
    ]),
    "cave": (47.0, (1920, 1440), [
        ("cave-right", 0.75, 0.3, Q, 0, 1),
        ("cave-left", -0.75, 12.1, -Q, 0, 1),
        ("cave-back", -9.0, 23.9, 0, 0, 0.7),
    ]),
    "hearth": (17.2, (1920, 1440), [
        ("forge-furnace", -5.5, 0.2, 0, 0, 1),
        ("forge-furnace", 0.8, 0.2, Q, 0, 1),
        ("greek-column", 6.6, 0.2, 0, 0, 1),
        ("casting-channel", -7.6, 7.4, 0, 1, 1),
        ("casting-channel", -6.0, 5.6, Q, 0, 1),
        ("casting-mould", -5.0, 8.6, 0, 1, 1),
        ("casting-mould", -5.0, 10.4, 0, 0, 1),
        ("bellows", -2.6, 8.6, 0, 1, 1.35),
        ("bellows", -1.9, 6.4, 0, 0, 1.35),
        ("bellows", 0.9, 6.4, Q, 0, 1.35),
        ("bellows-stand", -0.6, 8.0, 0, 0, 1.35),
        ("bellows-stand", 1.4, 8.0, Q, 0, 1.35),
        ("balustrade", -5.9, 11.7, 0, 0, 1),
        ("cave-lamp", 2.0, 10.6, 0, 0, 1.1),
        ("clay-jars", 3.6, 10.6, 0, 0, 1.1),
        ("greek-column", 0.0, 11.4, 0, 1, 0.8),
    ]),
    "shop": (13.4, (1920, 1440), [
        ("metal-shelf", -3.7, 0.2, 0, 0, 1),
        ("metal-shelf", 0.2, 0.2, Q, 0, 1),
        ("metal-shelf", -3.7, 5.4, 0, 1, 1),
        ("work-bench", 4.0, 0.2, 0, 0, 1),
        ("work-bench", 4.0, 2.6, 0, 1, 1),
        ("anvil", -5.6, 6.6, 0, 0, 1.1),
        ("anvil", -5.6, 8.8, 0, 1, 1.1),
        ("wheeled-table", -3.4, 6.6, 0, 0, 1.2),
        ("wheeled-table", -3.4, 9.0, 0, 1, 1.2),
        ("scale-post", -1.4, 6.6, 0, 0, 1.5),
        ("scale-beam", 0.6, 9.4, 0, 0, 1.5),
        ("scale-pan", 0.9, 8.3, 0, 0, 1.6),
        ("scale-pan", 1.2, 5.4, 0, 1, 1.4),
        ("smith-tongs", 3.0, 8.9, 0, 1, 1.9),
        *(((f"bar-{k}"), 2.5 + 1.3 * i, 4.6, 0, 1, 2.4) for i, k in enumerate(("copper", "tin", "bronze"))),
        *(((f"bar-{k}"), 2.5 + 1.3 * i, 5.2, 0, 0, 2.4) for i, k in enumerate(("copper", "tin", "bronze"))),
        *(((f"bar-{k}"), 2.2 + 0.75 * i, 5.8, Q, 0, 2.4) for i, k in enumerate(("copper", "tin", "bronze"))),
        ("scaffold", 5.85, 5.9, 0, 0, 0.42),
        ("scaffold", 4.6, 5.9, Q, 0, 0.42),
    ]),
}
# Bare rock is rock: these take their paint from a wall that is already on a sheet
BORROW = {
    "cave-roof": ("cave", [("cave-roof", 0.75, 6.2, "roof", 0, 0.98), ("cave-roof", 0.75, 0.3, Q, 0, 1), ("cave-roof", -0.75, 0.3, -Q, 0, 1)]),
    "cave-front": ("cave", [("cave-front", 9.0, 0.3, PI, 0, 0.7)]),
}
EYE = dict(at=(2.0, 2.6, 14.0), yaw=math.radians(15), pitch=math.radians(2.6), fov=55)
