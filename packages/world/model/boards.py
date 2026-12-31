"""python boards.py OUT   The painted boards over the gates between the places, in one picture, and where each one is in it.

A place has its own sign already, cut here from its painting. Where there is none, a plank from the road signs gets a new word."""
import json, sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter
P, F, out = "design/2026-12-30-painted/painted", "design/2026-12-29-first-screens/city/fonts/heb.ttf", sys.argv[1]
W, H = 1024, 1024; sheet = Image.new("RGB", (W, H), (70, 52, 44)); where = {}
def put(name, im, x, y, w, uv=None):
    im = im.convert("RGB").resize((w, round(im.height * w / im.width)), Image.LANCZOS); sheet.paste(im, (x, y)); where[name] = dict(to=[x / W, 1 - (y + im.height) / H, (x + w) / W, 1 - y / H], **({"of": uv} if uv else {})); return y + im.height
def cut(sheet_, uv): im = Image.open(f"{P}/{sheet_}.webp"); w, h = im.size; return im.crop((round(uv[0] * w), round((1 - uv[3]) * h), round(uv[2] * w), round((1 - uv[1]) * h)))
put("biology", cut("cells", (.60, .75, 1., .97)), 0, 0, 640, [.60, .75, 1., .97])
put("languages", cut("print", (.62, .40, .92, .95)), 648, 0, 376, [.62, .40, .92, .95])
put("countries", cut("travel", (.02, .33, .31, .595)), 0, 300, 640, [.02, .33, .31, .595])
y = 300 + 450
for i, (name, word, u) in enumerate((("roofs", "הגגות", .3805), ("stage", "הבמה", .5625), ("fields", "השדות", .0185), ("square", "הכיכר", .2015))):
    p = np.asarray(cut("travel", (u, .9105, u + .1575, .9615)).convert("RGB")).astype(float); h, w, _ = p.shape; a, b = int(.13 * w), int(.87 * w)
    # the old word goes: the grain of the wood beside it is drawn across
    L, R = p[:, a - 16:a].mean(1, keepdims=True), p[:, b:b + 16].mean(1, keepdims=True); t = np.linspace(0, 1, b - a)[None, :, None]; rng = np.random.default_rng(i + 2); grain = np.cumsum(rng.normal(0, 1, (h, 1, 1)), 0); grain -= grain.mean()
    p[:, a:b] = L * (1 - t) + R * t + rng.normal(0, 1.4, (h, b - a, 1)); plank = Image.fromarray(p.clip(0, 255).astype("uint8")).resize((496, round(h * 496 / w)), Image.LANCZOS); x, y0 = (i % 2) * 512 + 8, y + (i // 2) * 134
    d = ImageDraw.Draw(plank); f = ImageFont.truetype(F, 74); c = (plank.width / 2, plank.height * .49)
    for off, ink in (((2, 3), tuple(int(v * .45) for v in p.mean((0, 1)))), ((0, 0), (252, 246, 232))): d.text((c[0] + off[0], c[1] + off[1]), word, font=f, fill=ink, anchor="mm")
    put(name, plank, x, y0, 496)
sheet.save(out + "/boards.webp", quality=84, method=6); json.dump(where, open(out + "/boards.json", "w"))
print(where)
