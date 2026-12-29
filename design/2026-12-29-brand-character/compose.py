"""python compose.py    Puts the pictures together: sky and logo behind and beside each character, the icons, the checks at small sizes."""
import sys, numpy as np
from PIL import Image, ImageFilter, ImageDraw, ImageEnhance
def grad(w, h, stops, cx=None, cy=None, r=None):
    y, x = np.mgrid[0:h, 0:w].astype(float); t = (y / h) if cx is None else np.hypot(x - cx * w, (y - cy * h)) / (r * h); a = np.stack([np.interp(t, [s[0] for s in stops], [int(s[1][i:i + 2], 16) for s in stops]) for i in (1, 3, 5)], -1)
    a += np.random.RandomState(1).uniform(-.6, .6, a.shape); return Image.fromarray(a.clip(0, 255).astype("uint8")).convert("RGBA")
def pop(m, sat=1.08, con=1.04): a = m.getchannel("A"); m = ImageEnhance.Contrast(ImageEnhance.Color(m.convert("RGB")).enhance(sat)).enhance(con).convert("RGBA"); m.putalpha(a); return m
def bloom(m, k=.30, th=205):
    a = np.asarray(m.convert("RGB")).astype(float); hot = a * (a.max(-1, keepdims=True) > th) * (np.ptp(a, axis=-1)[..., None] > 60); g = np.asarray(Image.fromarray(hot.astype("uint8")).filter(ImageFilter.GaussianBlur(m.width / 90))).astype(float); return Image.fromarray((255 - (255 - a) * (1 - g * k / 255)).clip(0, 255).astype("uint8")).convert("RGBA")
SKY = {"wave": [(0, "#3a1a9e"), (.35, "#b52f9e"), (.62, "#ff6a5a"), (.80, "#ffb35a")], "lamp": [(0, "#0b0740"), (.45, "#34128a"), (.80, "#8a2fc0")], "bee": [(0, "#0a7fe0"), (.5, "#35c0f4"), (.80, "#bdf2ff")]}
LOGO = {"wave": (.655, .235, .45), "lamp": (.27, .235, .47), "bee": (.735, .245, .47)}
def banner(who):
    m = pop(Image.open(f"shots/banner-{who}.png").convert("RGBA")); w, h = m.size; s = grad(w, h, SKY[who])
    if who == "lamp":
        r = np.random.RandomState(3); d = ImageDraw.Draw(s)
        for i in range(90): x, y, q = r.uniform(0, w), r.uniform(0, h * .6), r.uniform(.4, 1.5) * w / 1024; d.ellipse((x - q, y - q, x + q, y + q), fill=(255, 240, 255, 255))
    s.alpha_composite(m); s = bloom(s); x, y, k = LOGO[who]; g = Image.open("tex/brainy.png").convert("RGBA"); g = g.crop(g.getchannel("A").getbbox()); g = g.resize((round(w * k), round(w * k * g.height / g.width)), Image.LANCZOS); at = (round(w * x - g.width / 2), round(h * y - g.height / 2)); at = (at[0], max(at[1], round(h * .035)))
    sh = Image.new("RGBA", s.size); sh.paste((20, 6, 60, 150), (at[0], at[1] + round(h * .02)), g.getchannel("A")); s.alpha_composite(sh.filter(ImageFilter.GaussianBlur(w / 110))); s.alpha_composite(g, at); s = s.convert("RGB").resize((1024, 500), Image.LANCZOS); s.save(f"out/banner-{who}.png", optimize=True); return s
BACK = {"wave": ("#ffd1ec", "#ff5fae", "#d41f86"), "lamp": ("#fff29a", "#ffcf1f", "#ff9d0a"), "bee": ("#6fe9ff", "#1ea4ff", "#1a3fd6")}
PLACE = {"wave": (.515, .60, 1.22), "lamp": (.503, .57, 1.24), "bee": (.475, .56, 1.07)}   # middle and size of the drawing in the icon
def icon(who, n=512, k=3):
    N = n * k; s = grad(N, N, [(0, BACK[who][0]), (.45, BACK[who][1]), (1, BACK[who][2])], .5, .48, .78); rays = Image.new("L", (N, N)); d = ImageDraw.Draw(rays)
    for i in range(12): a = i * np.pi / 6 + .13; d.polygon([(N / 2, N * .5), (N / 2 + 2 * N * np.cos(a), N * .5 + 2 * N * np.sin(a)), (N / 2 + 2 * N * np.cos(a + np.pi / 12), N * .5 + 2 * N * np.sin(a + np.pi / 12))], fill=34)
    s.paste((255, 255, 255, 255), (0, 0), rays); m = pop(Image.open(f"shots/cast-{who}-face.png").convert("RGBA"), 1.06, 1.03); x, y, q = PLACE[who]; M = round(N * q); m = m.resize((M, M), Image.LANCZOS); full = Image.new("RGBA", (N, N)); at = (round(N * x - M / 2), round(N * y - M / 2)); full.paste(m, at)
    a = np.asarray(full.getchannel("A")).copy(); low = max(np.nonzero(a.max(1) > 128)[0]); 
    if low < N - 2: a[low - 2:] = a[low - 3]; full = Image.fromarray(np.concatenate([np.asarray(full)[:low - 2], np.repeat(np.asarray(full)[low - 3:low - 2], N - low + 2, 0)]))
    from scipy.ndimage import distance_transform_edt as edt
    D = edt(np.asarray(full.getchannel("A")) < 128); line = lambda r: Image.fromarray(((r + .5 - D).clip(0, 1) * 255).astype("uint8")); sh = Image.new("RGBA", (N, N)); sh.paste((40, 10, 90, 120), (round(N * .010), round(N * .022)), line(N * .020)); s.alpha_composite(sh.filter(ImageFilter.GaussianBlur(N * .012))); s.paste((255, 255, 255, 255), (0, 0), line(N * .017)); s.alpha_composite(full)
    s = s.convert("RGB").resize((n, n), Image.LANCZOS); s.save(f"out/icon-{who}.png", optimize=True); return s
def mask(n, kind): m = Image.new("L", (n * 4, n * 4)); d = ImageDraw.Draw(m); d.ellipse((0, 0, n * 4 - 1, n * 4 - 1), fill=255) if kind == "round" else d.rounded_rectangle((0, 0, n * 4 - 1, n * 4 - 1), n * 4 * .22, fill=255); return m.resize((n, n), Image.LANCZOS)
def sheet(who, w=1500, h=640):
    s = grad(w, h, [(0, BACK[who][0]), (.6, BACK[who][1]), (1.2, BACK[who][2])], .5, .5, 1.3)
    L = [pop(Image.open(f"shots/cast-{who}-{v}.png").convert("RGBA")) for v in ("happy", "curious", "oops")]; L = [m.crop(m.getchannel("A").point(lambda a: 255 * (a > 20)).getbbox()) for m in L]; k = min((h - 70) / max(m.height for m in L), (w / 3 - 24) / max(m.width for m in L))
    for i, m in enumerate(L):
        m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS); x = round(w * (i + .5) / 3 - m.width / 2); e = Image.new("RGBA", s.size); ImageDraw.Draw(e).ellipse((w * (i + .5) / 3 - 120, h - 62, w * (i + .5) / 3 + 120, h - 26), fill=(60, 10, 80, 110)); s.alpha_composite(e.filter(ImageFilter.GaussianBlur(9))); s.alpha_composite(m, (x, h - 42 - m.height))
    s = s.convert("RGB"); s.save(f"out/moods-{who}.png", optimize=True); return s
def together(order=("wave", "lamp", "bee")):
    from PIL import ImageFont
    W_, G, C = 820, 60, 3; w = C * W_ + (C + 1) * G; F = lambda n: ImageFont.truetype("fonts/heb.ttf", n); T = {"wave": "ילד עם שיער של אור", "lamp": "ילד עם פנים של מסך", "bee": "רובוט בצורת אות"}; s = Image.new("RGB", (w, 1600), "#f6f4fb"); d = ImageDraw.Draw(s)
    for c, who in enumerate(order):
        x = w - (c + 1) * (W_ + G); y = 50; d.ellipse((x + W_ - 84, y, x + W_, y + 84), fill="#1d1440"); d.text((x + W_ - 42, y + 42), str(c + 1), font=ImageFont.truetype("fonts/lat.ttf", 52), fill="#ffffff", anchor="mm"); d.text((x + W_ - 110, y + 42), T[who], font=F(62), fill="#1d1440", anchor="rm", direction="rtl", language="he"); y += 120
        i = Image.open(f"out/icon-{who}.png"); b = i.resize((500, 500), Image.LANCZOS); s.paste(b, (x + W_ - 500, y), mask(500, "square"))
        for j, (bg, k) in enumerate((("#ffffff", "round"), ("#15121f", "round"))):   # the small sizes, three times as large as a phone's pixels would be too kind: shown one to one
            X = x + j * 142; d.rounded_rectangle((X, y, X + 130, y + 500), 24, fill=bg)
            for q, Y in ((96, 30), (72, 170), (48, 290), (36, 390)): r = i.resize((q, q), Image.LANCZOS); s.paste(r, (X + 65 - q // 2, y + Y), mask(q, k))
        y += 500 + 40; b = Image.open(f"out/banner-{who}.png").resize((W_, round(W_ * 500 / 1024)), Image.LANCZOS); s.paste(b, (x, y)); y += b.height + 40; m = Image.open(f"out/moods-{who}.png").resize((W_, round(W_ * 640 / 1500)), Image.LANCZOS); s.paste(m, (x, y))
        y += m.height + 26
        for v, t in enumerate(("שמח", "סקרן", "ננסה שוב")): d.text((x + W_ * (v + .5) / 3, y), t, font=F(36), fill="#1d1440", anchor="ma", direction="rtl", language="he")
    s.save("out/together.png", optimize=True); return s
if __name__ == "__main__":
    import os; os.makedirs("out", exist_ok=True); what, *L = sys.argv[1:]; L = L or ["wave", "lamp", "bee"]
    if what == "together": together()
    else: [{"banner": banner, "icon": icon, "sheet": sheet}[what](w) for w in L]
