type Draw = (c: CanvasRenderingContext2D, size: number) => void;

/** Why the map shows it so, and the ways between two cities, as lines in a box of 24. */
const LINES: Readonly<Record<string, string>> = {
  ends: "M12 9V3M8.500 6 12 2.500 15.500 6M12 15v6M8.500 18l3.500 3.500 3.500-3.500M4 12h16",
  ice: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500",
  old: "M5 6.500 9.500 4.500l5 2 4.500-2v13l-4.500 2-5-2-4.500 2zM9.500 4.500v13M14.500 6.500v13",
  far: "M4 19h16M12 15V4M8 8l4-4 4 4",
  near: "M4 19h16M12 4v11M8 11l4 4 4-4",
  cold: "M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM17.500 6h3M17.500 9.500h3",
  globe: "M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17zM5 15c3-6.500 9-8.500 14-6",
  wind: "M3 9h11a2.700 2.700 0 1 0-2.600-3.500M3 13h15a2.700 2.700 0 1 1-2.600 3.500M3 17h8",
  hills: "M2.500 19 9 7l4.500 8M11.500 11.500 15 6.500l6.500 12.500zM2.500 19h19",
  line: "M12 3v18M12 5.500a.5.5 0 1 0 0-.1M8 8.500h8M8 15.500h8",
  close: "M3 12h6M6.500 9l3 3-3 3M21 12h-6M17.500 9l-3 3 3 3",
  land: "M3 18c3-3 6-3 9 0s6 3 9 0M7 12l5-7 5 7M12 5v9",
  round: "M3.500 17.500C7 6 17 6 20.500 17.500",
  straight: "M3.500 12h17",
};
/** In the near half of a circle, so whoever stands there doesn't hide it. */
export const drawingOf = (what: string, color = "#fffaf0"): Draw | null => {
  const lines = LINES[what];
  if (!lines) return null;
  return (c, size) => {
    c.save();
    c.translate(size * 0.24, size * 0.3);
    c.scale((size * 0.52) / 24, (size * 0.52) / 24);
    c.lineWidth = 2.1;
    c.lineCap = "round";
    c.lineJoin = "round";
    c.strokeStyle = color;
    c.stroke(new Path2D(lines));
    c.restore();
  };
};
