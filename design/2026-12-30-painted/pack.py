"""python pack.py MODEL OUT   The paintings as the page loads them, large and small, and what stands in the street beside the parts."""
import sys, json, os, shutil
from PIL import Image
src, out = sys.argv[1:3]; os.makedirs(out, exist_ok=True); d = json.load(open(src + "/street.json"))
SIZE = dict(table=(1752, 1400), left=(1344, 1344), right=(2720, 1920), far=(2720, 1600), things=(2720, 1920), floor=(2048, 1400), sky=(2720, 1920), props=(2048, 1400), paving=(2048, 1024), numbers=(2048, 1024))
for n, (a, b) in SIZE.items():
    im = Image.open(f"painted/{n}.webp")
    for w, e in ((a, ""), (b, "-s")): i = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS) if w != im.width else im; i.save(f"{out}/{n}{e}.webp", quality=86 if not e else 82, method=6)
d["boxes"] = dict(tree1=[.0673, .0605, .3114, .7784, .5998], tree2=[.3320, .0605, .6724, .9216, .7026], bush=[.0673, .42, .3114, .7784, 1.21], cafe=[.6952, .0605, .9051, .5987, .6888])
d["cards"] = [["tree1", -11.4, -1.6, 7.0], ["tree2", 11.6, -13.4, 8.2], ["tree1", 11.9, 9.4, 6.6], ["cafe", -12.4, 7.2, 2.75], ["cafe", -11.6, 4.6, 2.75], ["cafe", -7.4, 10.4, 2.75], ["bush", 12.0, 7.4, 1.15, .45]]
d["numbers"] = [[0, -14.45, 5.6, -.9], [1, -14.45, 5.6, -11.4], [2, -14.45, 5.6, -28.2], [3, 14.45, 5.6, .6], [4, 14.45, 5.6, -10.4], [5, 14.45, 5.6, -22.3]]
d["cables"] = [[[-15.3, 18.6, 1.5], [15.3, 19.2, -1.5], 1.5, 24], [[-15.3, 9.6, -13.5], [15.3, 10.6, -15.5], 1.7, 22], [[-15.3, 13.5, 11], [15.3, 14.2, 8], 1.8, 20]]
d["floor"] = dict(tile=6.0, x=0, z=-3.2, w=15.8 * .78); json.dump(d, open(out + "/street.json", "w"), separators=(",", ":")); shutil.copy(src + "/street.bin", out)
print({f: os.path.getsize(f"{out}/{f}") // 1024 for f in sorted(os.listdir(out))})

for n in ("body", "hair", "skin"): Image.open(f"{out}/paint-{n}.png").save(f"{out}/paint-{n}.webp", quality=93, method=6)
if len(sys.argv) > 3:                                                           # the page may not fetch, so its files travel as text
    import base64, zlib; web = sys.argv[3]; os.makedirs(web, exist_ok=True); z = lambda x: x if x[:1] == b"\x78" else zlib.compress(x, 9)     # her file comes already compressed
    b = lambda f: base64.b64encode((z if f.endswith(".bin") else bytes)(open(f"{out}/{f}", "rb").read())).decode()
    for name, files in (("base", ["street.json", "street.bin", "fig.bin", "paint-body.webp", "paint-hair.webp", "paint-skin.webp"]), ("small", [f"{n}-s.webp" for n in SIZE]), ("large", [f"{n}.webp" for n in SIZE])):
        open(f"{web}/{name}.js", "w").write("Object.assign(globalThis.DATA??={}," + json.dumps({f: b(f) for f in files}) + ");\n"); print(name, os.path.getsize(f"{web}/{name}.js") // 1024, "KB")
