type Draw = (c: CanvasRenderingContext2D, size: number) => void;

/** Why a clock isn't with the sun, as lines in a box of 24. */
const LINES: Readonly<Record<string, string>> = {
  chosen: "M6 21V4M6 5h11.500l-2.500 4 2.500 4H6",
  broken: "M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17zM12 7v5M9 14.500l6-5M9 9.500l6 5",
  fast: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2.500v2.500M12 19v2.500M2.500 12H5M19 12h2.500M5.300 5.300 7 7M17 17l1.700 1.700M5.300 18.700 7 17M17 7l1.700-1.700",
};
/** In the near half of a circle, so whoever stands there doesn't hide it. */
export const drawingOf = (reason: string): Draw | null => {
  const lines = LINES[reason];
  if (!lines) return null;
  return (c, size) => {
    c.save();
    c.translate(size * 0.24, size * 0.3);
    c.scale((size * 0.52) / 24, (size * 0.52) / 24);
    c.lineWidth = 2;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    c.stroke(new Path2D(lines));
    c.restore();
  };
};
