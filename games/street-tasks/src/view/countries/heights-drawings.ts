import { divide } from "@brainy/language";
import { figures } from "@brainy/world/town/plays";
import { heights, type Island } from "../../logic";

type Draw = (c: CanvasRenderingContext2D, size: number) => void;
/** What each height is painted with, from the beach up to the snow, and the line between them. The island has the same. */
const COLORS = [
  [176, 198, 112],
  [205, 196, 132],
  [207, 180, 116],
  [184, 142, 98],
  [156, 128, 116],
  [244, 246, 250],
] as const;
const SEA = [70, 138, 178] as const;
const LINE = [70, 40, 36] as const;
const CELLS = 168;
/** What is drawn in a circle stays inside its line. */
const INSIDE = 0.455;

/** The island from above, as a map with a line at each height. */
export const mapOf = (tops: Island): Draw => {
  let made: HTMLCanvasElement | null = null;
  return (c, size) => {
    made ??= paint(tops);
    c.drawImage(made, size * (0.5 - INSIDE), size * (0.5 - INSIDE), size * INSIDE * 2, size * INSIDE * 2);
  };
};
function paint(tops: Island) {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = CELLS;
  const c = canvas.getContext("2d");
  if (!c) return canvas;
  const data = c.createImageData(CELLS, CELLS);
  // The island is wider than it is deep, and lies in the middle of the circle.
  const at = (i: number) => (i / (CELLS - 1)) * 2 - 1;
  const high = (x: number, y: number) => heights.heightOf(tops, at(x) * 1.02, at(y) * 1.33);
  const wide = 1.35;
  for (let y = 0; y < CELLS; y++)
    for (let x = 0; x < CELLS; x++) {
      const h = high(x, y);
      const step = Math.hypot(high(x + 1, y) - h, high(x, y + 1) - h) || 1e-4;
      const near = h < 0.5 ? Math.abs(h) : Math.abs(h - Math.round(h));
      const line = Math.min(1, Math.max(0, wide + 0.5 - near / step));
      const land = h < 0 ? SEA : (COLORS[Math.min(5, h > 4.8 ? 5 : Math.floor(h))] ?? SEA);
      const r = Math.hypot(at(x), at(y)) * (CELLS / 2);
      const i = (y * CELLS + x) * 4;
      for (let k = 0; k < 3; k++) data.data[i + k] = (land[k] ?? 0) * (1 - line) + (LINE[k] ?? 0) * line;
      data.data[i + 3] = 255 * Math.min(1, Math.max(0, CELLS / 2 - r));
    }
  c.putImageData(data, 0, 0);
  return canvas;
}
/** The same island for whoever looks at it from before it. */
export const sideOf =
  (tops: Island): Draw =>
  (c, size) => {
    const N = 64;
    const top = Array.from({ length: N + 1 }, (_, i) => {
      let h = 0;
      for (let k = 0; k <= 24; k++) h = Math.max(h, heights.heightOf(tops, (i / N) * 2 - 1, k / 12 - 1));
      return h;
    });
    const [low, step] = [size * 0.74, size * 0.108];
    const x = (i: number) => size * (0.13 + (0.74 * i) / N);
    c.beginPath();
    c.moveTo(x(0), low);
    top.forEach((h, i) => void c.lineTo(x(i), low - h * step));
    c.lineTo(x(N), low);
    c.closePath();
    c.fillStyle = "#fffaf0";
    c.fill();
    c.strokeStyle = "#fffaf0";
    c.lineWidth = size * 0.022;
    c.lineCap = c.lineJoin = "round";
    c.stroke();
  };
const LINES: Readonly<Record<string, string>> = {
  level: "M3 18.500 9.500 6l4 6.500 2.500-3.500 5 9.500M3.500 13.500h17",
  path: "M6 21c0-5 11-4 11-9S8 9 8 3",
  river: "M3 7c3-3 6-3 9 0s6 3 9 0M3 12.500c3-3 6-3 9 0s6 3 9 0M3 18c3-3 6-3 9 0s6 3 9 0",
  dense: "M4 4v16M8 4v16M12 4v16M16 4v16M20 4v16",
  wide: "M3 4v16M12 4v16M21 4v16",
  long: "M3 12h18M6.500 8.500 3 12l3.500 3.500M17.500 8.500 21 12l-3.500 3.500",
  even: "M4 4v11M9.300 4v11M14.700 4v11M20 4v11M4 20h16",
  color: "M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11z",
  flag: "M6 21V3.500l12 4-12 4.500",
  count: "M4 19h5v-5h5V9h6",
  broad: "M3 18h18M5 14h14M5 14l2-3M19 14l-2-3",
  paper: "M5 4h14v16H5zM8.500 8.500h7M8.500 12h7",
};
/** In the near half of a circle, so whoever stands there doesn't hide it. */
export function drawingOf(reason: string): Draw | null {
  if (reason.startsWith("="))
    return (c, w) =>
      figures(c, reason.slice(1).replace(":", divide), w / 2, w * 0.62, w * 0.5, { most: w * 0.8 });
  const lines = LINES[reason];
  if (!lines) return null;
  return (c, size) => {
    c.save();
    c.translate(size * 0.24, size * 0.3);
    c.scale((size * 0.52) / 24, (size * 0.52) / 24);
    c.lineWidth = 2.1;
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    c.stroke(new Path2D(lines));
    c.restore();
  };
}
