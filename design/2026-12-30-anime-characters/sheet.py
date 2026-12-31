"""python sheet.py   The five characters side by side, numbered, each with its icon crop."""
import sys, os; sys.path.insert(0, "/home/user/work/style"); os.chdir("/home/user/work/style")
from board import *
A = "/home/user/work/anime/"; T = ["גולשת הגגות", "הבונה", "המפענחת", "האנדרואיד", "הרצה"]; V = ["סקרנות", "שיפור", "למידה", "נגישות", "כיף ובלי לחץ"]
F = [(560, 325, 178), (446, 415, 190), (482, 375, 168), (476, 335, 200), (500, 330, 188)]  # the face in each picture
w, h, G, TOP = 620, 1105, 40, 128; W = 5 * w + 6 * G; H = h + TOP + 60; s = Image.new("RGB", (W, H), "#efedf6"); d = ImageDraw.Draw(s)
for i in range(5):
    im = Image.open(f"{A}{i + 1}.png").convert("RGB"); x = W - (i + 1) * (w + G); y = 20; badge(d, x + w - 40, y + 56, str(i + 1), LAT(46), 38); d.text((x + w - 94, y + 40), T[i], font=HEB(44), fill=INK, anchor="rm", direction="rtl"); d.text((x + w - 94, y + 86), V[i], font=HEB(30), fill="#7a7494", anchor="rm", direction="rtl")
    a, b, r = F[i]; ic = im.crop((a - r, b - r, a + r, b + r)).resize((512, 512), Image.LANCZOS); ic.save(f"{A}icon-{i + 1}.png"); c, m = rounded(im.resize((w, h), Image.LANCZOS), 36); s.paste(c, (x, y + TOP), m); q = 150; e, m = rounded(Image.new("RGB", (q + 14, q + 14), "#fff"), 40); s.paste(e, (x + 17, y + TOP + 17), m); e, m = rounded(ic.resize((q, q), Image.LANCZOS), 34); s.paste(e, (x + 24, y + TOP + 24), m)
s.save(A + "characters.png", optimize=True)
