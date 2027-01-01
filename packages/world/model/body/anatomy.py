"""Real bones, a real heart and a real brain, set in the poses of the hall of skeletons and made light enough for a phone.

    python packages/world/model/body/anatomy.py SRC DOG OUT

SRC: what sources.mjs wrote. DOG: the folder dm_control/suite of dm_control 1.0.54 (Apache 2.0), which holds the bones of a
dog. OUT gets shapes.json and shapes.bin for hall.py. Needs numpy, scipy, pillow and
fast-simplification (MIT).
"""
import json
import struct
import sys
import xml.etree.ElementTree as ET

import numpy as np
from fast_simplification import simplify
from scipy.spatial import cKDTree

SRC, DOG, OUT = sys.argv[1:4]
X, Y, Z = (1, 0, 0), (0, 1, 0), (0, 0, 1)


def turn(axis, degrees):
    """The matrix that turns around an axis."""
    k = np.array(axis, float)
    k /= np.linalg.norm(k)
    a = np.radians(degrees)
    c = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(a) * c + (1 - np.cos(a)) * c @ c


def turns(pairs):
    m = np.eye(3)
    for axis, degrees in pairs:
        m = m @ turn(axis, degrees)
    return m


def shapes(name):
    """Every shape of a file: its group, its name, its points and its triangles."""
    head = json.load(open(f"{SRC}/{name}.json"))
    raw = open(f"{SRC}/{name}.bin", "rb").read()
    out = []
    for h in head:
        p = np.frombuffer(raw, np.float32, h["n"] * 3, h["po"]).reshape(-1, 3).astype(float)
        i = np.frombuffer(raw, np.uint32, h["t"] * 3, h["io"]).reshape(-1, 3).astype(int)
        out.append((h.get("group") or "", (h.get("label") or "").lower(), p, i))
    return out


BONES = [
    (g or ("foot_l" if p[:, 0].mean() > 0 else "foot_r"), l or "sesamoid", p, i) for g, l, p, i in shapes("bones")
]


# ---- a person, in a pose


def joints(s):
    """Where the thigh, the knee and so on turn, found on the bones themselves."""
    one = lambda g: np.concatenate([p for a, _, p, _ in BONES if a == f"{g}_{s}"])
    side = "left" if s == "l" else "right"

    def ball(p, high, near):
        t = p[p[:, 1] > np.percentile(p[:, 1], high)]
        return t[abs(t[:, 0]) < np.percentile(abs(t[:, 0]), near)].mean(0)

    low = lambda p, much: p[p[:, 1] < p[:, 1].min() + much].mean(0)
    thigh, arm, fore = one("femur"), one("humerus"), one("forearm")
    talus = next(p for _, l, p, _ in BONES if f"{side} talus" in l)
    return dict(
        hip=ball(thigh, 82, 35),
        knee=low(thigh, 0.03),
        ankle=talus[talus[:, 1] > np.percentile(talus[:, 1], 60)].mean(0),
        shoulder=ball(arm, 85, 60),
        elbow=low(arm, 0.02),
        wrist=low(fore, 0.015),
    )


JOINTS = {s: joints(s) for s in "lr"}


def human(pose):
    """The skeleton in a pose: for each joint a list of (axis, degrees). Forwards is +z, and up is +y."""
    about = lambda c, m: lambda p: c + (p - c) @ m.T
    then = lambda f, g: lambda p: f(g(p))
    at = lambda name: turns(pose.get(name, []))
    root = about(np.array([0, 0.92, -0.02]), at("root"))
    # The back bends a little at every one of its bones.
    now, back = root, [(0, root)]
    for y in np.linspace(1.02, 1.36, 10):
        now = then(now, about(np.array([0, y, -0.035]), turns([(a, d / 10) for a, d in pose.get("spine", [])])))
        back.append((y, now))
    chest = back[7][1]
    now, neck = back[-1][1], []
    for y in np.linspace(1.42, 1.55, 7):
        now = then(now, about(np.array([0, y, -0.03]), turns([(a, d / 7) for a, d in pose.get("neck", [])])))
        neck.append((y, now))
    head = then(now, about(np.array([0, 1.56, -0.02]), at("head")))
    moves = {}
    for s in "lr":
        j, way = JOINTS[s], 1 if s == "l" else -1
        hip = then(root, about(j["hip"], at(f"hip_{s}")))
        knee = then(hip, about(j["knee"], at(f"knee_{s}")))
        ankle = then(knee, about(j["ankle"], at(f"ankle_{s}")))
        toes = then(ankle, about(np.array([0.1 * way, 0.02, 0.085]), at(f"toe_{s}")))
        cap = then(hip, about(j["knee"], turns([(a, d * 0.72) for a, d in pose.get(f"knee_{s}", [])])))
        girdle = then(chest, about(np.array([0.02 * way, 1.395, 0.03]), at(f"girdle_{s}")))
        shoulder = then(girdle, about(j["shoulder"], at(f"shoulder_{s}")))
        elbow = then(shoulder, about(j["elbow"], at(f"elbow_{s}")))
        wrist = then(elbow, about(j["wrist"], at(f"wrist_{s}")))
        moves |= {
            f"femur_{s}": hip, f"patella_{s}": cap, f"lower_leg_{s}": knee, f"foot_{s}": ankle, f"toe_{s}": toes,
            f"scapula_{s}": girdle, f"clavicle_{s}": girdle, f"humerus_{s}": shoulder, f"forearm_{s}": elbow,
            f"hand_{s}": wrist,
        }  # fmt: skip
    out = []
    for g, l, p, i in BONES:
        y = p[:, 1].mean()
        last = lambda steps, high: [m for a, m in steps if a <= high][-1]
        if g in moves:
            move = moves[f"toe_{g[-1]}"] if g.startswith("foot") and "phalanx" in l else moves[g]
        elif g == "pelvis":
            move = root
        elif g == "spine_cervical" and y > 1.41:
            move = last(neck, y + 0.012)
        elif g.startswith("spine"):
            move = last(back, y + 0.01)
        elif g in ("ribs_l", "ribs_r", "sternum"):
            move = chest
        else:
            move = head
        out.append((l, move(p), i, g))
    return out


WALK = dict(
    root=[(X, 2)], spine=[(X, 2), (Y, -14)], neck=[(X, -4), (Y, 6)], head=[(X, -6)],
    hip_l=[(X, -26)], knee_l=[(X, 16)], ankle_l=[(X, 8)],
    hip_r=[(X, 20)], knee_r=[(X, 14)], ankle_r=[(X, 18)], toe_r=[(X, -24)],
    shoulder_r=[(Z, -10), (X, 18)], elbow_r=[(X, -30)], girdle_r=[(Y, -8)],
    shoulder_l=[(Z, 8), (X, -22)], elbow_l=[(X, -34)], girdle_l=[(Y, -6)],
)  # fmt: skip


# ---- a dog, in a pose


def dog(pose):
    """Every bone of the dog: {body: [(axis, degrees), ...]} turns it around the joint of that body. Up is +z."""
    root = ET.parse(f"{DOG}/dog.xml").getroot()
    files = {m.get("name"): (m.get("file"), m.get("scale")) for m in root.iter("mesh") if m.get("file")}
    three = lambda s: np.array([float(v) for v in s.split()]) if s else np.zeros(3)
    out = []

    def bone(name):
        file, scale = files[name]
        raw = open(f"{DOG}/dog_assets/{file}", "rb").read()
        many = struct.unpack("<I", raw[80:84])[0]
        kind = np.dtype([("n", "<f4", 3), ("v", "<f4", (3, 3)), ("a", "<u2")])
        at = np.frombuffer(raw, kind, many, 84)["v"].reshape(-1, 3).astype(float)
        points, index = np.unique((at * three(scale) if scale else at).round(6), axis=0, return_inverse=True)
        return points, index.reshape(-1, 3)

    def walk(body, m, at):
        for b in body.findall("body"):
            if b.get("name") == "ball":
                continue
            here = at + m @ three(b.get("pos"))
            now = m @ turns(pose.get(b.get("name"), []))
            for g in b.findall("geom"):
                name = g.get("mesh")
                if name in files and files[name][0].startswith("BONE") and "eye" not in name.lower():
                    p, i = bone(name)
                    out.append((name, here + (p + three(g.get("pos"))) @ now.T, i))
            walk(b, now, here)

    walk(root.find("worldbody"), np.eye(3), np.zeros(3))
    return out


def leap():
    p = {f"L_{i}": [(Y, -2.5)] for i in range(1, 8)} | {f"C_{i}": [(Y, 5)] for i in range(1, 8)}
    p |= {"skull": [(Y, -24)], "jaw": [(Y, -14)]}
    for s, d in (("L", 0), ("R", 13)):
        for name, by in dict(
            scapula=-30 + d * 0.4, upper_arm=-62 + d, lower_arm=14 - d * 1.2, hand=30, finger=-6,
            upper_leg=40 - d * 1.6, lower_leg=-20 - d * 0.9, foot=30, toe=40,
        ).items():  # fmt: skip
            p[f"{name}_{s}"] = [(Y, by)]
    return p | {f"Ca_{i}": [(Y, 4.5 if i < 9 else 1.5)] for i in range(1, 22)}


def still():
    p = {f"C_{i}": [(Y, -3)] for i in range(1, 8)} | {f"Ca_{i}": [(Y, 3)] for i in range(2, 14)}
    return p | {"skull": [(Y, -18)], "jaw": [(Y, -4)]}


# ---- a flying fox: the same bones as ours, each as long as it is there

# Millimetres, as published for the type of Pteropus allenorum: Helgen, Helgen and Wilson 2009, American Museum Novitates
# 3646, page 14. The upper arm isn't given there: in flying foxes it is about seven tenths of the forearm.
FOX = dict(
    fore=116, upper=81, shin=52, foot=28, thumb=(18, 24.6), index=(58.7, 17.5, 12.5), middle=(78.4, 57.3, 67.1),
    ring=(77.9, 50.6, 45.5), little=(85.0, 37.7, 38.0),
)  # fmt: skip
MM = 1 / 118
HANDS = dict(
    thumb=[(0.04, 0.02, 0.16), (0.05, -0.1, 0.18)],
    index=[(0.43, 0.02, 0.3), (0.1, -0.01, 0.04), (0.07, -0.02, 0.01)],
    middle=[(0.64, 0, 0.22), (0.46, -0.07, -0.18), (0.38, -0.15, -0.57)],
    ring=[(0.5, -0.04, -0.42), (0.24, -0.08, -0.33), (0.1, -0.12, -0.4)],
    little=[(0.16, -0.06, -0.68), (0.02, -0.08, -0.29), (-0.06, -0.1, -0.29)],
)


def along(start, ways, long):
    """Points from a start on: each one so far from the one before, in its direction."""
    out = [np.array(start, float)]
    for way, n in zip(ways, long):
        out.append(out[-1] + np.array(way, float) / np.linalg.norm(way) * n * MM)
    return out


def flying_fox():
    out, marks = [], {}
    sides = lambda p, i, mirrored: (p * [-1, 1, 1], i[:, ::-1]) if mirrored else (p, i)

    def stretched(name, a, b, thick, mirrored):
        """One of our bones, laid from a to b."""
        p, i = next((p, i) for _, l, p, i in BONES if name in l)
        a, b = np.array(a, float), np.array(b, float)
        mid = p.mean(0)
        u = np.linalg.svd(p - mid, full_matrices=False)[2][0]
        u = u if u[1] < 0 else -u
        s = (p - mid) @ u
        way = (b - a) / np.linalg.norm(b - a)
        v = np.cross(u, way)
        c = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
        m = np.eye(3) + c + c @ c / (1 + u @ way + 1e-9)
        far = (s - s.min()) / (s.max() - s.min()) * np.linalg.norm(b - a)
        out.append((name, *sides(a + np.outer(far, way) + ((p - mid) - np.outer(s, u)) @ m.T * thick, i, mirrored)))

    shoulder = np.array([0.16, 0.08, 0.16])
    _, elbow = along(shoulder, [(0.58, 0.12, -0.28)], [FOX["upper"]])
    _, wrist = along(elbow, [(0.88, 0.14, 0.4)], [FOX["fore"]])
    hip, knee = np.array([0.09, 0, -0.5]), np.array([0.34, 0.06, -0.64])
    _, ankle = along(knee, [(0.08, -0.1, -0.38)], [FOX["shin"]])
    marks |= dict(shoulder=shoulder, elbow=elbow, wrist=wrist, ankle=ankle)
    for m in (False, True):
        stretched("left humerus", shoulder, elbow, 1.45, m)
        stretched("left radius", elbow, wrist, 1.9, m)
        stretched("left ulna", elbow + [-0.04, 0.005, -0.035], elbow + (wrist - elbow) * 0.5, 1.3, m)
        stretched("left scapula", (0.10, 0.14, 0.22), (0.13, 0.12, -0.20), 1.6, m)
        stretched("left clavicle", (0.14, 0.07, 0.17), (0, -0.10, 0.24), 1.7, m)
        for name, by in (("left trapezoid", -0.02), ("left capitate", 0.03), ("left hamate", 0)):
            p, i = next((p, i) for _, l, p, i in BONES if name in l)
            out.append((name, *sides((p - p.mean(0)) * 3 + wrist + [by, 0.01, -by], i, m)))
        for (finger, ways), nth in zip(HANDS.items(), ("first", "second", "third", "fourth", "fifth")):
            at = along(wrist, ways, FOX[finger])
            marks[finger] = at
            last = "distal" if finger == "thumb" else "middle"
            names = [f"left {nth} metacarpal", f"proximal phalanx of left {finger}", f"{last} phalanx of left {finger}"]
            if finger == "thumb":
                names = names[1:]
            for k, name in enumerate(names):
                stretched(name, at[k], at[k + 1], (3.2 if k or finger == "thumb" else 3.1) * (1 - 0.08 * k), m)
        stretched("left femur", hip, knee, 0.85, m)
        stretched("left tibia", knee, ankle, 0.9, m)
        stretched("left fibula", knee + [0.03, 0, -0.02], ankle + [0.02, 0, 0.02], 0.8, m)
        for g, l, p, i in BONES:
            if g != "foot_l":
                continue
            q = (p - JOINTS["l"]["ankle"]) * 1.05
            q = np.stack([q[:, 0], q[:, 1], -q[:, 2]], 1) @ turn(X, 35).T + ankle
            out.append(("foot", *sides(q, i[:, ::-1], m)))
    # The chest, the back and the head are those of the dog, whose head is long as well.
    lies = lambda p: np.stack([p[:, 1], p[:, 2], p[:, 0]], 1)
    bones = {n: (lies(p), i) for n, p, i in dog({})}
    chest = (bones["Ribcage"][0] - bones["Ribcage"][0].mean(0)) * [1.45, 1.25, 1.5] + [0, -0.02, 0.02]
    out.append(("ribs", chest, bones["Ribcage"][1]))
    (z0, z1), high = (chest[:, 2].min(), chest[:, 2].max()), np.percentile(chest[:, 1], 92)

    def row(names, a, b, c, big):
        a, b, c = (np.array(v) for v in (a, b, c))
        for j, n in enumerate(names):
            t = (j + 0.5) / len(names)
            p, i = bones[n]
            d = -(2 * (1 - t) * (b - a) + 2 * t * (c - b))
            m = turn(X, -np.degrees(np.arctan2(d[1], d[2]))).T
            out.append((n, (p - p.mean(0)) * big @ m + (1 - t) ** 2 * a + 2 * t * (1 - t) * b + t * t * c, i))

    row([f"L_{i}" for i in range(1, 8)], (0, high - 0.02, z0 + 0.04), (0, high, z0 - 0.1), (0, 0.06, -0.44), 1.15)
    row([f"C_{i}" for i in range(7, 0, -1)], (0, high - 0.03, z1 - 0.04), (0, high + 0.02, z1 + 0.12), (0, high + 0.16, z1 + 0.26), 1.25)  # fmt: skip
    for n in ("Pelvis", "Sacrum"):
        out.append((n, (bones[n][0] - bones["Pelvis"][0].mean(0)) * 1.3 + [0, 0.03, -0.5], bones[n][1]))
    for n in ("MergedSkull", "Jaw"):
        p = (bones[n][0] - bones["MergedSkull"][0].mean(0)) * [2.0, 2.1, 2.25]
        out.append((n, p @ turn(X, 8).T + [0, high + 0.17, z1 + 0.44], bones[n][1]))
    return out, marks


# ---- the heart, as large as a house, and the brain

BIG, HIPS = 48.0, 0.86
backs = sorted(
    (p[:, 1].mean(), np.percentile(p[abs(p[:, 0]) < 0.012][:, 2], 98))
    for g, l, p, _ in BONES
    if (g.startswith("spine") and "vertebra" in l and "disk" not in l) or l in ("axis", "sacrum")
)
ys, zs = map(np.array, zip(*backs))
FRONT = np.polyfit(ys, zs, 5)


def lying(p):
    """Somebody who lies on the back: the head is at -z, and what was in front is up. The front of the back is the ground."""
    front = np.polyval(FRONT, np.clip(p[:, 1], ys[0], ys[-1])) - 0.004
    return np.stack([p[:, 0], p[:, 2] - front, HIPS - p[:, 1]], 1) * BIG


def brain():
    """Without what is under it, and the strip that moves the body by itself."""
    rest, moves = [], []
    for g, l, p, i in shapes("organs"):
        if g != "brain":
            continue
        q = (p - [0, 1.630, -0.0203]) / 0.071
        i = i[(q[i][:, :, 1] > -0.62).any(1)]
        if len(i):
            (moves if "precentral" in l else rest).append((l, q, i))
    return rest, moves


RED = ("ascending aorta", "arch of aorta", "brachiocephalic trunk", "descending thoracic aorta")
BLUE = ("pulmonary trunk", "left pulmonary artery", "right pulmonary artery", "superior vena cava", "inferior vena cava")


def heart():
    parts = dict(muscle=[], atrium=[], red=[], blue=[], crown=[])
    for g, l, p, i in shapes("organs"):
        if g == "heart" and l.startswith("wall"):
            parts["muscle" if "ventricle" in l else "atrium"].append((l, p, i))
    for _, l, p, i in shapes("vessels"):
        kind = "red" if l in RED else "blue" if l in BLUE else "crown" if "coronary" in l and "sinus" not in l else None
        if kind:
            parts[kind].append((l, p, i))
    out = {}
    for kind, list_ in parts.items():
        out[kind] = []
        for l, p, i in list_:
            # It stands up here, and its vessels end a little over it.
            q = lying(p)
            q = np.stack([q[:, 0], -q[:, 2], q[:, 1]], 1)
            a = q[i[:, 0]]
            keep = (a[:, 1] < 26.3) & (a[:, 1] > 15.4)
            if kind == "red":
                keep &= ((a[:, 1] < 24.6) | ((a[:, 0] > -1.1) & (a[:, 0] < 1.9))) & (q[i][:, :, 1].min(1) > 19.0)
            if kind == "blue":
                keep &= (a[:, 0] > -1.5) & (a[:, 0] < 3.1) & (q[i][:, :, 1].min(1) > 19.4)
            if keep.any():
                out[kind].append((l, q, i[keep]))
    return out


# ---- the same bone in every body

# What one looks for on the plate: it lights up in everybody (src/town/body/bones.ts has the same numbers).
SAME = (
    (1, ("mergedskull", "jaw", "skull", "mandible", "teeth")),
    (2, ("rib", "stern")),
    (3, ("humerus",)),
    (4, ("femur", "femoris")),
    (5, ("hand", "metacarp", "phalan", "os_meta", "finger", "thumb")),
)


def same(name, group=""):
    """Which of those a bone is, or 0. Toes are not fingers."""
    at = f"{group} {name}".lower()
    if "foot" in at or "toe" in at or "phalanges_b" in at:
        return 0
    return next((k for k, words in SAME if any(w in at for w in words)), 0)


# ---- lighter, and into files


def whole(parts):
    points, index, n = [], [], 0
    for _, p, i, *_ in parts:
        points.append(p)
        index.append(i + n)
        n += len(p)
    return np.concatenate(points), np.concatenate(index)


def lighter(parts, most):
    """All of these as one shape with about so many triangles. Small bones keep more of theirs."""
    sizes = np.array([len(i) for _, _, i, *_ in parts], float)
    # What is large to look at gets more of them, such as a thigh: in the source it may have only few.
    wide = [np.linalg.norm(np.cross(p[i[:, 1]] - p[i[:, 0]], p[i[:, 2]] - p[i[:, 0]]), axis=1).sum() for _, p, i, *_ in parts]
    want = sizes**0.45 * np.array(wide) ** 0.35
    for _ in range(4):
        share = np.minimum(sizes, 12 + (most - 12 * len(parts)) * want / want.sum())
        want = np.where(share < sizes, want * most / share.sum(), want)
    out, which = [], []
    for (name, p, i, *group), goal in zip(parts, share):
        u, back = np.unique(p.round(6), axis=0, return_inverse=True)
        i = back[i]
        i = i[(i[:, 0] != i[:, 1]) & (i[:, 1] != i[:, 2]) & (i[:, 2] != i[:, 0])]
        if len(i) > goal * 1.05:
            size = np.ptp(u, axis=0).max()
            q, k = simplify((u / size).astype(np.float32), i.astype(np.int32), target_count=int(goal), agg=4)
            # Holes in a bone stop it from getting any simpler. Then the smallest of them close.
            for near in (30, 22, 16):
                if len(k) < goal * 1.15:
                    break
                w, to = np.unique((q * near).round() / near, axis=0, return_inverse=True)
                k = to.reshape(-1)[k]
                k = k[(k[:, 0] != k[:, 1]) & (k[:, 1] != k[:, 2]) & (k[:, 2] != k[:, 0])]
                q, k = simplify(w.astype(np.float32), k.astype(np.int32), target_count=int(goal), agg=6)
            q = q.astype(float) * size
        else:
            q, k = u, i
        # It is lit as the full shape is.
        n = np.zeros_like(u)
        face = np.cross(u[i[:, 1]] - u[i[:, 0]], u[i[:, 2]] - u[i[:, 0]])
        for c in range(3):
            np.add.at(n, i[:, c], face)
        n /= np.linalg.norm(n, axis=1)[:, None] + 1e-12
        n = n[cKDTree(u).query(q)[1]]
        # Neighbours come one after the other, which makes the file smaller.
        order = np.argsort(q @ np.linalg.svd(q - q.mean(0), full_matrices=False)[2][0], kind="stable")
        new = np.empty(len(order), int)
        new[order] = np.arange(len(order))
        k = new[k]
        k = np.array([np.roll(t, -t.argmin()) for t in k])
        out.append((q[order], n[order], k[np.lexsort((k[:, 1], k[:, 0]))]))
        which.append(np.full(len(q), same(name, *group), np.uint8))
    points = np.concatenate([q for q, _, _ in out])
    normals = np.concatenate([n for _, n, _ in out])
    at = np.cumsum([0] + [len(q) for q, _, _ in out])
    index = np.concatenate([k + a for (_, _, k), a in zip(out, at)])
    return points, normals, index, np.concatenate(which)


def main():
    up = lambda parts: [(n, np.stack([p[:, 0], p[:, 2], -p[:, 1]], 1), i) for n, p, i in parts]
    fox, marks = flying_fox()
    folds, strip = brain()
    pick = lambda *groups: [(l, p, i) for g, l, p, i in BONES if g in groups]
    all_ = {
        "brain": (folds, 9000), "strip": (strip, 900),
        "leap": (up(dog(leap())), 11000), "still": (up(dog(still())), 5600),
        "walk": (human(WALK), 10500), "fox": (fox, 6500),
        "skull": (pick("skull", "mandible", "teeth"), 1100), "hand": (pick("hand_l"), 1100),
        "dogskull": ([b for b in up(dog({})) if b[0] in ("MergedSkull", "Jaw")], 1100),
    }  # fmt: skip
    all_ |= {f"heart-{k}": (v, dict(muscle=5200, atrium=2400, red=1400, blue=1600, crown=3200)[k]) for k, v in heart().items()}
    head, body, at = {}, [], 0
    for name, (parts, most) in all_.items():
        p, n, i, which = lighter(parts, most)
        which = np.pad(which, (0, -len(which) % 4))
        slots = [p.astype("<f4"), n.astype("<f4"), i.astype("<u4"), which]
        head[name] = dict(n=len(p), t=len(i), at=[])
        for s in slots:
            head[name]["at"].append(at)
            body.append(s.tobytes())
            at += len(body[-1])
        print(f"{name:14} {sum(len(k) for _, _, k, *_ in parts):7} -> {len(i)}")
    head["marks"] = {k: np.asarray(v).round(4).tolist() for k, v in marks.items()}
    json.dump(head, open(f"{OUT}/shapes.json", "w"))
    open(f"{OUT}/shapes.bin", "wb").write(b"".join(body))


if __name__ == "__main__":
    main()
