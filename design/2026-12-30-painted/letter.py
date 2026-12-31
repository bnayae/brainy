"""python letter.py   The crack in the sign of the fractions bit into the last letter, and from far it read as another one. The letter is drawn again, whole, on its own piece of the board. Run once, on a fresh signs painting."""
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
i = Image.open("painted/signs.webp").convert("RGB"); X, Y = 1300, 60; c = i.crop((X, Y, X + 900, Y + 280)); a = np.asarray(c).astype(float); red = np.array([217, 94, 79.])
R = lambda x0, y0, x1, y1: (slice(round(y0 / 2), round(y1 / 2)), slice(round(x0 / 2), round(x1 / 2)))
for q in (R(452, 146, 606, 300),): w = np.clip((a[q][..., 1:2] - 105) / 40, 0, 1); a[q] = a[q] * (1 - w) + red * w
for q in (R(486, 136, 606, 152), R(474, 288, 606, 304), R(498, 150, 606, 292)): a[q] = red
b = Image.fromarray(a.clip(0, 255).astype(np.uint8)); k = 6; b = b.resize((900 * k, 280 * k), Image.LANCZOS); d = ImageDraw.Draw(b); P = lambda L: [(x / 2 * k, y / 2 * k) for x, y in L]
out, hole = [(506, 146), (572, 146), (600, 172), (600, 295), (506, 295)], [(537, 180), (560, 180), (567, 188), (567, 261), (537, 261)]
for L, f in ((out, "#f3eadd"), (hole, "#d95e4f")): d.polygon(P(L), fill=f); d.line(P(L + L[:2]), fill="#5e1f1c", width=14, joint="curve")
i.paste(b.filter(ImageFilter.GaussianBlur(2)).resize((900, 280), Image.LANCZOS).crop((225, 66, 305, 154)), (X + 225, Y + 66)); i.save("painted/signs.webp", quality=92, method=6)
