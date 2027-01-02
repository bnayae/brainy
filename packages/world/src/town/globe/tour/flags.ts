import { CanvasTexture, LinearFilter, type Texture } from "three";

type Paint = (c: CanvasRenderingContext2D, wide: number, high: number) => void;
/** Bands side by side, from the pole on, or one over the other. */
const bands =
  (way: "beside" | "over", ...colours: string[]): Paint =>
  (c, w, h) => {
    colours.forEach((colour, i) => {
      c.fillStyle = colour;
      const [a, b] = [i / colours.length, 1 / colours.length];
      if (way === "beside") c.fillRect(a * w, 0, b * w + 1, h);
      else c.fillRect(0, a * h, w, b * h + 1);
    });
  };
/** A band at the pole, a third of it, and two beside it, one over the other. */
const poled =
  (pole: string, high: string, low: string): Paint =>
  (c, w, h) => {
    bands("over", high, low)(c, w, h);
    c.fillStyle = pole;
    c.fillRect(0, 0, w / 3, h);
  };
/** A round spot in the middle, so high for the height of the flag. */
const spot =
  (ground: string, colour: string, high: number): Paint =>
  (c, w, h) => {
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    c.fillStyle = colour;
    c.beginPath();
    c.arc(w / 2, h / 2, (high * h) / 2, 0, Math.PI * 2);
    c.fill();
  };
/** Two triangles, and a band between them from the low corner at the pole to the far one, with an edge. */
const slanted =
  (near: string, far: string, band: string, edge: string): Paint =>
  (c, w, h) => {
    c.fillStyle = near;
    c.fillRect(0, 0, w, h);
    c.fillStyle = far;
    c.beginPath();
    c.moveTo(0, h);
    c.lineTo(w, h);
    c.lineTo(w, 0);
    c.fill();
    for (const [colour, broad] of [
      [edge, 19 / 48],
      [band, 13 / 48],
    ] as const) {
      c.strokeStyle = colour;
      c.lineWidth = h * broad;
      c.beginPath();
      c.moveTo(-w, 2 * h);
      c.lineTo(2 * w, -h);
      c.stroke();
    }
  };
/** A cross that stands nearer to the pole, with another one in it, as in Iceland and Norway: how many parts high, and where it begins. */
const cross =
  (ground: string, outer: string, inner: string, parts: number, begins: number): Paint =>
  (c, w, h) => {
    const u = h / parts;
    c.fillStyle = ground;
    c.fillRect(0, 0, w, h);
    for (const [colour, from, broad] of [
      [outer, begins, 4],
      [inner, begins + 1, 2],
    ] as const) {
      c.fillStyle = colour;
      c.fillRect(from * u, 0, broad * u, h);
      c.fillRect(0, from * u, w, broad * u);
    }
  };
/** Nine stripes, and a white cross in the corner, as in Greece. */
const striped =
  (colour: string, white: string): Paint =>
  (c, w, h) => {
    const u = h / 9;
    for (let i = 0; i < 9; i++) {
      c.fillStyle = i % 2 ? white : colour;
      c.fillRect(0, i * u, w, u + 1);
    }
    c.fillStyle = colour;
    c.fillRect(0, 0, 5 * u, 5 * u);
    c.fillStyle = white;
    c.fillRect(2 * u, 0, u, 5 * u);
    c.fillRect(0, 2 * u, 5 * u, u);
  };
/** The flag of each country, and how wide it is for its height. One without `paint` has its own picture: see lands.ts. */
export const flags: Readonly<Record<string, { wide: number; paint?: Paint }>> = {
  PE: { wide: 1.5, paint: bands("beside", "#d61426", "#faf7f0", "#d61426") },
  JP: { wide: 1.5, paint: spot("#faf7f0", "#bc002d", 0.6) },
  EG: { wide: 1.5 },
  BR: { wide: 10 / 7 },
  TZ: { wide: 1.5, paint: slanted("#1eb53a", "#00a3dd", "#111111", "#fcd116") },
  IS: { wide: 25 / 18, paint: cross("#02529c", "#faf7f0", "#dc1e35", 18, 7) },
  GR: { wide: 1.5, paint: striped("#0d5eaf", "#faf7f0") },
  NO: { wide: 22 / 16, paint: cross("#ba0c2f", "#faf7f0", "#00205b", 16, 6) },
  NL: { wide: 1.5, paint: bands("over", "#ad1d25", "#faf7f0", "#1e4785") },
  US: { wide: 1.9 },
  CA: { wide: 2 },
  MX: { wide: 7 / 4 },
  MG: { wide: 1.5, paint: poled("#faf7f0", "#f9423a", "#00843d") },
  MN: { wide: 2 },
  AU: { wide: 2 },
  NZ: { wide: 2 },
};

const HIGH = 256;
/** A flag as a picture. */
export function cloth({ wide, paint }: { wide: number; paint: Paint }): Texture {
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(HIGH * wide);
  canvas.height = HIGH;
  const c = canvas.getContext("2d");
  if (c) paint(c, canvas.width, canvas.height);
  const t = new CanvasTexture(canvas);
  t.minFilter = LinearFilter;
  t.generateMipmaps = false;
  return t;
}
