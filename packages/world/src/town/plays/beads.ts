import { INK } from "./garden";

type Draw = CanvasRenderingContext2D;
/** The lights that a protein may give. `faint`: so weak that one hardly sees it. */
export const LIGHTS = { green: "#5dff8e", blue: "#4f9dff", cyan: "#43e6f5", faint: "#6f74ff" } as const;
export type LightName = keyof typeof LIGHTS;
/** The colours of the links, so that one knows each again. Nature has none for them, and the name stands beside it. */
const HUES: Readonly<Record<string, string>> = {
  S: "#5fc6c0",
  Y: "#f0a04c",
  G: "#b98af0",
  H: "#6f9cf5",
  F: "#e88aa8",
  L: "#a9c95e",
  I: "#d7b45c",
  W: "#e57a62",
  V: "#8fb0c8",
  A: "#c9a98c",
  R: "#7f8fe8",
  N: "#79c79a",
  D: "#e06f86",
  C: "#e3cf62",
  E: "#d98058",
  Q: "#6bb7a4",
  K: "#8a9be0",
  M: "#cdb24e",
  P: "#b7a0c9",
  T: "#74bfd0",
};
export const hueOfLink = (link: string) => HUES[link] ?? "#8fb0c8";

/** A link as a round bead, with a light around it if it gives one. */
export function bead(c: Draw, x: number, y: number, r: number, hue: string, light?: string) {
  c.save();
  if (light) {
    c.fillStyle = c.shadowColor = light;
    c.shadowBlur = r * 1.6;
    for (let i = 0; i < 3; i++) {
      c.beginPath();
      c.arc(x, y, r * 0.98, 0, 7);
      c.fill();
    }
    c.shadowBlur = 0;
  }
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.4, 0, x, y, r * 1.05);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.25, hue);
  g.addColorStop(0.7, hue);
  g.addColorStop(1, "#1b2740");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.lineWidth = r * 0.07;
  c.strokeStyle = INK;
  c.stroke();
  c.restore();
}
/** A ring of so many corners around a point. */
function corners(c: Draw, x: number, y: number, r: number, many: number, from = -Math.PI / 2) {
  c.beginPath();
  for (let i = 0; i < many; i++) {
    const a = from + (i / many) * Math.PI * 2;
    c.lineTo(x + r * Math.cos(a), y + r * Math.sin(a));
  }
  c.closePath();
  c.stroke();
}
/** The ring that the side of a link has: six corners, five, or both joined. Only four of the twenty have such a ring. */
export function ring(c: Draw, x: number, y: number, r: number, link: string) {
  if (!"YFHW".includes(link) || !link) return;
  c.save();
  c.lineJoin = "round";
  for (const [hue, wide] of [
    [INK, 0.16],
    ["#ffffff", 0.09],
  ] as const) {
    c.strokeStyle = hue;
    c.lineWidth = r * wide;
    if (link === "W") {
      // They share one side.
      const a = r * 0.36;
      const b = a / (2 * Math.sin(Math.PI / 5));
      const to = (a * Math.sqrt(3)) / 2 + b * Math.cos(Math.PI / 5);
      const mid = x - to / 2;
      corners(c, mid, y, a, 6);
      corners(c, mid + to, y, b, 5, Math.PI - Math.PI / 5);
    } else corners(c, x, y, r * 0.52, link === "H" ? 5 : 6);
  }
  c.restore();
}
