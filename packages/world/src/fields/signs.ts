import type { Draw } from "../yard/site";

const start = (c: CanvasRenderingContext2D, w: number, line: string, fill: string) => {
  c.scale(w / 100, w / 100);
  c.strokeStyle = line;
  c.fillStyle = fill;
  c.lineCap = c.lineJoin = "round";
  c.lineWidth = 6;
};
const way = (c: CanvasRenderingContext2D, points: readonly (readonly [number, number])[], closed = false) => {
  c.beginPath();
  points.forEach(([x, y], i) => {
    if (i) c.lineTo(x, y);
    else c.moveTo(x, y);
  });
  if (closed) c.closePath();
};
/** Half a rectangle that goes over to the other half. */
export const foldDrawing =
  (line: string, fill: string): Draw =>
  (c, w) => {
    start(c, w, line, fill);
    way(
      c,
      [
        [16, 74],
        [84, 74],
        [84, 30],
      ],
      true,
    );
    c.fill();
    c.stroke();
    c.setLineDash([6, 9]);
    way(c, [
      [16, 74],
      [16, 30],
      [84, 30],
    ]);
    c.stroke();
    c.setLineDash([]);
    c.beginPath();
    c.arc(50, 50, 19, Math.PI * 1.02, Math.PI * 1.78);
    c.stroke();
    way(c, [
      [53, 31],
      [66, 38],
      [62, 23],
    ]);
    c.stroke();
  };
/** Two parts that are pushed together. */
export const joinDrawing =
  (line: string, fill: string): Draw =>
  (c, w) => {
    start(c, w, line, fill);
    for (const x of [12, 64]) {
      c.beginPath();
      c.roundRect(x, 24, 24, 52, 3);
      c.fill();
      c.stroke();
    }
    way(c, [
      [40, 41],
      [48, 50],
      [40, 59],
    ]);
    c.stroke();
    way(c, [
      [60, 41],
      [52, 50],
      [60, 59],
    ]);
    c.stroke();
  };
/** How long a side is, on a small sign of two boards, like the ones in the drawing. */
export const woodenSign =
  (text: string, ink: string, inked: boolean, font: string): Draw =>
  (c, w, h) => {
    c.lineJoin = "round";
    const board = (y: number, tall: number, lean: number, color: string) => {
      c.beginPath();
      c.moveTo(7, y + lean);
      c.lineTo(w - 6, y);
      c.lineTo(w - 8, y + tall - lean);
      c.lineTo(9, y + tall);
      c.closePath();
      c.fillStyle = inked ? "#ffffff" : color;
      c.fill();
      c.lineWidth = 5;
      c.strokeStyle = ink;
      c.stroke();
    };
    board(8, h * 0.44, 2, "#a8743f");
    board(h * 0.5, h * 0.44, -2, "#95632f");
    c.font = `700 ${h * 0.8}px ${font}`;
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.lineWidth = inked ? 12 : 11;
    c.strokeStyle = inked ? "#ffffff" : "#3a2210";
    c.strokeText(text, w / 2, h / 2 + h * 0.06);
    c.fillStyle = inked ? "#111111" : "#fffaf0";
    c.fillText(text, w / 2, h / 2 + h * 0.06);
  };
