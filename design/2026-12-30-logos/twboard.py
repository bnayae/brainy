"""python twboard.py DIR OUT FIRST NAME…   A sheet of marks: icon, the same icon at 48 px and in one colour, and the word with its Hebrew line."""
import sys, json; from board import *
DIR = "tw"
def sheet(out, first, names, cols=2):
    D_ = DIR.split(","); J = {}; WHERE = {}; [(J.update({k: v}), WHERE.update({k: d})) for d in D_ for k, v in json.load(open(f"{d}/info.json")).items()]
    w, h, G, TOP = 1160, 440, 48, 104; rows = -(-len(names) // cols); W = cols * w + (cols + 1) * G; H = rows * (h + TOP + 18) + 60; s = Image.new("RGB", (W, H), "#efedf6"); d = ImageDraw.Draw(s)
    for i, n in enumerate(names):
        x = W - (i % cols + 1) * (w + G); y = 18 + (i // cols) * (h + TOP + 18); N = first[i] if isinstance(first, list) else first + i; badge(d, x + w - 36, y + 56, str(N), LAT(42 if N < 10 else 36), 34); t = J[n]["t"]; d.text((x + w - 88, y + 56), t.replace("i ", "\u05d0\u05d9\u05d9 ") if n == "tilt" else t, font=HEB(44), fill=INK, anchor="rm", direction="rtl"); d.text((x + 6, y + 58), J[n]["g"], font=HEB(32), fill="#7a7494", anchor="lm", direction="rtl")
        card = Image.new("RGB", (w, h), "#fff"); a = Image.open(f"{WHERE[n]}/{n}-word.png").convert("RGBA"); q = min(660 / a.width, 330 / a.height); a = a.resize((round(a.width * q), round(a.height * q)), Image.LANCZOS); card.paste(a, (446 + (660 - a.width) // 2, (h - a.height) // 2), a)
        ic = Image.open(f"{WHERE[n]}/{n}-icon.png").convert("RGB"); im, m = rounded(ic.resize((250, 250), Image.LANCZOS), 56); card.paste(im, (140, 95), m); im, m = rounded(ic.resize((48, 48), Image.LANCZOS), 11); card.paste(im, (52, 95), m); mo = Image.open(f"{WHERE[n]}/{n}-mono.png").convert("RGB").resize((72, 72), Image.LANCZOS); card.paste(mo, (40, 273)); im, m = rounded(card, 36); s.paste(im, (x, y + TOP), m)
    s.save(out, optimize=True)
if __name__ == "__main__": DIR = sys.argv[1]; sheet(sys.argv[2], ([int(q) for q in sys.argv[3].split(",")] if "," in sys.argv[3] else int(sys.argv[3])), sys.argv[4:])
