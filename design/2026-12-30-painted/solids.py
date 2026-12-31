"""What stands in the air of an area, read off its own shapes: flower boxes, frames, eaves, steps. pack.py adds it to what is known by hand, so nothing that is drawn can be walked into, and the camera never stands in it."""
import numpy as np
CELL, AIR = .25, .4      # how finely the ground is looked at, and the air
PASS = ("bridge", "boat", "quay", "gondola", "rope", "cable", "balloon", "duck")      # one walks over them or they move: they have rules of their own

def points(P, I, step=.11):
    """Points all over the triangles, no further apart than `step`."""
    t = P[I].astype("f8"); out = [t.reshape(-1, 3)]
    while len(t):
        e = np.linalg.norm(t - t[:, [1, 2, 0]], axis=2); long = e.max(1); out.append(t[long <= step].mean(1)); t = t[long > step]; e = e[long > step]
        if not len(t): break
        k = e.argmax(1); r = np.arange(len(t)); a, b, c = t[r, k], t[r, (k + 1) % 3], t[r, (k + 2) % 3]; m = (a + b) / 2; out.append(m); t = np.concatenate([np.stack([a, m, c], 1), np.stack([m, b, c], 1)])
    return np.concatenate(out)

def ground(walk, x, z):
    h = np.zeros(len(x))
    for cx, cz, steps in walk.get("rounds", []):
        for r, y in steps: h = np.where(np.hypot(x - cx, z - cz) < r, np.maximum(h, y), h)
    for x0, x1, z0, z1, rise, base, *_ in walk.get("arches", []): m = (x > x0) & (x < x1) & (z > z0 - .5) & (z < z1 + .5); h = np.where(m, base + rise * np.sin(np.pi * np.clip((x - x0) / (x1 - x0), 0, 1)) ** .8, h)
    for x0, x1, z0, z1, y in walk.get("raised", []): h = np.where((x > x0) & (x < x1) & (z > z0) & (z < z1), y, h)
    return h

def turned(q, x, z):
    c, s = np.cos(q[2]), np.sin(q[2]); a, b = x - q[0], z - q[1]; return np.abs(a * c - b * s) - q[3], np.abs(a * s + b * c) - q[4]

def boxes(cells, flat):
    """Cells of a grid as few boxes: first along x, then in depth, then up."""
    left, out = set(map(tuple, cells.tolist())), []
    for i, j, k in sorted(left, key=lambda v: (v[1], v[2], v[0])):
        if (i, j, k) not in left: continue
        a = i
        while (a + 1, j, k) in left: a += 1
        b = k
        while all((u, j, b + 1) in left for u in range(i, a + 1)): b += 1
        t = j
        while not flat and all((u, t + 1, v) in left for u in range(i, a + 1) for v in range(k, b + 1)): t += 1
        left -= {(u, w, v) for u in range(i, a + 1) for w in range(j, t + 1) for v in range(k, b + 1)}; out.append((i, a, j, t, k, b))
    return out

def add(walk, parts, raw):
    x0, x1, z0, z1 = walk["room"]; low, air = [], []
    for p in parts:
        if any(w in p["name"] for w in PASS): continue
        P = np.frombuffer(raw, "f4", p["P"][1], p["P"][0]).reshape(-1, 3); I = np.frombuffer(raw, "u4" if p["wide"] else "u2", p["I"][1], p["I"][0]).reshape(-1, 3)
        for x, y, z, t, *_ in p["spots"]:
            c, s = np.cos(t), np.sin(t); X, Z = x + P[:, 0] * c + P[:, 2] * s, z - P[:, 0] * s + P[:, 2] * c; T = P[:, 1][I] + y
            near = (X[I].max(1) > x0) & (X[I].min(1) < x1) & (Z[I].max(1) > z0) & (Z[I].min(1) < z1) & (T.max(1) > .25) & (T.min(1) < 8)      # only what is in the area at all
            if not near.any(): continue
            q = points(P, I[near]); X, Y, Z = x + q[:, 0] * c + q[:, 2] * s, y + q[:, 1], z - q[:, 0] * s + q[:, 2] * c; up = Y - ground(walk, X, Z)
            here = (X > x0 + .07) & (X < x1 - .07) & (Z > z0 + .07) & (Z < z1 - .07) & (Y < 8)
            for kind, m, size in (("low", here & (up > .28) & (up < 1.75), CELL), ("air", here & (up > .3) & (up < 2), CELL), ("air", here & (up >= 2), AIR)):
                known = np.zeros(len(X), bool); m = m.copy()
                if kind == "low":
                    for b in walk["boxes"]: u, v = turned(b, X, Z); known |= (u < .06) & (v < .06)
                    for a, b, r in walk["posts"]: known |= np.hypot(X - a, Z - b) < r + .06
                else:
                    for b in walk["solids"]: u, v = turned(b, X, Z); known |= (u < .06) & (v < .06) & (Y > b[5] - .06) & (Y < b[6] + .06)
                    for a, b, r in walk["posts"]: known |= (np.hypot(X - a, Z - b) < r + .06) & (r < .35)
                m &= ~known
                if m.sum() < 4: continue
                L = q[m]; cell = np.floor(L / size).astype(int)
                if kind == "low": cell[:, 1] = 0
                uniq, num = np.unique(cell, axis=0, return_counts=True)
                for a0, a1, b0, b1, c0, c1 in boxes(uniq, kind == "low"):
                    g = L[((cell >= [a0, b0, c0]) & (cell <= [a1, b1, c1])).all(1)]; lo, hi = g.min(0), g.max(0); cx, cz = (lo[0] + hi[0]) / 2, (lo[2] + hi[2]) / 2; w, d = max(.03, (hi[0] - lo[0]) / 2), max(.03, (hi[2] - lo[2]) / 2)
                    at = [x + cx * c + cz * s, z - cx * s + cz * c, t, w, d]
                    (low if kind == "low" else air).append([round(float(v), 3) for v in (at if kind == "low" else at + [y + lo[1], y + hi[1]])])
    walk["boxes"] += low; walk["solids"] += air
    return len(low), len(air)

def ends(walk, parts, raw):
    """Where the area simply ends, with nothing standing there: walking on from here leads out of it. Side, from, to: sides are x0, x1, z0, z1."""
    x0, x1, z0, z1 = walk["room"]; near = [[], [], [], []]
    for p in parts:
        P = np.frombuffer(raw, "f4", p["P"][1], p["P"][0]).reshape(-1, 3); I = np.frombuffer(raw, "u4" if p["wide"] else "u2", p["I"][1], p["I"][0]).reshape(-1, 3)
        for x, y, z, t, *_ in p["spots"]:
            c, s = np.cos(t), np.sin(t); X, Y, Z = x + P[:, 0] * c + P[:, 2] * s, P[:, 1] + y, z - P[:, 0] * s + P[:, 2] * c
            m = (X[I].max(1) > x0 - 1.5) & (X[I].min(1) < x1 + 1.5) & (Z[I].max(1) > z0 - 1.5) & (Z[I].min(1) < z1 + 1.5) & (Y[I].max(1) > .4) & (Y[I].min(1) < 2.6)
            if not m.any(): continue
            q = points(np.stack([X, Y, Z], 1), I[m], .3); q = q[(q[:, 1] > .4) & (q[:, 1] < 2.6)]
            for k, (ax, at, way) in enumerate(((0, x0, -1), (0, x1, 1), (2, z0, -1), (2, z1, 1))): d = (q[:, ax] - at) * way; near[k].append(q[(d > -.3) & (d < 1.5), 2 - ax])
    out = []
    for k, (a, b) in enumerate(((z0, z1), (z0, z1), (x0, x1), (x0, x1))):
        v = np.concatenate(near[k] or [np.zeros(0)]); n = int(b - a); full = np.histogram(v, n, (a, b))[0] > 0; i = 0
        while i < n:
            j = i
            while j < n and not full[j]: j += 1
            if j - i >= 3: out.append([k, round(float(a + (b - a) * i / n), 1), round(float(a + (b - a) * j / n), 1)])
            i = max(j, i + 1)
    walk["ends"] = out; return out
