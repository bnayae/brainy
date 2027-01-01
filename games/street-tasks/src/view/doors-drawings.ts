import { figures } from "@brainy/world/town/plays";

type Draw = (c: CanvasRenderingContext2D, size: number) => void;
const LINES: Readonly<Record<string, string>> = {
  // To go through: an arrow that goes on, out of the circle.
  go: "M12 21V5M5 11.500 12 4.500l7 7",
  sides: "M12 3 21 9.500 17.500 20h-11L3 9.500zM12 8v5M12 16v.2",
  equal: "M5 9h14M5 15h14",
  point: "M4 20 12 4l8 16",
  bent: "M5 20V11a7 7 0 0 1 14 0v9z",
  open: "M5 5v15h14V5",
  many: "M8.500 3h7L21 8.500v7L15.500 21h-7L3 15.500v-7z",
};
const stroke =
  (lines: string, [x, y, k]: readonly [number, number, number]): Draw =>
  (c, size) => {
    c.save();
    c.translate(size * x, size * y);
    c.scale((size * k) / 24, (size * k) / 24);
    c.lineWidth = 2.1;
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    c.stroke(new Path2D(lines));
    c.restore();
  };
/** What lies in the circle before each door. */
export const go = stroke(LINES.go as string, [0.3, 0.36, 0.4]);
/** In the near half of a circle, so whoever stands there doesn't hide it. */
export function drawingOf(reason: string): Draw | null {
  if (reason.startsWith("="))
    return (c, w) => figures(c, reason.slice(1), w / 2, w * 0.64, w * 0.36, { most: w * 0.78 });
  // How many sides the one of this name has would say it already, so there is only the name.
  if (reason.startsWith("#")) return null;
  const lines = LINES[reason];
  return lines ? stroke(lines, [0.25, 0.3, 0.5]) : null;
}
