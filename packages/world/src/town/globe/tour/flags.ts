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
/** The flag of each country, and how wide it is for its height. */
export const flags: Readonly<Record<string, { wide: number; paint: Paint }>> = {
  PE: { wide: 1.5, paint: bands("beside", "#d61426", "#faf7f0", "#d61426") },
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
