"""python board.py    The boards: six characters, six ways to write the name, and my pick of each together."""
import sys, os, numpy as np; C = os.environ.get("CITY", "../2026-12-29-first-screens/city"); sys.path.insert(0, C)
from PIL import Image, ImageDraw, ImageFont, ImageFilter, ImageEnhance
from compose import grad, pop, bloom, mask
HEB = lambda n: ImageFont.truetype(C + "/fonts/heb.ttf", n); LAT = lambda n: ImageFont.truetype(C + "/fonts/lat.ttf", n); os.makedirs("out", exist_ok=True)
INK = "#14102b"
def cover(im, w, h, cy=.5): k = max(w / im.width, h / im.height); im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS); x, y = (im.width - w) // 2, round((im.height - h) * cy); return im.crop((x, y, x + w, y + h))
def street_card(w=1200, h=1500):
    s = grad(w, h, [(0, "#2a1a8e"), (.40, "#b8357f"), (.72, "#ff8a4a"), (.9, "#ffc06a")]); p = pop(cover(Image.open("plate-portrait.png").convert("RGBA"), w, h), 1.05, 1.02).filter(ImageFilter.GaussianBlur(3.2)); s.alpha_composite(p); m = pop(Image.open("street.png").convert("RGBA"), 1.05, 1.03).resize((w, h), Image.LANCZOS); g = Image.new("RGBA", s.size); g.paste((20, 6, 50, 130), (0, 0), m.getchannel("A")); s.alpha_composite(g.filter(ImageFilter.GaussianBlur(26))); s.alpha_composite(m); return bloom(s, .30).convert("RGB")
def droid_card(w=1200, h=1500):
    s = grad(w, h, [(0, "#fff06a"), (.5, "#ffc21f"), (1.0, "#ff8a12")], .5, .42, .8); d = ImageDraw.Draw(s, "RGBA")
    for i in range(7): r = 210 + i * 120; d.regular_polygon((w * .5, h * .42, r), 6, rotation=12 + i * 5, outline=(255, 255, 255, 60 - i * 7), width=10)
    m = pop(Image.open("droid.png").convert("RGBA"), 1.05, 1.03).resize((w, h), Image.LANCZOS); g = Image.new("RGBA", s.size); g.paste((6, 10, 60, 130), (0, 0), m.getchannel("A")); s.alpha_composite(g.filter(ImageFilter.GaussianBlur(26))); s.alpha_composite(m); return bloom(s, .30).convert("RGB")
def cards(): return [Image.open("anime.png").convert("RGB"), Image.open("manga.png").convert("RGB"), street_card(), droid_card(), Image.open("emblem.png").convert("RGB"), Image.open("pixel.png").convert("RGB").resize((1200, 1504), Image.NEAREST).crop((0, 0, 1200, 1500))]
# the face, for the icon: middle and size, in shares of the card's width
FACE = [(.50, .400, .84), (.50, .395, .84), (.50, .335, .60), (.50, .410, .80), (.50, .610, .98), (.565, .290, .40)]
TITLES = ["אנימה", "מנגה בדיו", "רחוב בתלת ממד", "אנדרואיד", "סמל גיימינג", "פיקסלים"]
def icon(c, f, n=512): w = c.width; r = f[2] * w / 2; x, y = f[0] * w, f[1] * w; r = min(r, x, y, w - x); return c.crop((round(x - r), round(y - r), round(x + r), round(y + r))).resize((n, n), Image.LANCZOS)
def rounded(im, r): m = Image.new("L", (im.width * 2, im.height * 2)); ImageDraw.Draw(m).rounded_rectangle((0, 0, m.width - 1, m.height - 1), r * 2, fill=255); return im, m.resize(im.size, Image.LANCZOS)
def badge(d, x, y, t, f, r=46): d.ellipse((x - r, y - r, x + r, y + r), fill=INK); d.text((x, y), t, font=f, fill="#fff", anchor="mm")
def people():
    C, w, h, G, TOP = cards(), 640, 800, 44, 118; W = 3 * w + 4 * G; H = 2 * (h + TOP + 40) + 30; s = Image.new("RGB", (W, H), "#f4f2fa"); d = ImageDraw.Draw(s)
    for i, c in enumerate(C):
        x = W - (i % 3 + 1) * (w + G); y = 26 + (i // 3) * (h + TOP + 40); badge(d, x + w - 46, y + 52, str(i + 1), LAT(56)); d.text((x + w - 110, y + 52), TITLES[i], font=HEB(58), fill=INK, anchor="rm", direction="rtl"); im, m = rounded(cover(c, w, h, .2), 34); s.paste(im, (x, y + TOP), m)
        k = icon(c, FACE[i]); k.save(f"out/icon-{i + 1}.png"); q = 168; e = Image.new("L", (q + 16, q + 16)); ImageDraw.Draw(e).rounded_rectangle((0, 0, q + 15, q + 15), 44, fill=255); s.paste((255, 255, 255), (x + 18, y + TOP + h - q - 34), e); im, m = rounded(k.resize((q, q), Image.LANCZOS), 37); s.paste(im, (x + 26, y + TOP + h - q - 26), m)
    s.save("out/characters.png", optimize=True)
LETT = [("block", "בלוק"), ("tag", "טאג במרקר"), ("blade", "להב"), ("clean", "נקי"), ("spray", "ספריי"), ("signal", "ניאון")]
def words():
    w, h, G, TOP = 980, 490, 44, 118; W = 2 * w + 3 * G; H = 3 * (h + TOP + 30) + 40; s = Image.new("RGB", (W, H), "#f4f2fa"); d = ImageDraw.Draw(s)
    for i, (n, t) in enumerate(LETT): x = W - (i % 2 + 1) * (w + G); y = 26 + (i // 2) * (h + TOP + 30); badge(d, x + w - 46, y + 52, "אבגדהו"[i], HEB(54)); d.text((x + w - 110, y + 52), t, font=HEB(58), fill=INK, anchor="rm", direction="rtl"); im, m = rounded(Image.open(f"type-{n}.png").convert("RGB").resize((w, h), Image.LANCZOS), 34); s.paste(im, (x, y + TOP), m)
    s.save("out/letterings.png", optimize=True)
CLEAN = ["מאוזן", "כבד", "דק ורגוע", "פתוח", "שברים", "בתנועה", "דיגיטלי", "פליי"]
# where the b stands in the picture, and which colour goes with it
def clean():
    w, h, G, TOP = 980, 430, 44, 104; W = 2 * w + 3 * G; H = 4 * (h + TOP + 26) + 40; s = Image.new("RGB", (W, H), "#eceaf4"); d = ImageDraw.Draw(s); TONE = ["#6a22f2", "#ff5a1f", "#14102b", "#0fb3cf", "#ff5a1f", "#ff2f6e", "#0fb3cf", "#6a22f2"]
    for i, t in enumerate(CLEAN):
        x = W - (i % 2 + 1) * (w + G); y = 20 + (i // 2) * (h + TOP + 26); badge(d, x + w - 46, y + 50, str(i + 1), LAT(52), 42); d.text((x + w - 104, y + 50), t, font=HEB(52), fill=INK, anchor="rm", direction="rtl")
        card = Image.new("RGB", (w, h), "#fff"); a = Image.open(f"clean-cut-{i + 1}.png").convert("RGBA"); a = a.crop(a.getchannel("A").getbbox()); q = 600; a = a.resize((q, round(q * a.height / a.width)), Image.LANCZOS); card.paste(a, (330 + (650 - q) // 2, (h - a.height) // 2), a)
        ImageDraw.Draw(card).rectangle((0, 0, 330, h), fill=TONE[i]); v = Image.open(f"clean-white-{i + 1}.png").convert("RGBA"); bb = v.getchannel("A").getbbox(); v = v.crop(bb); m = v.resize((240, round(240 * v.height / v.width)), Image.LANCZOS); card.paste(m, (45, 330 - m.height // 2), m)
        al = np.asarray(v.getchannel("A")).max(0) > 20; e = int(np.argmax(~al)); e = e if e > 10 else round(v.width * .19); B = v.crop((0, 0, e, v.height)); B = B.crop(B.getchannel("A").getbbox()); B = B.resize((round(150 * B.width / B.height), 150), Image.LANCZOS); card.paste(B, (165 - B.width // 2, 60), B)
        im, m = rounded(card, 34); s.paste(im, (x, y + TOP), m)
    s.save("out/logos.png", optimize=True)
def small():
    s = Image.new("RGB", (6 * 230, 420), "#fff"); ImageDraw.Draw(s).rectangle((0, 210, s.width, 420), fill="#15121f")
    for i in range(6):
        k = Image.open(f"out/icon-{i + 1}.png")
        for j in range(2):
            for q, dx, dy in ((96, 6, 10), (72, 110, 10), (48, 110, 100), (36, 170, 100)): s.paste(k.resize((q, q), Image.LANCZOS), (i * 230 + dx, j * 210 + dy), mask(q, "round" if j == 0 else "square"))
    s.save("sheet.png")
def pick():
    W, H = 2048, 1000; s = grad(W, H, [(0, "#2a1a8e"), (.42, "#b8357f"), (.75, "#ff8a4a"), (.9, "#ffc06a")]); s.alpha_composite(pop(Image.open("plate-wide.png").convert("RGBA"), 1.06, 1.03).resize((W, H), Image.LANCZOS)); m = pop(Image.open("street.png").convert("RGBA"), 1.05, 1.03); k = 1.0 * H / m.height * 1.10; m = m.resize((round(m.width * k), round(m.height * k)), Image.LANCZOS); at = (-40, 14); g = Image.new("RGBA", s.size); g.paste((20, 6, 50, 140), at, m.getchannel("A")); s.alpha_composite(g.filter(ImageFilter.GaussianBlur(30))); full = Image.new("RGBA", s.size); full.paste(m, at); s.alpha_composite(full); s = bloom(s, .3)
    l = Image.open("cut-block.png").convert("RGBA"); l = l.crop(l.getchannel("A").getbbox()); q = 1000; l = l.resize((q, round(q * l.height / l.width)), Image.LANCZOS); at = (W - q - 90, 90); g = Image.new("RGBA", s.size); g.paste((20, 4, 60, 150), (at[0], at[1] + 18), l.getchannel("A")); s.alpha_composite(g.filter(ImageFilter.GaussianBlur(18))); s.alpha_composite(l, at); s = s.convert("RGB").resize((1024, 500), Image.LANCZOS); s.save("out/pick.png", optimize=True)
if __name__ == "__main__": [globals()[n]() for n in sys.argv[1:] or ["people", "words", "pick", "small"]]
