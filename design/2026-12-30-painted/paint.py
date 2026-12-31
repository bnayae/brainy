"""python paint.py AREA OUT   Puts the painted sheets back on the parts, along the straight lines they were pictured on (sheets.py), and writes the light model of an area (areas.py):
one file of points and triangles, in groups that share a picture, and a list of what is in it. A part is made once here and stands in the area as often as it is needed."""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import bpy, bmesh, numpy as np, kit as K, parts as P
from mathutils import Vector, Matrix
from mathutils.geometry import tessellate_polygon
from mathutils.bvhtree import BVHTree
from sheets import SHEETS
from areas import AREAS
bead_ = P.bead; P.bead = lambda b, m, c, r, *a: bead_(b, m, c, r, *((8, 5) if r < 1 else (30, 18)))                 # a painted orange needs few corners
THIN = {"sign-times": .06, "fruit-stand-1": .0, "fruit-stand-2": .0, "board-fractions": .1, "board-geometry": .1, "board-times": .04, "board-division": .045, "puzzle-board": .1, "depth-gauge": .1, "protractor": .07, "ruler-bench": .06, "hive": 0, "loop": 0, "cube": 0, "pyramid": 0, "tent-1": 0, "tent-2": 0}          # the tiles of the sign are in the painting
FLAT = {"sign-shapes": -.245, "shape-wall": -.24}                                  # the letters, and the inside of a frame: they are in the painting too
ISLE = []                                                                       # beside every face of the last part: the middle of the piece it belongs to
def flat(part, thin=None):
    """The part as plain faces, without the thin bars: those are in the painting. Gives (points, faces as point lists)."""
    fn, kind, _ = P.PARTS[part]; b = K.Build(part); fn(b); L = b.done(0, 1); big = kind == "house"; thin = thin if thin is not None else (.16 if big else .0)
    out = []; ISLE.clear()
    for o in L:
        m = o.data.materials[0].name if o.data.materials else ""
        if m.split(".")[0] in ("leaf", "clear", "shallow") or part == "puzzle-board" and m.startswith("bulb"): continue
        bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-4); bm.faces.ensure_lookup_table(); seen = set()
        for f in bm.faces:
            if f.index in seen: continue
            st = [f]; isle = []; seen.add(f.index)
            while st:
                g = st.pop(); isle.append(g)
                for e in g.edges:
                    for h in e.link_faces:
                        if h.index not in seen: seen.add(h.index); st.append(h)
            co = [v.co for g in isle for v in g.verts]; d = sorted(max(c[i] for c in co) - min(c[i] for c in co) for i in range(3))
            if part in SEEN:
                if small(part, m, d, co): continue
            elif thin and (d[1] < thin or d[2] < thin * 3): continue
            if part in FLAT and max(c.y for c in co) < FLAT[part] or part in ("protractor", "ruler-bench") and max(d) < .5: continue
            turn = part in SEEN and len(isle) > 3 and all(len(e.link_faces) > 1 for g in isle for e in g.edges) and (lambda M_: sum((g.calc_center_median() - M_).dot(g.normal) * g.calc_area() for g in isle) < -.02 * sum(g.calc_area() for g in isle))(sum(co, Vector()) / len(co))      # a solid that was made inside out
            out += [([v.co.copy() for v in (reversed(g.verts) if turn else g.verts)], -g.normal if turn else g.normal.copy(), m) for g in isle]; ISLE.extend([(sum(co, Vector()) / len(co))] * len(isle))
        bm.free()
    for o in L: bpy.data.objects.remove(o)
    return out, big
class Sheet:
    def __init__(s, name):
        s.name = name; s.w, s.size, tilt, s.h, _ = SHEETS[name]; a = math.radians(tilt); s.d = Vector((0, -math.cos(a), math.sin(a))); s.up = Vector((0, math.sin(a), math.cos(a))); s.H = s.w * s.size[1] / s.size[0]
    def uv(s, p): q = p - Vector((0, 0, s.h)); return .5 + q.x / s.w, .5 + q.dot(s.up) / s.H
# Parts that are pictured from as many sides as they need. Every face looks for the picture that saw it best; the turn of each picture is in sheets.py
SEEN = {f"canal-house-{i}" for i in (1, 2, 3, 4)} | {"half-house", "loose-bricks", "three-quarters", "last-quarter", "tower-slices", "crane-yellow", "bridge-quarters", "bridge-thirds", "pie-stall", "fill-tubes", "fraction-wall", "sign-broken", "pie-square", "deck-quarters", "deck-thirds", "warehouse-1", "warehouse-2", "warehouse-3", "falls-wall", "sign-crates", "bridge-iron", "deck-iron", "barge", "barrel", "crate", "hand-cart", "slate-17-5", "marble-stall", "dna-tower", "round-cell", "leaf-cell", "sign-grown", "microscope", "whale-ribs", "leaf-roof", "life-circle", "mushroom-1", "mushroom-2", "mushroom-3", "garden-house-1", "garden-house-2", "word-house-1", "word-house-2", "printing-press", "type-sign", "type-heap", "page-line-1", "page-line-2", "book-stall", "comma-bench", "wow-post", "brackets", "book-hall"} | {"globe", "departures", "stilt-house", "mud-house", "beam-house", "log-house", "ice-station", "balloon", "sledge", *(f"back-{k}" for k in ("jungle", "dune", "hill", "taiga", "ice")), *(f"lat-{d}" for d in (0, 15, 30, 45, 60, 75, 90)), *(f"lat-sign-{d}" for d in (0, 23, 66, 90))} | {f"word-{k}-{e}" for k in ("every", "word", "opens", "door", "new") for e in ("he", "en")} | {"element-house", "beaker-house", "tube-house", "still-house", "potion-house", "cauldron", "water-statue", "methane-statue", "co2-bench", "atom-table", "mixer", "tube-sign", "goggles-post", "glass-way", *(f"ph-{n}" for n in range(15)), *(f"ph-stand-{k}" for k in ("lemon", "tomato", "water", "egg", "soap")), *(f"crystals-{i}" for i in (1, 2, 3))}
LAB = {"lab-gallery": 8.0, "lab-flask": 6.6, "lab-beaker": 8.0, "lab-cone": 6.8, "lab-gate": 8.0}      # how deep each of them is
SEEN |= {*LAB, "sign-neon", "element-house", "iron-gate", "gold-stall", "round-pool", "candle-post", "iron-lamp", "mol-stand"}
LAB_TOP = {"lab-gallery": 12.4, "lab-flask": 9.4, "lab-beaker": 7.4, "lab-cone": 7.0, "lab-gate": 13.2}
def small(part, m, d, co):
    """What stays only in the painting, for the parts above. d: the three sizes of the piece, from small to large."""
    if m.startswith("bulb"): return True
    if part.startswith("canal") or part == "half-house": return m.startswith("metal") and d[2] < .62 or 1e-3 < d[0] < .10 and d[2] < 3.2 or d[1] < .13 or m.startswith("wood") and d[1] < .16 and d[2] < 9 and part == "half-house" and d[0] > .1
    if part in ("three-quarters", "last-quarter", "tower-slices"): return d[2] < .62 or part == "tower-slices" and d[1] < .13 or part != "tower-slices" and 1e-3 < d[0] < .06 and d[2] < 3
    if part.startswith("warehouse") and 1e-3 < d[0] < .5 and d[2] < 4 and min(abs(v.x) for v in co) > {"1": 6, "2": 5, "3": 7}[part[-1]] - .40: return True      # a window frame on the side of a house, that would stick out beside its neighbour
    if part.startswith("warehouse"): return m.startswith("metal") and d[2] < 13.6 and d[1] < .14 or 1e-3 < d[0] < .10 and d[2] < 3.6 or d[1] < .12 or d[2] < .5
    if part.startswith("lat-sign"): return min(v.y for v in co) < -.165
    if part.startswith("lat-"): return min(v.z for v in co) > .051 or max(v.z for v in co) - min(v.z for v in co) > .02
    if part == "globe": return False
    if part == "departures": return d[2] < 1.2 or min(v.y for v in co) < -.13 and d[2] < 2
    if part == "stilt-house": return d[2] < .8 or m.startswith("wood") and d[1] < .11 and d[2] < 2.95 and min(v.y for v in co) > 1
    if part in ("mud-house", "beam-house", "log-house"): return d[2] < .75 or m.startswith("leaf")
    if part == "ice-station": return d[2] < .55
    if part in LAB: return d[2] < .55 or d[1] < .10 and min(v.y for v in co) > -.30 and max(v.z for v in co) < LAB_TOP[part] or m.startswith("metal") and d[2] < 1.7 and 1e-3 < d[0] < .09
    if part == "element-house": return d[0] < .07 and d[2] < 2.4 or d[2] < .5
    if part == "sign-neon": return d[2] < .3
    if part == "gold-stall": return d[2] < .36
    if part in ("iron-gate", "candle-post"): return d[2] < .2
    if part.startswith("word-house"): return d[1] < .13 or d[2] < .5 or m.startswith("metal") and d[2] < 2 or 1e-3 < d[0] < .10 and d[2] < 2.2
    if part.startswith("page-line"): return min(v.y for v in co) < -10 or d[2] < .3 or d[1] < .06 and d[2] < 3 or abs(max(v.z for v in co) - min(v.z for v in co)) < 1.6
    if part.startswith("word-"): return d[2] < 1.1 or min(v.y for v in co) < -.13
    if part == "type-sign": return max(v.y for v in co) < .3 and min(v.y for v in co) > .15 or d[2] < .3
    if part == "type-heap": return d[2] < .3
    if part == "printing-press": return d[2] < .5
    if part == "book-stall": return m.startswith("plain") and d[2] < .42 and d[1] < .30
    if part == "book-hall": return d[2] < .6 or m.startswith("led") or m.startswith("plain") and d[0] < .04 and d[2] < .5
    if part.startswith("garden"): return d[1] < .13 or d[2] < .7
    if part == "sign-grown": return d[2] < .30 or min(v.y for v in co) < -.08
    if part in ("round-cell", "leaf-cell"): return d[2] < .30
    if part == "dna-tower": return False
    if part.startswith("mushroom"): return d[2] < .8
    if part == "life-circle": return max(v.z for v in co) > .0305
    if part == "falls-wall": return d[2] < .5
    if part == "bridge-iron": return m.startswith("tiles") or d[2] < .22
    if part == "sign-broken": return max(v.y for v in co) < -.135 or min(v.y for v in co) > .155
    if part.startswith("bridge"): return m.startswith("metal") and d[2] < .1 or 3.5 < d[2] < 4 and d[1] < .4       # the planks are a part of their own, or the rail would be painted on them
    return False
SLICE = [(0, 0, 0), (.75, -.1, .07), (-.55, 0, -.10), (.35, -.1, .06)]
def also(part, c, n):
    """The same face, moved to where a picture did see one just like it: behind a house is its front again. Words and numbers stay readable."""
    turn = lambda v, a, x=0, y=0: Vector(((v.x - x) * math.cos(a) - (v.y - y) * math.sin(a) + x, (v.x - x) * math.sin(a) + (v.y - y) * math.cos(a) + y, v.z)); m = sum(c, Vector()) / len(c)
    if part.startswith("canal"): return [turn(v, math.pi, 0, 4.75) for v in c], Vector((-n.x, -n.y, n.z))
    if part.startswith("warehouse"):                                            # the small store has the side of the one next to it, a floor lower
        up = 3.5 if part == "warehouse-2" and m.z > 10.8 and abs(n.y) < .5 else 0; far = n.y > .5 or n.x < -.2; return [Vector((-v.x, 13 - v.y, v.z + up)) if far else Vector((v.x, v.y, v.z + up)) for v in c], Vector((-n.x, -n.y, n.z)) if far else n
    if part == "last-quarter": return [turn(v, math.pi, 0, 3.6) for v in c], Vector((-n.x, -n.y, n.z))
    if part == "three-quarters" and n.y > .5: x = 2.6 if m.x > 0 else -2.6; return [Vector((2 * x - v.x, 7.2 - v.y, v.z)) for v in c], Vector((-n.x, -n.y, n.z))
    if part == "tower-slices" and m.z > 5.7: i = max(0, min(3, int((m.z - 5.5) / 5.1))); x, y = SLICE[i][0], 4 + SLICE[i][1]; k = round((math.atan2(n.x, -n.y) - SLICE[i][2]) / (math.pi / 2)); return [turn(v, -k * math.pi / 2, x, y) for v in c], turn(n, -k * math.pi / 2)
    if part in ("stilt-house", "beam-house", "log-house", "mud-house"):         # one side is the other in a mirror, and a plain back is that side again
        d = {"stilt-house": 7.5, "beam-house": 8.0, "log-house": 7.6, "mud-house": 8.0}[part]
        if n.x > .3 and part != "mud-house": return [Vector((-v.x, v.y, v.z)) for v in c], Vector((-n.x, n.y, n.z))
        return ([Vector((-v.x, d - v.y, v.z)) for v in c], Vector((-n.x, -n.y, n.z))) if n.y > .3 and part != "mud-house" else None
    if part == "ice-station": return ([Vector((-v.x, v.y, v.z)) for v in c], Vector((-n.x, n.y, n.z))) if n.x > .3 else None
    if part == "balloon" and n.y > .1: return [turn(v, math.pi) for v in c], Vector((-n.x, -n.y, n.z))
    if part.startswith("lat-sign") and n.y > .5: return [Vector((-v.x, -.24 - v.y, v.z)) for v in c], Vector((n.x, -n.y, n.z))
    if part.startswith(("back-", "lat-")) or part in ("globe", "departures", "balloon", "sledge", "mud-house"): return None
    if part in LAB or part == "element-house":                                  # the side that is pictured is on the left. The other one is its mirror, and behind it is that side again
        if n.x > .5: return [Vector((-v.x, v.y, v.z)) for v in c], Vector((-n.x, n.y, n.z))
        if n.y > .5 and part in LAB and m.y > LAB[part] - .2: w = max(abs(v.x) for v in c); return [Vector((-w, (v.x + w) / (2 * w) * (LAB[part] - .1) + .05, v.z)) for v in c], Vector((-1, 0, 0))
        if n.y > .5 and part == "element-house" and m.y > 6: q = math.floor((m.x + 12.06) / 5.36) * 5.36 - 12.06; return [Vector((-12.06, .5 + v.x - q, min(v.z, 14.5))) for v in c], Vector((-1, 0, 0))
        return None
    if part == "round-pool" and abs(n.z) < .7: a = math.atan2(m.x, -m.y); k = round(a / (math.pi / 4)); return [turn(v, -k * math.pi / 4) for v in c], turn(n, -k * math.pi / 4)      # a ring: the stones in front go all the way round
    if part in ("candle-post", "iron-lamp", "mol-stand") and abs(n.y) < .5 and abs(n.x) > .75: return [turn(v, -math.copysign(math.pi / 2, n.x)) for v in c], Vector((0, -1, n.z))
    if part in ("sign-neon", "iron-gate", "gold-stall", "round-pool"): return None
    if part.startswith("word-house"):
        if n.y > .5: return [Vector((-v.x, 9 - v.y, v.z)) for v in c], Vector((-n.x, -n.y, n.z))
        return ([Vector((-v.x, v.y, v.z)) for v in c], Vector((-n.x, n.y, n.z))) if n.x > .3 else None
    if part == "book-hall": return ([Vector((-v.x, v.y, v.z)) for v in c], Vector((-n.x, n.y, n.z))) if n.x > .3 else None
    if part.startswith("page-line"): return None if n.y < .3 else ([Vector((2 * (round((m.x + 10.8) / 2.7) * 2.7 - 10.8) - v.x, -v.y, v.z)) for v in c], Vector((-n.x, -n.y, n.z)))
    if part in ("printing-press", "type-sign", "type-heap", "book-stall", "comma-bench", "wow-post", "brackets") or part.startswith(("word-", "lat-")): return None
    if part.startswith("garden"):                                               # behind it is its front again, and its two sides are one another in a mirror
        d = 10 if part.endswith("1") else 11
        if n.y > .5: return [Vector((-v.x, d - v.y, v.z)) for v in c], Vector((-n.x, -n.y, n.z))
        if n.x > .5: return [Vector((-v.x, v.y, v.z)) for v in c], Vector((-n.x, n.y, n.z))
        return None
    if part.startswith("mushroom") and abs(n.z) < .8: k = round(math.atan2(n.x, -n.y) / (math.pi / 3)); return [turn(v, -k * math.pi / 3) for v in c], turn(n, -k * math.pi / 3)
    if part in ("dna-tower", "round-cell", "leaf-cell", "microscope", "whale-ribs", "leaf-roof", "life-circle"): return None
    if part == "crane-yellow" and abs(m.x) < 1.2 and m.z < 22.6: k = round(math.atan2(n.x, -n.y) / (math.pi / 2)); return [turn(v, -k * math.pi / 2) for v in c], turn(n, -k * math.pi / 2)
    if part in ("hand-cart", "crate") and abs(n.x) > .6 and (part == "crate" or m.z > .6):      # a crate is the same from its side
        x, y = (0, 0) if part == "crate" else (.02, 0) if m.z > 1.36 else (-.44, 0) if m.x < 0 else (.44, .02); return [turn(v, -math.copysign(math.pi / 2, n.x), x, y) for v in c], Vector((-abs(n.x) * n.y, -abs(n.x), n.z))
    if n.y > .3 and part != "half-house":                                     # inside half a house there are rooms, not its front
        mid = None                                                              # the middle of the plate, the glass or the stone that carries a number
        if part.startswith("bridge"): q = 4 if part.endswith("quarters") else 3; X = [max(-4.38, min(4.38, -4.8 + 9.6 * i / q)) for i in range(q + 1)]; x = min(X, key=lambda x: abs(x - m.x)); mid = x if max(abs(v.x - x) for v in c) < .56 and min(v.y for v in c) > -2.2 and any(abs(abs(v.y) - 1.8) < .25 for v in c) else None
        elif part == "fill-tubes": mid = round(m.x / 1.45) * 1.45
        elif part == "fraction-wall" and .2 < m.z < 3.9: k = (1, 2, 3, 4, 6)[max(0, min(4, int((m.z - .2) / .74)))]; w = 11.4 / k; mid = -5.7 + (math.floor((m.x + 5.7) / w) + .5) * w
        return [Vector((v.x if mid is None else 2 * mid - v.x, -v.y, v.z)) for v in c], Vector((n.x, -n.y, n.z))
    return None
def rim(part, c, n, mat):
    """The narrow edge of a number plate on a bridge: it takes the plain ring just inside it on the front, and no part of the number."""
    if part in ("pie-stall", "marble-stall") and abs(n.z) < .5 and max(v.z for v in c) > 2.4 and min(v.z for v in c) < .1: return [Vector((v.x, v.y, v.z * .7)) for v in c]      # a post of a stall ends behind the awning
    if part == "round-pool" and abs(n.z) < .6:                                  # a side of a stone: the two stones in the middle of the side view, again and again all the way round, without the ink of their edges
        m = sum(c, Vector()) / len(c); a = math.atan2(m.x, -m.y); k = math.floor(a / (math.pi / 4) + .5) * math.pi / 4; z0, z1 = (.43, .60) if m.z > .43 else (.17, .43) if m.z > .17 else (0, .17); r0 = 3.32 if m.z > .43 else 3.2 if m.z > .17 else 3.65
        def t(v): b = math.atan2(v.x, -v.y) - a; b = a - k + (b + math.pi) % math.tau - math.pi; return Vector((r0 * math.sin(b), -r0 * math.cos(b), z0 + (z1 - z0) * (.24 + .52 * max(0, min(1, (v.z - z0) / (z1 - z0))))))
        return [t(v) for v in c]
    if part not in ("bridge-quarters", "bridge-thirds"): return None
    q = 4 if part.endswith("quarters") else 3; m = sum(c, Vector()) / len(c)
    for i in range(q + 1) if abs(n.y) > .9 and 1.6 < abs(m.y) < 2 else ():        # the number itself, the same on its four sides, read the right way
        x = max(-4.38, min(4.38, -4.8 + 9.6 * i / q)); z = P.deck((x + 4.8) / 9.6, 1.15) + .74
        if max(math.hypot(v.x - x, v.z - z) for v in c) < .52: return [Vector((2 * x - v.x if n.y > 0 else v.x, -1.93, v.z)) for v in c]
    if any(x.name == mat for k, x in K._m.items() if k[1][:1] == ("#f1efe8",)) and n.y * m.y < .35 * abs(m.y): return [Vector((v.x, -abs(3.6 * math.copysign(1, m.y) - v.y), v.z)) for v in c]      # the white iron from inside is the same as from outside, where the painter saw it
    if abs(n.y) > .05: return None
    for i in range(q + 1):
        x = max(-4.38, min(4.38, -4.8 + 9.6 * i / q)); z = P.deck((x + 4.8) / 9.6, 1.15) + .74; R = [math.hypot(v.x - x, v.z - z) for v in c]
        if min(R) > .38 and max(R) < .52 and all(abs(abs(v.y) - 1.8) < .2 for v in c): k = .46 if max(R) > .45 else .39; return [Vector((x + (v.x - x) / r * (k - .03 * (abs(v.y) < abs(m.y))), -1.93, z + (v.z - z) / r * (k - .03 * (abs(v.y) < abs(m.y))))) for v, r in zip(c, R)]
    return None
def looked(part, S, at, F):
    """For every face the picture that shows it best: [points, normal, paint, points as pictured, normal there, which picture, was it seen]."""
    lean = lambda v, a: Vector((v.x, v.y * math.cos(a) - v.z * math.sin(a), v.y * math.sin(a) + v.z * math.cos(a))); turn = lambda v, a: Vector((v.x * math.cos(a) - v.y * math.sin(a), v.x * math.sin(a) + v.y * math.cos(a), v.z)); spin = lambda v, a: lean(turn(v, a[0]), a[1]) if isinstance(a, tuple) else turn(v, a); mean = lambda c: sum(c, Vector()) / len(c); T = []; L = []
    for q in at:
        P_, G = [], []
        for c, _, _ in F: G.append(list(range(len(P_), len(P_) + len(c)))); P_ += [spin(v, q[4]) for v in c]
        T.append(BVHTree.FromPolygons(P_, G))
    least = .5 if part.startswith("bridge") else .02 if part == "fill-tubes" else .12
    def takes(w, v):
        """The cloth of a balloon goes from one picture to the next only where one colour ends."""
        return part != "balloon" or v.z < 6.3 or w == (0 if abs(math.degrees(math.atan2(v.x, -v.y))) < 60 else 1)
    for c, n, m in F:
        if part == "fill-tubes" and abs(n.z) < .5 and abs(n.y) < .24: n = Vector((n.x, -.24 if n.y < .1 else .24, 0))      # a glass is round: its rim still shows in the picture
        best = (0, None); p = mean(c); probe = [p] + [p.lerp(v, .7) for v in c[:4]]
        for w, q in enumerate(at):
            f = spin(n, q[4]).dot(S.d)
            if f > least and takes(w, p) and not (part == "warehouse-2" and w and p.z > 10.8): k = f * (4 if isinstance(q[4], tuple) and part.startswith(("mushroom", "leaf-roof")) else 1) * sum(T[w].ray_cast(spin(v, q[4]) + S.d * .03, S.d)[0] is None for v in probe) / len(probe); best = max(best, (k, w), key=lambda b: b[0])
        if best[1] is None and m.startswith(("glass", "clear", "img")):             # a pane has no thickness and may look the other way
            for w, q in enumerate(at):
                f = -spin(n, q[4]).dot(S.d); f > least and T[w].ray_cast(spin(p, q[4]) + S.d * .03, S.d)[0] is None and f > best[0] and (best := (f, w))
            n = -n if best[1] is not None else n
        o = also(part, c, n) if best[0] < (.24 if part != "fill-tubes" else .01) else None; c2, n2 = (c, n) if not o else o
        if o: seen_ = lambda w, q: T[w].ray_cast(spin(mean(c2), q[4]) + S.d * .45, S.d)[0] is None; b2 = max([(spin(n2, q[4]).dot(S.d), w) for w, q in enumerate(at) if takes(w, mean(c2)) and seen_(w, q)] or [(0, None)], key=lambda b: b[0]); best = b2 if b2[0] > (.24 if part != "fill-tubes" else .05) else (0, None); c2, n2 = (c2, n2) if best[1] is not None else (c, n)
        r = rim(part, c, n, m)
        if r: L.append([c, n, m, [spin(v, at[0][4]) for v in r], spin(Vector((0, -1, 0)), at[0][4]), 0, True]); continue
        w = best[1] or 0; a = at[w][4]; L.append([c, n, m, [spin(v, a) for v in c2], spin(n2, a), w, best[1] is not None and best[0] > min(.05, least)])
    good = [q for q in L if q[6]]
    for q in L:
        if q[6]:
            if part == "fill-tubes" and abs(q[1].z) < .5: q[4] = Vector((0, -1, 0))
            continue
        p = mean(q[0]); size = max((v - p).length for v in q[0]); near = []
        if part == "departures" and size > 2: near = [g for g in good if g[2] == q[2] and max(v.x for v in g[0]) - min(v.x for v in g[0]) < 1]; size = 0      # the back of the board is plain, like its legs
        D = near or [g for g in good if g[2] == q[2]] or [g for g in good if g[2].split("|")[0][:5] == q[2][:5]] or good; g = min(D, key=lambda g: (mean(g[0]) - p).length + 3 * max(0, size - max((v - mean(g[0])).length for v in g[0])))
        U = [S.uv(v) for v in g[3]]; u0, u1, v0, v1 = min(u[0] for u in U), max(u[0] for u in U), min(u[1] for u in U), max(u[1] for u in U)
        if near: v1 = v0 + (v1 - v0) * .45                                      # higher up the leg goes behind the board
        if part.endswith("quarter") or part == "three-quarters" or part in ("sign-crates", "fraction-wall") and abs(q[1].y) < .5 or part.startswith("word-"): u1, v1 = u0 + (u1 - u0) * .2, v0 + (v1 - v0) * .2      # a corner of the wall, without its number
        if part.startswith("back-") or part in ("balloon", "globe", "mud-house") or part.startswith("warehouse") and q[2].startswith("wood"): u0, u1, v0, v1 = u0 * .65 + u1 * .35, u0 * .35 + u1 * .65, v0 * .65 + v1 * .35, v0 * .35 + v1 * .65      # the middle of the face, away from the edge of what was pictured
        mu, mv = (u0 + u1) / 2, (v0 + v1) / 2; ax = sorted(range(3), key=lambda i: abs(q[1][i]))[:2]; h, z = (ax[0], ax[1]) if ax[1] == 2 else (ax[1], ax[0]) if ax[0] == 2 else (0, 1); fit = lambda r, lo, hi: min(hi - (hi - lo) * .08, max(lo + (hi - lo) * .08, r))
        q[5] = g[5]; q[4] = Vector((0, -1, 0)) if q[1].z > .5 or abs(q[1].z) < .5 and part.startswith(("fill", "pie", "crane", "bridge", "loose")) else Vector((0, -.2, .1)) if q[1].z > -.5 else Vector((0, .5, -.5)); q.append([(fit(mu + (v[h] - p[h]) / S.w, u0, u1), fit(mv + (v[z] - p[z]) / S.H, v0, v1)) for v in q[0]])
    return L
def split(c, i, at):
    """A flat shape cut in two by the plane where coordinate i is `at`."""
    lo, hi = [], []
    for a, b in zip(c, c[1:] + c[:1]):
        (lo if a[i] <= at else hi).append(a)
        if (a[i] - at) * (b[i] - at) < 0: m = a.lerp(b, (at - a[i]) / (b[i] - a[i])); lo.append(m); hi.append(m)
    return [q for q in (lo, hi) if len(q) > 2]
def painted(part, sheet, front=None):
    """Points, uv, shade and triangles of a part in its own place. Faces that look at the painter carry the painting; the sides of a house borrow it round the corner; the rest is a darker edge of it."""
    S = Sheet(sheet); at = next(q for q in SHEETS[sheet][4] if q[0] == part); O = Vector(at[1:4]); k = at[5]; F, big = flat(part, THIN.get(part)); X = [v.x for c, _, _ in F for v in c]; x0, x1 = min(X), max(X); Y = [v.y for c, _, _ in F for v in c]; y0, y1 = min(Y), max(Y); pos, uv, sh, tri = [], [], [], []
    A = {}                                                                     # what an awning hides in the painting: the wall behind it takes its colour from just below
    for c, n, m in F if big else []:
        if m.startswith("awning"): b = A.setdefault(m, [9e9, -9e9, 9e9, -9e9]); b[0] = min(b[0], *(v.x for v in c)); b[1] = max(b[1], *(v.x for v in c)); b[2] = min(b[2], *(v.z for v in c)); b[3] = max(b[3], *(v.z for v in c))
    hid = lambda v: next((b for b in A.values() if b[0] - .1 < v.x < b[1] + .1 and b[2] < v.z < b[3] + .05), None)
    if A:                                                                       # cut the wall along the edges of the awnings, so each piece is hidden or not
        G = []
        for c, n, m in F:
            Q_ = [c]
            if not m.startswith("awning") and n.dot(S.d) > .5 and min(v.y for v in c) > -.2:
                for b in A.values():
                    for i, at_ in ((0, b[0] - .1), (0, b[1] + .1), (2, b[2]), (2, b[3] + .05)): Q_ = [p for q in Q_ for p in split(q, i, at_)]
            G += [(q, n, m) for q in Q_]
        F = G
    mid = lambda c: sum(c, Vector()) / len(c)
    for c, n, m in F:
        f = n.dot(S.d); c2 = c
        if big:
            if n.y > .5 or n.z > .7 and c[0].z > 6: continue                      # the back and the roof come below, plain and whole
            if abs(n.x) > .7 and max(v.y for v in c) - min(v.y for v in c) > 3: c2 = [Vector((x0 + .6 + (v.y - y0) if n.x < 0 else x1 - .6 - (v.y - y0), 0, v.z)) for v in c]; q = .62
            elif abs(n.x) > .7 and not m.startswith("awning"):                      # the side of a pillar or of a window: the wall beside it, folded round the corner
                e = min(v.y for v in c); b = hid(mid(c)) if e > -.2 else None; c2 = [Vector((v.x - math.copysign(.04 + min(v.y - e, .8) * .8, n.x), 0, 2 * b[2] - v.z - .06 if b and v.z > b[2] else v.z)) for v in c]; q = .62
            elif f > .5 and not m.startswith("awning") and min(v.y for v in c) > -.2 and hid(mid(c)): b = hid(mid(c)); c2 = [Vector((v.x, v.y, 2 * b[2] - v.z - .06)) for v in c]; q = .42      # as in a mirror, so no line is drawn out
            else: q = 1.0 if f > .5 else .80 if n.z > .5 else .42 if n.z < -.5 else .62
        else: q = 1.0 if f > .25 else .82 if f > -.05 else .55
        if big and max(v.y for v in c) < 2.6: c = [Vector((v.x, min(v.y, .5), v.z)) for v in c]     # shallow shops: a deep one would stretch the painting
        if part == "sign-times": c2 = [v + S.up * max(0, (2.72 - (O + v * k - Vector((0, 0, S.h))).dot(S.up) - S.h * S.up.z) / k) for v in c2]     # below this line another thing is painted
        i0 = len(pos)
        for v, u in zip(c, c2): pos.append(v * k); uv.append(S.uv(O + u * k)); sh.append(q)
        for i in range(1, len(c) - 1): tri.append((i0, i0 + i, i0 + i + 1))
    if big:                                                                     # a house is closed all round: behind it the front again, without its shops, and a roof on top
        x0, x1 = min(q for q in X if abs(q) < 99), max(X); W_ = [v for c, _, _ in F for v in c if v.y > -.3]; x0, x1, yb, top = min(v.x for v in W_), max(v.x for v in W_), y1, max(v.z for c, n, m in F for v in c if n.y < -.5 and v.y > -.6 and max(q.x for q in c) - min(q.x for q in c) > 5); g = 4.6 if part != "table-house" else 5.4; FH = 3.3 if part != "table-house" else 3.05
        def quad(P, T, q): i0 = len(pos); pos.extend(v * k for v in P); uv.extend(S.uv(O + t * k) for t in T); sh.extend([q] * 4); tri.extend([(i0, i0 + 1, i0 + 2), (i0, i0 + 2, i0 + 3)])
        V3 = lambda x, y, z: Vector((x, y, z)); e = .25
        quad([V3(x1, yb, g), V3(x0, yb, g), V3(x0, yb, top), V3(x1, yb, top)], [V3(x0 + e, 0, g), V3(x1 - e, 0, g), V3(x1 - e, 0, top), V3(x0 + e, 0, top)], .8)
        quad([V3(x1, yb, 0), V3(x0, yb, 0), V3(x0, yb, g), V3(x1, yb, g)], [V3(x0 + e, 0, g), V3(x1 - e, 0, g), V3(x1 - e, 0, g + FH), V3(x0 + e, 0, g + FH)], .7)      # one whole floor, a little taller
        r = V3((x0 + x1) / 2, 0, top - .15); quad([V3(x0, 0, top - .1), V3(x1, 0, top - .1), V3(x1, yb, top - .1), V3(x0, yb, top - .1)], [r] * 4, .6)
    return pos, uv, sh, tri

MIRROR = {"bridge-stone": lambda y: -abs(y), "boat": lambda y: -abs(y), "boat-blue": lambda y: -abs(y)}      # the far side is the near side again
STEP = math.pi * 7.5 / 2 / (math.pi * 7.5 + 32) * 44; STEP = math.pi / 2 / STEP                     # one window of the round house, as an angle
def fold(a, m): a = (a + m) % (4 * m); return a - m if a < 2 * m else 3 * m - a
def corners(new, old):
    """A triangle laid on another one, corner on corner: what is painted on one fits every triangle."""
    (ax, az), (bx, bz), (cx, cz) = new; D = (bx - ax) * (cz - az) - (cx - ax) * (bz - az)
    def f(v): u, w = ((v.x - ax) * (cz - az) - (cx - ax) * (v.z - az)) / D, ((bx - ax) * (v.z - az) - (v.x - ax) * (bz - az)) / D; return Vector((old[0][0] + (old[1][0] - old[0][0]) * u + (old[2][0] - old[0][0]) * w, v.y, old[0][1] + (old[1][1] - old[0][1]) * u + (old[2][1] - old[0][1]) * w))
    return f
WIDE = corners([(-1.9, 1.76), (1.9, .86), (.1, 2.36)], [(-1.8, 1.76), (1.8, .86), (.4, 2.76)])      # the statue with the wide angle was painted before its angle was opened
def facing(part, c, n):
    """Where on the sheet a face is painted, for a part that is met from more than one side: (points, normal, which of its pictures)."""
    m = sum(c, Vector()) / len(c)
    if part == "tram":                                                          # its side and its front are two pictures; the other side and the back are the same again
        if abs(n.y) > .7: return [Vector((v.x, 15.59 - v.y if n.y > 0 else v.y, v.z)) for v in c], Vector((n.x, -abs(n.y), n.z)), 1
        return [Vector((-v.y, -abs(v.x), v.z)) for v in c], Vector((-n.y, -abs(n.x), n.z)), 0
    turn = lambda q, a: Vector((q.x * math.cos(a) - q.y * math.sin(a), q.x * math.sin(a) + q.y * math.cos(a), q.z))
    if part.startswith("roof"):                                                 # its front, and its side; behind it is only the wall
        if abs(n.x) > .3 and abs(n.y) < .5: return [Vector((-v.y, 0, v.z)) for v in c], Vector((0, -1, 0)) if abs(n.x) > .3 else n, 1
        if n.y > .7 and part.startswith("roof-house"): w = max(abs(v.x) for v in c); return [Vector((-2.1 + v.x * min(1, 1.85 / max(w, .1)), 0, v.z)) for v in c], Vector((0, -1, 0)), 1
        return [Vector((v.x, -abs(v.y), v.z if m.y > -.05 or m.z > .3 or abs(n.z) < .7 else .05)) for v in c], Vector((n.x, -abs(n.y), n.z)), 0
    if part.startswith("tent"): k = round(math.atan2(m.x, -m.y) / (math.pi / 3)); return [turn(v, -k * math.pi / 3) for v in c], turn(n, -k * math.pi / 3), (0, 1, 2, 1, 2, 1)[k % 6]
    if part == "pyramid": k = round(math.atan2(m.x, -m.y) / (math.pi / 2)); return [turn(v, -k * math.pi / 2) for v in c], turn(n, -k * math.pi / 2), 0
    if part == "hive":                                                          # a tower that is round: three cells to each side of the middle are laid again and again, and the door only once
        a = math.atan2(m.x, -m.y); w = math.pi / 11; h = abs(a); k = int((h - w) // (2 * w)) if h > w else 0; h, g = (h - 2 * k * w, 1) if k % 2 == 0 else ((2 * k + 4) * w - h, -1); f = math.copysign(h, a)
        def t(v): r, b = math.hypot(v.x, v.y), math.atan2(v.x, -v.y); d = (b - a + math.pi) % (2 * math.pi) - math.pi; return Vector((r * math.sin(f + g * d), -r * math.cos(f + g * d), v.z))
        return [t(v) for v in c], Vector((0, -1, 0)), 0
    if part == "statue-3": return [WIDE(v) for v in c], Vector((n.x * .5, -max(.3, abs(n.y)), 0)), 0
    if part in ("loop", "cube", "compass", "kite-1", "kite-2") or part.startswith("statue"): return c, Vector((n.x * .5, -max(.3, abs(n.y)), 0)), 0
    if part in ("protractor", "art-wall", "shape-wall"): return [Vector((-v.x if n.y > .5 else v.x, v.y, v.z)) for v in c], Vector((0, -1, 0)), 0      # from behind it reads the right way too
    if part == "sign-shapes": i = max(0, min(7, round((7.2 - m.x) / 2.06))); return ([Vector((7.2 - i * 2.06 + (0 if i else .0), 0, 3.0 + math.sin(i * 1.15) * .45 - .62)) for v in c] if n.y > .5 and m.z > 1.7 else c), Vector((0, -1, 0)), 0
    if part == "ruler-bench" and n.y > .2: return [Vector((-v.x, -v.y, v.z)) for v in c], Vector((-n.x, -n.y, n.z)), 1
    if part in MIRROR and n.y > .2: return [Vector((v.x, MIRROR[part](v.y), v.z)) for v in c], Vector((n.x, -n.y, n.z)), 0
    if part == "fountain-ring" and math.hypot(m.x, m.y) > 4.6 and m.z < 1:      # the steps go round: what is painted in front is laid again and again
        a = math.atan2(m.x, -m.y); f = fold(a, math.pi / 4); s = 1 if abs(fold(a + .01, math.pi / 4) - f - .01) < .001 else -1
        def t(v): r, b = math.hypot(v.x, v.y), math.atan2(v.x, -v.y); d = (b - a + math.pi) % (2 * math.pi) - math.pi; return Vector((r * math.sin(f + s * d), -r * math.cos(f + s * d), v.z))
        k = Vector((math.sin(f), -math.cos(f), 0)); return [t(v) for v in c], k * (n.x * math.sin(a) - n.y * math.cos(a)) + Vector((0, 0, n.z)), 0
    if part == "fountain-ring": return c, Vector((n.x, -abs(n.y), n.z)), 0
    if part == "city-corner":                                                   # rolled out along the wall, and folded back before the painting runs out
        def t(v):
            r, s = (math.hypot(v.x, v.y), math.atan2(v.x, -v.y)) if v.y < 0 else (abs(v.x), math.copysign(math.pi / 2 + v.y / 7.5, v.x)); return Vector((r * math.sin(fold(s, 6 * STEP)), 0, v.z))
        return [t(v) for v in c], Vector((0, -1, 0)) if abs(n.z) < .7 else n, 0
    return c, n, 0
BACK = {"board-fractions": (.35, .22), "board-geometry": (-.35, -.2), "board-times": (1.4, .3), "board-division": (-.5, .2), "puzzle-board": (.45, .3), "depth-gauge": (.1, 1.3)}      # behind a sign there is only its colour
SLAB = (353 * 1350 / 1100 / 2700, 1 - (684 + 236 * 1350 / 1100) / 1520), (494 * 1350 / 1100 / 2700, 1 - (684 + 187 * 1350 / 1100) / 1520)      # in the painting of what moves
WHOLE = {"fountain-ring", "city-corner", "hive", "pyramid", "loop", "cube", "compass", "protractor", "art-wall", "shape-wall", "sign-shapes", "kite-1", "kite-2", "statue-1", "statue-2", "statue-3", "statue-stand-1", "statue-stand-2", "statue-stand-3", "tent-1", "tent-2", "roof-house-1", "roof-house-2", "roof-house-3", "roof-1", "roof-2", "roof-3"}      # facing() already sends every face of these to paint that was seen
def met(part, sheet):
    """As painted(), for a part that is met from every side. What the painter could not see (the far side of an orange, a crate behind another) borrows the paint of the nearest piece like it that was seen, so nothing is smeared."""
    S = Sheet(sheet); at = [q if q[5] else (*q[:5], 1) for q in SHEETS[sheet][4] if q[0] == part]; pos, uv, sh, tri = [], [], [], []; F, _ = flat(part, THIN.get(part)); I = list(ISLE); L = []
    mean = lambda c: sum(c, Vector()) / len(c)
    if part in SEEN: L = looked(part, S, at, F)
    for (c, n, m), o in zip(F, I) if part not in SEEN else ():
        if part == "city-corner" and (n.y > .7 or m.startswith("plain") and abs(n.z) > .7): continue
        c2, n2, w = facing(part, c, n)
        if n2.dot(S.d) < .05 and part not in WHOLE:      # a face that looks away: the same piece, turned to the painter
            i, j = mean(facing(part, [o], n)[0]), abs(n2.x) > .8; c2 = [Vector((v.x, 2 * i.y - v.y, v.z)) if not j else v for v in c2]; n2 = Vector((n2.x, -abs(n2.y), n2.z))
        L.append([c, n, m, c2, n2, w])
    if part not in WHOLE and part not in SEEN:
        T = {}
        for w in {q[5] for q in L}:                                                 # what hides what, in the picture itself
            P, G = [], []
            for c, n, m in F:
                v2, _, _ = facing(part, c, n) if part == "tram" else (c, n, 0); G.append(range(len(P), len(P) + len(c))); P += [v for v in v2]
            T[w] = BVHTree.FromPolygons(P, [list(q) for q in G])
        for q in L: p = mean(q[3]); q.append(q[4].dot(S.d) > .12 and T[q[5]].ray_cast(p + S.d * .03, S.d)[0] is None)
        good = [q for q in L if q[6]]
        for q in L:
            wood = part.startswith("fruit") and q[2].startswith("wood") and q[1].y > .3 and mean(q[0]).z > .7      # the backs of the crates: the front board of a crate, not the fruit that is painted before them
            if q[6] and not wood: continue
            p = mean(q[3]); D = [g for g in good if g[2] == q[2] and g[1].y < -.5 and .55 < mean(g[0]).z < 1.15 and mean(g[0]).y < -.3 and max(v.x for v in g[0]) - min(v.x for v in g[0]) > .8] if wood else [] or [g for g in good if g[2] == q[2] and g[5] == q[5]] or [g for g in good if g[5] == q[5]]
            if not D: continue
            size = lambda c: max((v - mean(c)).length for v in c); z = size(q[3])
            g = min(D, key=lambda g: (mean(g[3]) - p).length + 2.5 * (1 - g[4].dot(q[4])) + 5 * max(0, z - size(g[3]))); a, b = S.uv(Vector()), None
            U = [S.uv(v) for v in g[3]]; u0, u1, v0, v1 = min(u[0] for u in U), max(u[0] for u in U), min(u[1] for u in U), max(u[1] for u in U); mu, mv = (u0 + u1) / 2, (v0 + v1) / 2; Z = [S.uv(v) for v in q[3]]; cu, cv = S.uv(p); fit = lambda r, lo, hi: min(hi, max(lo, r))
            q.append([(fit(mu + u - cu, u0 + (u1 - u0) * .08, u1 - (u1 - u0) * .08), fit(mv + v - cv, v0 + (v1 - v0) * .08, v1 - (v1 - v0) * .08)) for u, v in Z]); q[4] = q[4] if q[4].dot(S.d) > -.05 else Vector((0, -.2, .1))
    for q in L:
        c, n, m, c2, n2, w = q[:6]; O, k = Vector(at[w][1:4]), at[w][5]; f = n2.dot(S.d) if part not in WHOLE or part in ("fountain-ring", "city-corner") else max(abs(n.y), abs(n.x) * .9, n.z) if part not in ("hive", "loop") else 1; l = 1.0 if f > .25 else .82 if f > -.05 else .55; k3 = at[0][5] if len(at[w]) < 7 else at[w][6]      # a smaller picture of the same thing doesn't make it smaller
        if part in BACK and n.y > -.5: x, z = BACK[part]; c2, l, q = [Vector((x, 0, z))] * len(c), .5 if n.y > .5 else .75, q[:7]
        if part == "boat" and sheet == "bank" and m.startswith("wood"): bay = lambda x: -2.1 + abs((x + 2.5 + .909) % 1.818 - .909); c2, l, q = [Vector((bay(v.x), v.y * .45, .42)) for v in c], 1.0, q[:7]      # the deck under the glass was not seen clearly: it is the open bow again and again
        if part == "quay" and S.d.z < .1 and n.z > .5 and m.startswith("concrete"): t = min(v.z for v in c); y0 = min(v.y for v in c); c2, l, q = [Vector((v.x, 0, t - .03 - (v.y - y0) * .36)) for v in c], 1.0, q[:7]      # the top of the wall was not pictured: it is the stone of its front edge
        if part == "sign-times" and n.y > .5: c2, l, q = [Vector((-v.x, v.y, v.z)) for v in c], .7, q[:7]      # from behind the words read the right way too
        if part == "sign-times": c2 = [v + S.up * max(0, (2.72 - (O + v * k - Vector((0, 0, S.h))).dot(S.up) - S.h * S.up.z) / k) for v in c2]     # below this line another thing is painted
        if part == "city-corner" and abs(n.z) > .7: c2, l = [Vector((v.x * .5, 0, 5.0)) for v in c2], .8 if n.z > 0 else .42
        if part == "bridge-stone" and (n.z > .5 or abs(n.x) > .8) and abs(mean(c).y) < 1.0 and n.z > -.1:      # the deck: the clean slabs from the middle of the painting, three across on every step
            y0, y1 = min(v.y for v in c), max(v.y for v in c); T_ = lambda v: v.x if n.z > .5 else v.z; t0, t1 = min(map(T_, c)), max(map(T_, c))
            (ua, va), (ub, vb) = SLAB
            for r in range(3):
                i0 = len(pos); a, b2 = y0 + (y1 - y0) * r / 3, y0 + (y1 - y0) * (r + 1) / 3; other = (c[0].x if n.z <= .5 else None); far = lambda t: min(c, key=lambda v: abs(T_(v) - t))
                for t, y in ((t0, a), (t1, a), (t1, b2), (t0, b2)):
                    v = far(t); pos.append(Vector((v.x, y, v.z)) * k3); g = (t - t0) / max(t1 - t0, 1e-6); h = (y - a) / (b2 - a); h = 1 - h if (r + round(mean(c).x * 2.1)) % 2 else h
                    uv.append((ua + (ub - ua) * h, va + (vb - va) * g)); sh.append(1.0 if n.z > .5 else .7)
                tri += [(i0, i0 + 1, i0 + 2), (i0, i0 + 2, i0 + 3)] if n.z > .5 or n.x < 0 else [(i0, i0 + 2, i0 + 1), (i0, i0 + 3, i0 + 2)]
            continue
        i0 = len(pos); base, one = S.uv(O), S.uv(Vector())
        for i, (v, u) in enumerate(zip(c, c2)): pos.append(v * k3); uv.append((base[0] + (q[7][i][0] - one[0]) * k, base[1] + (q[7][i][1] - one[1]) * k) if len(q) > 7 else S.uv(O + u * k)); sh.append(l)
        tri += [(i0, i0 + 1, i0 + 2)] if len(c) == 3 else [(i0, i0 + 1, i0 + 2), (i0, i0 + 2, i0 + 3)] if len(c) == 4 else [tuple(i0 + i for i in q3) for q3 in tessellate_polygon([c])]      # an arch is not to be filled
    if part == "city-corner":                                                   # the way in, with its small roof, is painted on one smooth sheet in front: on the many steps of the wall it would break
        O = Vector(at[0][1:4]); i0 = len(pos); m = 12
        for i in range(m + 1):
            for z in (0, 3.98): a = (2 * i / m - 1) * 3 * STEP; v = Vector((math.sin(a) * 7.57, -math.cos(a) * 7.57, z)); pos.append(v); uv.append(S.uv(O + v)); sh.append(1.0)
        for i in range(m): q = i0 + 2 * i; tri += [(q, q + 2, q + 3), (q, q + 3, q + 1)]
    return pos, uv, sh, tri
ROUND = {*SEEN, "sign-times", "fruit-stand-1", "fruit-stand-2", "lamp", "bench", "planter", "bin", "bollard", "tram", "bridge-stone", "boat", "boat-blue", "quay", "fountain-ring", "city-corner", "signpost", *BACK, *WHOLE, "ruler-bench", "kite-stall"}
if __name__ == "__main__":
    area, out = sys.argv[1:3]; K.reset(); blob = bytearray(); parts = []; total = 0
    def put(a, t): 
        while len(blob) % 4: blob.append(0)
        o = len(blob); b = np.asarray(a, t).tobytes(); blob.extend(b); return [o, len(b) // np.dtype(t).itemsize]
    for part, sheet, spots in AREAS[area]["parts"]:
        p, uv, sh, tri = (met if part in ROUND else painted)(part, sheet); P0 = np.array([(v.x, v.z, -v.y) for v in p], np.float32); U = np.array(uv, np.float32); S = np.array(sh, np.float32); key = {}; idx = np.empty(len(P0), int); keep = []      # y is up in the game
        for i, r in enumerate(np.round(np.column_stack([P0 * 500, U * 4000, S * 50])).astype(int)): idx[i] = key.setdefault(tuple(r), len(key)); len(key) > len(keep) and keep.append(i)
        T_ = idx[np.array(tri)]; T_ = T_[(T_[:, 0] != T_[:, 1]) & (T_[:, 1] != T_[:, 2]) & (T_[:, 0] != T_[:, 2])]; n = len(keep)
        parts.append(dict(name=part, sheet=sheet, spots=[(x, z, -y, a, k / 1) for x, y, z, a, k in spots], scale=[1] * len(spots), P=put(P0[keep], "f4"), U=put(U[keep], "f4"), S=put(np.round(S[keep] * 255), "u1"), I=put(T_.reshape(-1), "u4" if n > 65535 else "u2"), wide=n > 65535, points=n, triangles=len(T_))); total += len(T_) * len(spots); print("part", part, n, len(T_), flush=True)
    os.makedirs(out, exist_ok=True); open(out + "/area.bin", "wb").write(blob); 
    try: from labs import GLASS_AT
    except ImportError: GLASS_AT = {}
    hue = lambda c: [round((int(c[i:i + 2], 16) / 255) ** 1.0, 3) for i in (1, 3, 5)]; glass = [[k_, *(round(q, 3) for q in (x + gx * math.cos(t) - gy * math.sin(t), z + gz, -(y + gx * math.sin(t) + gy * math.cos(t)))), r, h, hue(c), f] for n, _, L in AREAS[area]["parts"] for x, y, z, t, k in L for k_, gx, gy, gz, r, h, c, f in GLASS_AT.get(n, ())]
    json.dump(dict(parts=parts, area=area, glass=glass), open(out + "/area.json", "w")); print("all", total, len(blob) // 1024, "KB")
