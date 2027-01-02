import { CARD } from "@brainy/game-sdk";

/** What every drawing on the back of a card is made with. Counted in the units of a card. */
export type Ink = CanvasRenderingContext2D;
export const INK = "#130c1f";
export const clamp = (v: number, from = 0, to = 1) => Math.min(to, Math.max(from, v));
export const mix = (a: number, b: number, k: number) => a + (b - a) * k;
export const soft = (from: number, to: number, at: number) => {
  const k = clamp((at - from) / (to - from));
  return k * k * (3 - 2 * k);
};

/** Words that are read on any picture. A formula is read from the left. */
export function words(
  x: Ink,
  text: string,
  at: [number, number],
  size: number,
  colour = "#fff",
  ltr = false,
) {
  const family = getComputedStyle(document.documentElement).getPropertyValue("--font-text");
  x.save();
  x.font = `${ltr ? 700 : 600} ${size}px ${family || "sans-serif"}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.direction = ltr || document.dir === "ltr" ? "ltr" : "rtl";
  x.fillStyle = colour;
  x.shadowColor = "rgba(8, 12, 22, 0.85)";
  x.shadowBlur = 14;
  x.fillText(text, ...at);
  x.fillText(text, ...at);
  x.restore();
}
export function arrow(x: Ink, [a, b]: [number, number], [c, d]: [number, number]) {
  const q = Math.atan2(d - b, c - a);
  x.save();
  x.shadowColor = "rgba(8, 12, 22, 0.7)";
  x.shadowBlur = 10;
  x.lineWidth = 2.8;
  x.strokeStyle = "#fff";
  x.lineCap = x.lineJoin = "round";
  x.beginPath();
  x.moveTo(a, b);
  x.lineTo(c, d);
  x.moveTo(c - 7 * Math.cos(q - 0.6), d - 7 * Math.sin(q - 0.6));
  x.lineTo(c, d);
  x.lineTo(c - 7 * Math.cos(q + 0.6), d - 7 * Math.sin(q + 0.6));
  x.stroke();
  x.restore();
}
/** A little dark above and much of it below, so that the name and the words are read. */
export function shade(x: Ink, from = 288) {
  const { w, h } = CARD;
  const low = x.createLinearGradient(0, from, 0, from + 56);
  low.addColorStop(0, "rgba(20, 12, 30, 0)");
  low.addColorStop(1, "rgba(20, 12, 30, 0.92)");
  x.fillStyle = low;
  x.fillRect(0, from, w, h - from);
  const top = x.createLinearGradient(0, 0, 0, 62);
  top.addColorStop(0, "rgba(12, 10, 30, 0.55)");
  top.addColorStop(1, "rgba(12, 10, 30, 0)");
  x.fillStyle = top;
  x.fillRect(0, 0, w, 62);
}
/** The picture of the card behind a drawing: out of focus and in the shade. It is made once, for a blur is slow. */
export function behind(picture: HTMLImageElement): HTMLCanvasElement {
  const { w, h } = CARD;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const x = c.getContext("2d") as Ink;
  x.filter = "blur(5px) brightness(0.62) saturate(0.95)";
  x.drawImage(picture, -w * 0.06, -h * 0.06, w * 1.12, h * 1.12);
  return c;
}
