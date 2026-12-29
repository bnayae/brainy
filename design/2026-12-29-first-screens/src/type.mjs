// The letters: Fredoka and Rubik, and how a fraction is written.
import { createRequire } from "node:module";
import { GlobalFonts } from "@napi-rs/canvas";

const require = createRequire(import.meta.url);
for (const [name, weights] of [
  ["fredoka", [400, 500, 600, 700]],
  ["rubik", [400, 500, 700]],
])
  for (const w of weights)
    for (const s of ["hebrew", "latin"])
      GlobalFonts.registerFromPath(
        require.resolve(`@fontsource/${name}/files/${name}-${s}-${w}-normal.woff2`),
        `${name[0].toUpperCase()}${s[0]}${w}`,
      );
export const title = (px, w = 600) => `${px}px Fh${w}, Fl${w}`;
export const body = (px, w = 400) => `${px}px Rh${w}, Rl${w}`;

/** Paints a fraction, one number over the other. */
export function fraction(x, top, bottom, cx, cy, size, color, font = title) {
  x.fillStyle = color;
  x.textAlign = "center";
  x.textBaseline = "alphabetic";
  x.direction = "ltr";
  x.font = font(size, 700);
  x.fillText(String(top), cx, cy - size * 0.16);
  x.fillText(String(bottom), cx, cy + size * 0.88);
  x.fillRect(cx - size * 0.4, cy - size * 0.045, size * 0.8, size * 0.1);
}
