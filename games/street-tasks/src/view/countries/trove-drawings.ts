import { figures } from "@brainy/world/town/plays";
import type { trove } from "../../logic";

type Draw = (c: CanvasRenderingContext2D, size: number) => void;
const TURNS: Readonly<Record<trove.Side, number>> = { north: 0, east: 1, south: 2, west: 3 };
const LINES: Readonly<Record<string, string>> = {
  turned: "M20 12a8 8 0 1 1-2.500-5.800M18 2.500v4h-4M12 15.500v-7M9 11l3-3 3 3",
  old: "M5 6.500 9.500 4.500l5 2 4.500-2v13l-4.500 2-5-2-4.500 2zM9.500 4.500v13M14.500 6.500v13",
  large: "M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6",
};
/** An arrow to a side, as it is on the ground: the north is where the street goes. */
function arrow(c: CanvasRenderingContext2D, side: trove.Side, x: number, y: number, size: number) {
  c.save();
  c.translate(x, y);
  c.rotate((TURNS[side] * Math.PI) / 2);
  c.lineWidth = size * 0.13;
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = "#fffaf0";
  c.beginPath();
  c.moveTo(0, size * 0.42);
  c.lineTo(0, -size * 0.4);
  c.moveTo(-size * 0.28, -size * 0.1);
  c.lineTo(0, -size * 0.4);
  c.lineTo(size * 0.28, -size * 0.1);
  c.stroke();
  c.restore();
}
/** In the near half of a circle, so whoever stands there doesn't hide it. */
export function drawingOf(reason: trove.Reason): Draw | null {
  if (typeof reason !== "string")
    return (c, size) => {
      const wide = size * 0.4;
      for (const [i, { side, many }] of reason.entries()) {
        const x = size / 2 + (i - (reason.length - 1) / 2) * wide;
        arrow(c, side, x - wide * 0.22, size * 0.6, size * 0.28);
        figures(c, `${many}`, x + wide * 0.27, size * 0.6, size * 0.36);
      }
    };
  if (reason.startsWith("="))
    return (c, w) => figures(c, reason.slice(1), w / 2, w * 0.62, w * 0.5, { most: w * 0.78 });
  if (reason in TURNS) return (c, size) => arrow(c, reason as trove.Side, size / 2, size * 0.58, size * 0.46);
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
