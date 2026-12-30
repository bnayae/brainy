"""python plates.py FONT OUT [square]   The round house numbers: one row of eight, enamel on iron, painted like the rest."""
import sys, random
from PIL import Image, ImageDraw, ImageFont, ImageFilter
S = 512; f, out = sys.argv[1:3]; SQ = len(sys.argv) > 3; o = Image.new("RGB", (S * 8, S), "#1a1c2a"); r = random.Random(4)
for i, (t, c) in enumerate([(t, "#b8432c" if t == "?" else "#1d3f66") for t in ("8", "13", "?")] if SQ else [("24", "#1d3f66"), ("12", "#1d3f66"), ("18", "#1d3f66"), ("28", "#1d3f66"), ("20", "#1d3f66"), ("16", "#1d3f66"), ("?", "#b8432c"), ("1", "#1d3f66")]):
    im = Image.new("RGB", (S, S), "#1a1c2a"); d = ImageDraw.Draw(im); d.ellipse((6, 6, S - 6, S - 6), fill="#15151f"); d.ellipse((22, 22, S - 22, S - 22), fill="#e9e2cf"); d.ellipse((48, 48, S - 48, S - 48), fill=c)
    hi = Image.new("L", (S, S), 0); q = ImageDraw.Draw(hi); q.ellipse((48, 48, S - 48, S - 48), fill=60); q.ellipse((20, 100, S + 40, S + 120), fill=0); im = Image.composite(Image.new("RGB", (S, S), "#9fb4d8"), im, hi)
    d = ImageDraw.Draw(im); F = ImageFont.truetype(f, 260); d.text((S / 2 + 5, S / 2 + 7), t, font=F, anchor="mm", fill="#0f1c30"); d.text((S / 2, S / 2), t, font=F, anchor="mm", fill="#f4eedd")
    for _ in range(9): x, y, a = r.uniform(60, S - 60), r.choice((40, S - 44)) + r.uniform(-12, 12), r.uniform(4, 14); d.ellipse((x - a, y - a * .6, x + a, y + a * .6), fill=r.choice(("#4a3630", "#2b2530")))
    o.paste(im, (i * S, 0))
o.resize((2048, 256), Image.LANCZOS).save(out)
