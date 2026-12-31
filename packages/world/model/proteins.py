"""Makes the two proteins of the street of chemistry: the axis of each chain, as a small file of code.

  python3 -I packages/world/model/proteins.py 2XHE.pdb

2XHE is a true pair, Unc18 and syntaxin 1 of Monosiga brevicollis, from the Protein Data Bank (rcsb.org/structure/2XHE).
Its files are free for every use (CC0 1.0). Burkhardt et al., PNAS 108, 15264 (2011), doi 10.1073/pnas.1106189108.
The result is packages/world/src/town/lab/joins/pair.ts. It needs numpy.
"""
import base64
import os
import sys

import numpy as np

atoms, helices, sheets = {}, [], []
for line in open(sys.argv[1]):
    if line.startswith("ATOM") and line[12:16].strip() == "CA" and line[16] in " A":
        at = [float(line[i : i + 8]) for i in (30, 38, 46)]
        atoms.setdefault(line[21], []).append((int(line[22:26]), at))
    if line.startswith("HELIX"):
        helices.append((line[19], int(line[21:25]), int(line[33:37])))
    if line.startswith("SHEET"):
        sheets.append((line[21], int(line[22:26]), int(line[33:37])))
first, second = list(atoms)[:2]
place = {k: np.array([a for _, a in rows]) for k, rows in atoms.items()}
number = {k: [n for n, _ in rows] for k, rows in atoms.items()}

# The two stand side by side: x goes from the middle of one to the middle of the other, and one looks along z.
everything = np.vstack([place[first], place[second]])
middle = everything.mean(0)
x = place[second].mean(0) - place[first].mean(0)
x /= np.linalg.norm(x)
rest = (everything - middle) - np.outer((everything - middle) @ x, x)
y = np.linalg.svd(rest, full_matrices=False)[2][0]
y -= x * (y @ x)
y /= np.linalg.norm(y)
turn = np.stack([x, y, np.cross(x, y)])

FAR = 4.6  # further than this from one to the next, and some of the chain wasn't seen
KINDS = "chs"  # only passes, winds, or lies flat
numbers, runs_of = [], []
for k in (first, second):
    p = (place[k] - middle) @ turn.T
    kind = ["c"] * len(p)
    for what, spans in (("h", helices), ("s", sheets)):
        for chain, a, b in spans:
            if chain == k:
                for i, n in enumerate(number[k]):
                    if a <= n <= b:
                        kind[i] = what
    # Where a chain winds, its axis is the mean of the neighbours.
    axis = p.copy()
    for i in range(len(p)):
        if kind[i] == "h":
            near = [j for j in range(i - 2, i + 3) if 0 <= j < len(p) and kind[j] == "h"]
            weight = np.array([[0.5, 1, 1, 1, 0.5][j - i + 2] for j in near])
            axis[i] = (p[near] * weight[:, None]).sum(0) / weight.sum()
        else:
            axis[i] = p[[j for j in range(i - 1, i + 2) if 0 <= j < len(p)]].mean(0)
    step = np.linalg.norm(np.diff(p, axis=0), axis=1)
    for _ in range(3):
        old = axis.copy()
        for i in range(1, len(p) - 1):
            if kind[i - 1] == kind[i] == kind[i + 1] == "h" and max(step[i - 1], step[i]) < FAR:
                axis[i] = (old[i - 1] + 2 * old[i] + old[i + 1]) / 4
    runs, now = [], [0]
    for i in range(1, len(p)):
        if step[i - 1] > FAR:
            runs.append(now)
            now = []
        now.append(i)
    runs = [r for r in [*runs, now] if len(r) > 3]
    runs_of.append([len(r) for r in runs])
    for r in runs:
        for i in r:
            numbers.append([*np.round(axis[i] * 50), KINDS.index(kind[i])])
data = base64.b64encode(np.array(numbers, "<i2").tobytes()).decode()
out = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../src/town/lab/joins/pair.ts")
with open(out, "w") as f:
    f.write(
        "// Made by model/proteins.py from 2XHE of the Protein Data Bank (CC0 1.0): Unc18 and syntaxin 1 of Monosiga brevicollis.\n"
        "/** How many points each piece of each of the two chains has. Between two pieces some of the chain wasn't seen. */\n"
        f"export const pieces = {runs_of};\n"
        "/** The axis of the chains: x, y and z in fiftieths of an ångström, and whether it passes, winds or lies flat (0, 1, 2). */\n"
        f'export const points =\n  "{data}";\n'
    )
print(runs_of, len(data))
