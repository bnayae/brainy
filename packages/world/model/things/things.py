"""From a shape and its colours to a small model in the look of the street: few triangles, one painting of 256 dots, its light
side and its back. `finish` does it to what a library has, and `built` to what is made of our own parts."""

import os
from pathlib import Path
import numpy as np, trimesh, xatlas, fast_simplification, json, sys
from scipy.spatial import cKDTree
from scipy.ndimage import gaussian_filter, distance_transform_edt, median_filter
from PIL import Image, ImageDraw

# What is fetched and what comes out on the way. It stays out of the repository.
WORK = Path(os.environ.get("THINGS", "/tmp/things"))
T = trimesh
C = trimesh.creation
TT = trimesh.transformations
hexc = lambda h: np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)]) / 255.0


def noise(p, f=3.0, seed=0, oct=3):
    """smooth noise of points, -1..1"""
    r = np.random.default_rng(seed)
    o = np.zeros(len(p))
    a = 1
    s = 0
    for k in range(oct):
        for _ in range(5):
            d = r.normal(size=3)
            d *= f * 2**k / np.linalg.norm(d) * r.uniform(0.6, 1.4)
            o += a * np.sin(p @ d + r.uniform(0, 6.3))
        s += a * 2.2
        a *= 0.5
    return np.clip(o / s, -1, 1)


class Part:
    def __init__(s, mesh, colour):
        s.m = mesh
        s.c = colour


def built(parts, N=220000):
    tr = []
    pts = []
    col = []
    area = sum(p.m.area for p in parts)
    for p in parts:
        tr.append(p.m.triangles)
        k = len(pts)
        n = max(600, int(N * p.m.area / area))
        q, f = T.sample.sample_surface(p.m, n, seed=1)
        c = np.broadcast_to(p.c(q, p.m.face_normals[f]), (len(q), 3)) if callable(p.c) else np.tile(hexc(p.c), (n, 1))
        pts.append(q)
        col.append(c)
    who = np.concatenate([np.full(len(q), k) for k, q in enumerate(pts)])

    def exact(q, n, near):
        # the paint itself, not only the nearest drop of it
        w = who[near]
        o = np.zeros((len(q), 3))
        for k, p in enumerate(parts):
            g = w == k
            if g.any():
                o[g] = p.c(q[g], n[g]) if callable(p.c) else hexc(p.c)
        return np.clip(o, 0, 1)

    return np.concatenate(tr), np.concatenate(pts), np.clip(np.concatenate(col), 0, 1), exact


def raw(uid):
    a = np.fromfile(WORK / f"raw/{uid}.f32", dtype=np.float32)
    n, m = int(a[0]), int(a[1])
    t = a[2 : 2 + n].reshape(-1, 3, 3).astype(float)
    s = a[2 + n : 2 + n + m].reshape(-1, 6).astype(float)
    return t, s[:, :3], s[:, 3:]


def corner_normals(v, f, angle):
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    ar = np.linalg.norm(fn, axis=1, keepdims=True)
    un = fn / np.maximum(ar, 1e-12)
    of = [[] for _ in v]
    for i, t in enumerate(f):
        for k in t:
            of[k].append(i)
    out = np.zeros((len(f), 3, 3))
    cs = np.cos(np.radians(angle))
    for i, t in enumerate(f):
        for j, k in enumerate(t):
            g = np.array(of[k])
            g = g[un[g] @ un[i] > cs]
            n = (fn[g]).sum(0)
            out[i, j] = n / max(np.linalg.norm(n), 1e-12)
    return out


def finish(
    tris,
    pts,
    col,
    exact=None,
    faces=1100,
    turn=(0, 0, 0),
    size=256,
    angle=50,
    ink=None,
    sat=1.12,
    lift=1.0,
    two=False,
    wash=0.06,
    tint=None,
):
    """low shape, painted picture. All stands on 0 and is at most 1 in size."""
    whole = pts
    R = TT.euler_matrix(*np.radians(turn))[:3, :3]
    tris = tris @ R.T
    pts = pts @ R.T
    lo, hi = tris.reshape(-1, 3).min(0), tris.reshape(-1, 3).max(0)
    k = 1 / max(hi - lo)
    mid = (lo + hi) / 2
    mid[1] = lo[1]
    tris = (tris - mid) * k
    pts = (pts - mid) * k
    m = T.Trimesh(tris.reshape(-1, 3), np.arange(len(tris) * 3).reshape(-1, 3), process=False)
    m.merge_vertices(merge_tex=True, merge_norm=True, digits_vertex=5)
    m.update_faces(m.nondegenerate_faces())
    m.remove_unreferenced_vertices()
    v, f = np.asarray(m.vertices, np.float32), np.asarray(m.faces)
    if len(f) > faces:
        v, f = fast_simplification.simplify(v, f.astype(np.int32), target_reduction=1 - faces / len(f), agg=3)
        for digits in (3, 2):
            if len(f) < faces * 1.25:
                break
            m = T.Trimesh(v, f, process=False)
            m.merge_vertices(merge_tex=True, merge_norm=True, digits_vertex=digits if digits > 2 else None)
            m = T.Trimesh(
                np.round(m.vertices / (0.004 if digits == 3 else 0.009)) * (0.004 if digits == 3 else 0.009),
                m.faces,
                process=False,
            )
            m.merge_vertices(merge_tex=True, merge_norm=True)
            m.update_faces(m.nondegenerate_faces())
            m.update_faces(m.unique_faces())
            m.remove_unreferenced_vertices()
            v, f = np.asarray(m.vertices, np.float32), np.asarray(m.faces, np.int32)
            if len(f) > faces:
                v, f = fast_simplification.simplify(v, f, target_reduction=1 - faces / len(f), agg=6)
    v = np.asarray(v, float)
    f = np.asarray(f)
    a = np.linalg.norm(np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]]), axis=1)
    f = f[a > 1e-9]
    cn = corner_normals(v, f, angle)
    at = xatlas.Atlas()
    at.add_mesh(v.astype(np.float32), f.astype(np.uint32))
    po = xatlas.PackOptions()
    po.resolution = size
    po.padding = 3
    po.bilinear = True
    co = xatlas.ChartOptions()
    co.max_iterations = 3
    at.generate(co, po)
    vm, ix, uv = at[0]
    W, H = at.width, at.height
    # texels to points
    S = size
    uvp = uv * np.array([S, S])
    P = np.zeros((S, S, 3))
    Nn = np.zeros((S, S, 3))
    on = np.zeros((S, S), bool)
    vv = v[vm]
    for fi, t in enumerate(ix):
        a, b, c = uvp[t]
        x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1
        x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1
        x0, y0 = max(x0, 0), max(y0, 0)
        x1, y1 = min(x1, S), min(y1, S)
        if x1 <= x0 or y1 <= y0:
            continue
        X, Y = np.meshgrid(np.arange(x0, x1) + 0.5, np.arange(y0, y1) + 0.5)
        d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1])
        if abs(d) < 1e-9:
            continue
        w0 = ((b[1] - c[1]) * (X - c[0]) + (c[0] - b[0]) * (Y - c[1])) / d
        w1 = ((c[1] - a[1]) * (X - c[0]) + (a[0] - c[0]) * (Y - c[1])) / d
        w2 = 1 - w0 - w1
        M = (w0 > -0.02) & (w1 > -0.02) & (w2 > -0.02)
        q = w0[..., None] * vv[t[0]] + w1[..., None] * vv[t[1]] + w2[..., None] * vv[t[2]]
        n = w0[..., None] * cn[fi, 0] + w1[..., None] * cn[fi, 1] + w2[..., None] * cn[fi, 2]
        P[y0:y1, x0:x1][M] = q[M]
        Nn[y0:y1, x0:x1][M] = n[M]
        on[y0:y1, x0:x1] |= M
    q = P[on]
    n = Nn[on]
    n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-9)
    d, i = cKDTree(pts).query(q + n * 0.002, k=6, workers=-1)
    w = 1 / (d + 0.003) ** 2
    c = (col[i] * w[..., None]).sum(1) / w.sum(1, keepdims=True)
    if exact:
        back = lambda q: (q / k + mid) @ R
        c = (
            sum(exact(back(q) + e, n @ R, i[:, 0]) for e in np.random.default_rng(0).normal(0, 0.0016 / k, (4, 1, 3)))
            / 4
        )
    # light that gets into corners
    low = T.Trimesh(v, f, process=False)
    rng = np.random.default_rng(2)
    K = 40
    h = rng.normal(size=(K, 3))
    h /= np.linalg.norm(h, axis=1, keepdims=True)
    ao = np.zeros(len(q))
    cnt = np.zeros(len(q))
    for r in h:
        D = np.where((n @ r)[:, None] < 0, -r, r)
        g = abs(n @ r)
        hit = low.ray.intersects_any(q + n * 0.006, D)
        loc = g
        ao += np.where(hit, 0, g)
        cnt += g
    ao /= np.maximum(cnt, 1e-9)
    g = c @ [0.3, 0.59, 0.11]
    c = np.clip(g[:, None] + (c - g[:, None]) * sat, 0, 1) * lift
    if tint is not None:
        c = tint(c, q, n)
    c = c * (1 + wash * noise(q, 7, 3)[:, None])
    deep = hexc("#6f4a5e")
    k = np.clip((1 - ao) * 1.15 - 0.08, 0, 1)[:, None]
    c = c * (1 - k * 0.75) + c * deep * k * 0.75
    I = np.zeros((S, S, 3))
    I[on] = np.clip(c, 0, 1)
    if ink:
        fe = T.Trimesh(v, f, process=False)
        adj = fe.face_adjacency
        an = np.degrees(fe.face_adjacency_angles)
        side = {}
        for fi, t in enumerate(ix):
            for x in range(3):
                side[(fi,) + tuple(sorted((vm[t[x]], vm[t[(x + 1) % 3]])))] = (t[x], t[(x + 1) % 3])
        big = Image.new("L", (S * 4, S * 4), 0)
        dr = ImageDraw.Draw(big)
        use = set(map(int, np.nonzero(an > ink)[0]))
        for e in use:
            ed = tuple(sorted(fe.face_adjacency_edges[e]))
            L = np.linalg.norm(v[ed[0]] - v[ed[1]])
            for fi in adj[e]:
                s = side.get((int(fi),) + ed)
                if s:
                    a, b = uvp[s[0]] * 4, uvp[s[1]] * 4
                    dr.line([tuple(a), tuple(b)], fill=255, width=7)
        k = np.asarray(big.resize((S, S), Image.BOX)) / 255.0 * 0.72
        I = I * (1 - k[..., None]) + hexc("#3a2018") * k[..., None]
    # paint goes on past the edges
    ii = distance_transform_edt(~on, return_distances=False, return_indices=True)
    I = I[ii[0], ii[1]]
    nv = np.zeros((len(vm), 3))
    for fi, t in enumerate(ix):
        for j in range(3):
            nv[t[j]] += cn[fi, j]
    # where two sides of a crease share a point it is split
    V = []
    NN = []
    U = []
    F = []
    seen = {}
    for fi, t in enumerate(ix):
        r = []
        for j in range(3):
            key = (int(t[j]),) + tuple(np.round(cn[fi, j] * 6).astype(int))
            if key not in seen:
                seen[key] = len(V)
                V.append(vv[t[j]])
                NN.append(cn[fi, j])
                U.append(uv[t[j]])
            r.append(seen[key])
        F.append(r)
    return dict(
        v=np.array(V), n=np.array(NN), uv=np.array(U), f=np.array(F), img=Image.fromarray((I * 255).astype(np.uint8))
    )
