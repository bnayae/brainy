"""The explorer of the design as one light mesh with joints, so that the game can move it.

python hero.py     writes work/hero.npz: vertices, colours, faces, and for every vertex its joints and how much each one pulls
"""
import sys, os, math
import numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); WORK = os.environ.get("STREET_WORK", HERE + "/work"); CITY = os.environ.get("CITY", HERE + "/../../../design/2026-12-29-first-screens/city")
sys.path.insert(0, CITY); os.chdir(CITY); os.makedirs(WORK, exist_ok=True)
import bpy
import kit as K, hero as H
FACES = int(os.environ.get("HERO_FACES", 9000))
JOINTS = ["hip", "chest", "head", "shL", "elL", "shR", "elR", "thL", "knL", "ftL", "thR", "knR", "ftR"]
H.POSES["bind"] = dict(shL=(.185, 0, 1.40), shR=(-.185, 0, 1.40), elL=(.36, .0, 1.21), elR=(-.36, .0, 1.21), haL=(.52, -.02, 1.02), haR=(-.52, -.02, 1.02), knL=(.105, -.015, .52), knR=(-.105, -.015, .52), ftL=(.115, .02, .09), ftR=(-.115, .02, .09), dirL=.12, dirR=-.12, upL=0, upR=0, look=0, nod=0, handL="soft", handR="cup")
K.reset(); _, _, J = H.hero("bind"); P = {k: np.array(J[k], float) for k in J if isinstance(J[k], tuple)}
P["thL"], P["thR"] = P["hip"] + [.088, 0, -.05], P["hip"] + [-.088, 0, -.05]
COL = dict(hoodie="#128f97", hem="#0f7f88", sleeve="#ece9e1", cuff="#0f5b60", glove="#22242c", pants="#23262f", shoe="#f5f4f0", sole="#ffc21f", stripe="#ff5a3c", bag="#f5a800", bagtop="#20222b", strap="#20222b", visor="#15132a")
lin = lambda h: np.array(K.rgb(h)[:3])
def base(m):
    b = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None); i = b.inputs["Base Color"]; e = b.inputs["Emission Strength"].default_value
    return np.array((b.inputs["Emission Color"] if e else i).default_value[:3]) * (1.0 if not e else 1.0), bool(e)
obs = [o for o in bpy.context.scene.collection.objects if o.type == "MESH"]; dg = bpy.context.evaluated_depsgraph_get(); V, C, F, W, E = [], [], [], [], []; n0 = 0
raw = {o.name: sum(len(p.vertices) - 2 for p in o.data.polygons) for o in obs}; soft = {o.name for o in obs if o.name.split(".")[0] in COL}; tot = sum(raw[n] for n in soft); hard = sum(v for n, v in raw.items() if n not in soft); print("faces", tot, hard)
st = lambda x, a, b: np.clip((x - a) / (b - a), 0, 1)
for o in obs:
    n = o.name.split(".")[0]; img = "img_visor" in o.name
    if "img_logo" in o.name: continue
    if o.name in soft:
        q = o.modifiers.new("d", "DECIMATE"); small = {"glove": 1.6, "shoe": .9, "visor": .5, "strap": .35, "stripe": .6, "sole": .6, "hem": .5}.get(n, 1); q.ratio = min(1, FACES * .8 / tot * small)
    elif raw[o.name] > 400: q = o.modifiers.new("d", "DECIMATE"); q.ratio = .28
    dg.update(); e = o.evaluated_get(dg); me = e.to_mesh(); me.calc_loop_triangles(); v = np.empty(len(me.vertices) * 3); me.vertices.foreach_get("co", v); v = v.reshape(-1, 3) @ np.array(o.matrix_world)[:3, :3].T + np.array(o.matrix_world)[:3, 3]; t = np.empty(len(me.loop_triangles) * 3, int); me.loop_triangles.foreach_get("vertices", t); t = t.reshape(-1, 3)
    if img: np.savez(WORK + "/visor.npz", v=v, t=t, uv=np.array([[tuple(me.uv_layers["uv"].data[l].uv) for l in tr.loops] for tr in me.loop_triangles])); e.to_mesh_clear(); continue
    glow = False
    if n in COL: c = lin(COL[n])
    else: c, glow = base(o.data.materials[0])
    w = np.zeros((len(v), len(JOINTS))); j = lambda k: JOINTS.index(k); s = np.where(v[:, 0] > 0, "L", "R"); up = v[:, 2]
    if n in ("hoodie", "hem", "strap", "bag", "bagtop"):
        a = st(up, .98, 1.22) if n == "hoodie" else np.full(len(v), 0.0 if n == "hem" else 1.0); w[:, j("chest")] = a; w[:, j("hip")] = 1 - a
        if n == "hoodie":
            h = st(up, 1.47, 1.56); w *= (1 - h)[:, None]; w[:, j("head")] = h
            for k in "LR": d = P["el" + k] - P["sh" + k]; L = np.linalg.norm(d); q = st(((v - P["sh" + k]) @ d) / L, -.03, .07) * (s == k) * (up < 1.5); w *= (1 - q)[:, None]; w[:, j("sh" + k)] = q
    elif n in ("sleeve", "cuff", "glove"):
        for k in "LR": d = P["el" + k] - P["sh" + k]; L = np.linalg.norm(d); q = st(((v - P["sh" + k]) @ d) / L, L - .05, L + .05); w[s == k, j("sh" + k)] = (1 - q)[s == k]; w[s == k, j("el" + k)] = q[s == k]
    elif n == "pants":
        for k in "LR": m = s == k; a = 1 - st(up, .78, .92); b = 1 - st(up, .46, .58); w[m, j("hip")] = (1 - a)[m]; w[m, j("th" + k)] = (a * (1 - b))[m]; w[m, j("kn" + k)] = (a * b)[m]
    elif n in ("shoe", "sole", "stripe"):
        for k in "LR": w[s == k, j("ft" + k)] = 1
    elif n == "visor" or up.min() > 1.47: w[:, j("head")] = 1
    else: w[:, j("chest")] = 1
    V.append(v); C.append(np.tile(c, (len(v), 1))); F.append(t + n0); W.append(w); E.append(np.full(len(v), glow)); n0 += len(v); e.to_mesh_clear()
V, C, F, W, E = map(np.concatenate, (V, C, F, W, E)); np.savez(WORK + "/hero.npz", v=V, c=C, f=F, w=W / W.sum(1, keepdims=True), glow=E, joints=np.array([P[k] for k in JOINTS]), names=np.array(JOINTS), hands=np.array([P["haL"], P["haR"]])); print("hero", len(V), len(F))
