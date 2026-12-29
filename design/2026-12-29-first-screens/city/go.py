"""python go.py scene quality samples [view,view]   Draws the pictures of one scene, and says where its places are."""
import sys, json; sys.path.insert(0, ".")
import kit as K, scenes3d as S
name, q, spp = sys.argv[1], float(sys.argv[2]), int(sys.argv[3]); only = sys.argv[4].split(",") if len(sys.argv) > 4 else None
K.reset(); sc = S.scenes[name](); SIZE = dict(phone=(1560, 720), tall=(720, 1560), wide=(1920, 1200), thing=(270, 270))
for v, c in sc["views"].items():
    if only and v not in only: continue
    w, h = SIZE[v]; K.size(w, h, q); K.camera(c["from"], c["to"], c["fov"], c.get("shift", (0, 0)), c.get("focus"), c.get("f", 4.0))
    if spp: K.shoot(f"shots/{name}-{v}.png", spp, sc.get("exposure", 0.0), clear=sc.get("clear", False))
    json.dump({k: K.mark(p) for k, p in sc.get("marks_" + v, sc.get("marks", {})).items()}, open(f"shots/{name}-{v}.json", "w"))
