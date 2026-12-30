"""python paint.py OUT   Puts the painted sheets back on the parts, along the straight lines they were pictured on (sheets.py), and writes the light model of the street:
one file of points and triangles, in groups that share a picture, and a list of what is in it. A part is made once here and stands in the street as often as it is needed."""
import sys, os, json, math
HERE = os.path.dirname(os.path.abspath(__file__)); CITY = os.environ.get("CITY", HERE + "/../2026-12-29-first-screens/city"); sys.path[:0] = [CITY, HERE, HERE + "/../../packages/world/model"]; os.chdir(CITY)
import bpy, bmesh, numpy as np, kit as K, parts as P
from mathutils import Vector, Matrix
from sheets import SHEETS
bead_ = P.bead; P.bead = lambda b, m, c, r, *a: bead_(b, m, c, r, 8, 5)                 # a painted orange needs few corners
THIN = {"sign-times": .06, "fruit-stand-1": .0, "fruit-stand-2": .0}          # the tiles of the sign are in the painting
def flat(part, thin=None):
    """The part as plain faces, without the thin bars: those are in the painting. Gives (points, faces as point lists)."""
    fn, kind, _ = P.PARTS[part]; b = K.Build(part); fn(b); L = b.done(0, 1); big = kind == "house"; thin = thin if thin is not None else (.16 if big else .0)
    out = []
    for o in L:
        m = o.data.materials[0].name if o.data.materials else ""
        if m.split(".")[0] in ("leaf", "clear"): continue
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
            if thin and (d[1] < thin or d[2] < thin * 3): continue
            out += [([v.co.copy() for v in g.verts], g.normal.copy(), m) for g in isle]
        bm.free()
    for o in L: bpy.data.objects.remove(o)
    return out, big
class Sheet:
    def __init__(s, name):
        s.name = name; s.w, s.size, tilt, s.h, _ = SHEETS[name]; a = math.radians(tilt); s.d = Vector((0, -math.cos(a), math.sin(a))); s.up = Vector((0, math.sin(a), math.cos(a))); s.H = s.w * s.size[1] / s.size[0]
    def uv(s, p): q = p - Vector((0, 0, s.h)); return .5 + q.x / s.w, .5 + q.dot(s.up) / s.H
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
            if f < -.5 or n.z > .7 and c[0].z > 6: continue                       # what nobody in the square can see
            if abs(n.x) > .7 and max(v.y for v in c) - min(v.y for v in c) > 3: c2 = [Vector((x0 + .6 + (v.y - y0) if n.x < 0 else x1 - .6 - (v.y - y0), 0, v.z)) for v in c]; q = .62
            elif f > .5 and not m.startswith("awning") and min(v.y for v in c) > -.2 and hid(mid(c)): c2 = [Vector((v.x, v.y, hid(mid(c))[2] - .10)) for v in c]; q = .42
            else: q = 1.0 if f > .5 else .80 if n.z > .5 else .42 if n.z < -.5 else .62
        else: q = 1.0 if f > .25 else .82 if f > -.05 else .55
        if big and max(v.y for v in c) < 2.6: c = [Vector((v.x, min(v.y, .5), v.z)) for v in c]     # shallow shops: a deep one would stretch the painting
        if part == "sign-times": c2 = [v + S.up * max(0, (2.72 - (O + v * k - Vector((0, 0, S.h))).dot(S.up) - S.h * S.up.z) / k) for v in c2]     # below this line another thing is painted
        i0 = len(pos)
        for v, u in zip(c, c2): pos.append(v * k); uv.append(S.uv(O + u * k)); sh.append(q)
        for i in range(1, len(c) - 1): tri.append((i0, i0 + i, i0 + i + 1))
    return pos, uv, sh, tri

# where everything stands: (part, sheet, [x, y, z, turn, size], ...). The front of a part looks to -y.
Q = math.pi / 2
STREET = [
    ("table-house", "table", [(0, 27, 0, 0, 1)]),
    ("count-house-24", "left", [(-15.5, -7.2, 0, Q, 1)]), ("count-house-12", "left", [(-15.5, 6.4, 0, Q, 1), (15.5, -25.8, 0, -Q, 1)]), ("count-house-18", "far", [(-15.5, 20.4, 0, Q, 1), (-6.4, -30, 0, math.pi, 1)]),
    ("count-house-28", "right", [(15.5, -9.0, 0, -Q, 1)]), ("count-house-20", "right", [(15.5, 5.4, 0, -Q, 1), (8.9, -30, 0, math.pi, 1)]), ("count-house-16", "far", [(15.5, 17.2, 0, -Q, 1), (-15.5, -22.6, 0, Q, 1)]),
    ("sign-times", "things", [(-9.6, 12.6, 0, .55, .72)]), ("fruit-stand-1", "things", [(9.4, -1.2, 0, -.62, 1)]), ("fruit-stand-2", "things", [(10.6, 6.2, 0, -.72, 1)]),
    ("lamp", "things", [(-9.2, -3.2, 0, 0, 1), (9.0, 8.6, 0, 0, 1), (-9.0, 18.6, 0, 0, 1), (9.0, 20.6, 0, 0, 1)]),
    ("bench", "things", [(-11.6, 4.8, 0, Q, 1)]), ("planter", "things", [(12.0, -7.4, 0, -Q, 1)]), ("bin", "things", [(11.6, -4.0, 0, 0, 1)]), ("bollard", "things", [(s * 9.4, y, 0, 0, 1) for s in (-1, 1) for y in (-12, -9, -6)]),
]
if __name__ == "__main__":
    out = sys.argv[1]; K.reset(); blob = bytearray(); parts = []; total = 0
    def put(a, t): 
        while len(blob) % 4: blob.append(0)
        o = len(blob); b = np.asarray(a, t).tobytes(); blob.extend(b); return [o, len(b) // np.dtype(t).itemsize]
    for part, sheet, spots in STREET:
        p, uv, sh, tri = painted(part, sheet); P0 = np.array([(v.x, v.z, -v.y) for v in p], np.float32); U = np.array(uv, np.float32); S = np.array(sh, np.float32); key = {}; idx = np.empty(len(P0), int); keep = []      # y is up in the game
        for i, r in enumerate(np.round(np.column_stack([P0 * 500, U * 4000, S * 50])).astype(int)): idx[i] = key.setdefault(tuple(r), len(key)); len(key) > len(keep) and keep.append(i)
        T_ = idx[np.array(tri)]; T_ = T_[(T_[:, 0] != T_[:, 1]) & (T_[:, 1] != T_[:, 2]) & (T_[:, 0] != T_[:, 2])]; n = len(keep)
        parts.append(dict(name=part, sheet=sheet, spots=[(x, z, -y, a, k / 1) for x, y, z, a, k in spots], scale=[1] * len(spots), P=put(P0[keep], "f4"), U=put(U[keep], "f4"), S=put(np.round(S[keep] * 255), "u1"), I=put(T_.reshape(-1), "u4" if n > 65535 else "u2"), wide=n > 65535, points=n, triangles=len(T_))); total += len(T_) * len(spots); print("part", part, n, len(T_), flush=True)
    os.makedirs(out, exist_ok=True); open(out + "/street.bin", "wb").write(blob); json.dump(dict(parts=parts, sheets={k: dict(w=v[0], size=v[1], h=v[3], tilt=v[2]) for k, v in SHEETS.items()}), open(out + "/street.json", "w")); print("all", total, len(blob) // 1024, "KB")
