"""python door.py   The house of the times table gets a door in its middle shop: the painted door of a neighbour, in its true size."""
from PIL import Image
far, tab = Image.open("painted/far.webp").convert("RGB"), Image.open("painted/table.webp").convert("RGB"); F, T = 2720 / 35.0, 1752 / 33.5      # pixels in a metre
W, H = far.size; x0, x1 = 5 + round(381 / 1500 * W), round(489 / 1500 * W) - 6; y1 = round(H * .68 + 247 / 270 * H * .32); y0 = round(H * .68 + 140 / 270 * H * .32); d = far.crop((x0, y0, x1, y1)); k = T / F * 1.12; d = d.resize((round(d.width * k), round(d.height * k)), Image.LANCZOS)
W2, H2 = tab.size; cx = round(781 / 1500 * W2); foot = round(H2 * .80 + 278 / 400 * H2 * .20); tab.paste(d, (cx - d.width // 2, foot - d.height)); tab.save("painted/table.webp", quality=92); print(d.size, cx, foot)
