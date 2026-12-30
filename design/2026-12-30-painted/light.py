"""python light.py MODEL... OUT   The painted parts as files a game can load: one .glb for every painting, and in it every part by its name, standing at 0.
The light is in the painting and the darker sides are in the vertex colours, so a game only has to show them (an unlit material)."""
import sys, os, json, struct, io
import numpy as np
from PIL import Image
from areas import AREAS
*models, out = sys.argv[1:]; os.makedirs(out, exist_ok=True); sheets = {}
for src in models:                                                              # a part that stands in two areas is kept once
    d = json.load(open(src + "/area.json")); raw = open(src + "/area.bin", "rb").read()
    for p in d["parts"]: sheets.setdefault(p["sheet"], {}).setdefault(p["name"], dict(p, raw=raw, area=AREAS[d["area"]]))
def glb(name, parts):
    B, views, acc, meshes, nodes = bytearray(), [], [], [], []
    def put(b, target=None):
        while len(B) % 4: B.append(0)
        views.append({"buffer": 0, "byteOffset": len(B), "byteLength": len(b), **({"target": target} if target else {})}); B.extend(b); return len(views) - 1
    def a(x, kind, comp, target, **k): acc.append({"bufferView": put(x.tobytes(), target), "componentType": comp, "count": len(x), "type": kind, **k}); return len(acc) - 1
    for n, p in parts.items():
        get = lambda k, t: np.frombuffer(p["raw"], t, p[k][1], p[k][0]); P = get("P", "<f4").reshape(-1, 3); U = get("U", "<f4").reshape(-1, 2).copy(); U[:, 1] = 1 - U[:, 1]; S = get("S", "u1"); I = get("I", "<u4" if p["wide"] else "<u2")
        meshes.append({"name": n, "primitives": [{"attributes": {"POSITION": a(P, "VEC3", 5126, 34962, min=P.min(0).tolist(), max=P.max(0).tolist()), "TEXCOORD_0": a(U, "VEC2", 5126, 34962), "COLOR_0": a(np.column_stack([S, S, S, np.full_like(S, 255)]), "VEC4", 5121, 34962, normalized=True)}, "indices": a(I, "SCALAR", 5125 if p["wide"] else 5123, 34963), "material": 0}]}); nodes.append({"name": n, "mesh": len(meshes) - 1})
    A = next(iter(parts.values()))["area"]; im = Image.open(f"painted/{A.get('files', {}).get(name, name)}.webp"); w = A["pictures"][name][1]; im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if w < im.width else im; f = io.BytesIO(); im.save(f, "WEBP", quality=84, method=6); v = put(f.getvalue())
    J = {"asset": {"version": "2.0"}, "extensionsUsed": ["KHR_materials_unlit", "EXT_texture_webp"], "extensionsRequired": ["EXT_texture_webp"], "scene": 0, "scenes": [{"nodes": list(range(len(nodes)))}], "nodes": nodes, "meshes": meshes, "accessors": acc, "bufferViews": views, "images": [{"bufferView": v, "mimeType": "image/webp"}], "samplers": [{"magFilter": 9729, "minFilter": 9987, "wrapS": 33071, "wrapT": 33071}],
         "textures": [{"sampler": 0, "extensions": {"EXT_texture_webp": {"source": 0}}}], "materials": [{"name": name, "doubleSided": True, "pbrMetallicRoughness": {"baseColorTexture": {"index": 0}, "metallicFactor": 0, "roughnessFactor": 1}, "extensions": {"KHR_materials_unlit": {}}}]}
    while len(B) % 4: B.append(0)
    J["buffers"] = [{"byteLength": len(B)}]; j = json.dumps(J, separators=(",", ":")).encode(); j += b" " * (-len(j) % 4)
    open(f"{out}/{name}.glb", "wb").write(struct.pack("<4sII", b"glTF", 2, 28 + len(j) + len(B)) + struct.pack("<I4s", len(j), b"JSON") + j + struct.pack("<I4s", len(B), b"BIN\0") + bytes(B)); print(name, len(parts), "parts", sum(p["triangles"] for p in parts.values()), "triangles", os.path.getsize(f"{out}/{name}.glb") // 1024, "KB")
[glb(n, p) for n, p in sheets.items()]
