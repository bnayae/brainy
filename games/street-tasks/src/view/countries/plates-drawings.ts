import { divide } from "@brainy/language";
import { figures } from "@brainy/world/town/plays";

type Draw = (c: CanvasRenderingContext2D, size: number) => void;
/** As lines in a box of 24. */
const LINES: Readonly<Record<string, string>> = {
  apart: "M10 12H2.500M6 8.500 2.500 12 6 15.500M14 12h7.500M18 8.500l3.500 3.500-3.500 3.500",
  together: "M2.500 12H10M6.500 8.500 10 12l-3.500 3.500M21.500 12H14M17.500 8.500 14 12l3.500 3.500",
  aside: "M8.500 20V4.500M5 8l3.500-3.500L12 8M15.500 4v15.500M12 16l3.500 3.500L19 16",
  rift: "M2 8h6l2 11h4l2-11h6",
  mount: "M2 19 9 6.500l3.500 5.500L15 8l7 11zM7 10.500l2 1.500 1.500-1.500",
  broken: "M2 9h9M2 15h9M13 5.500h9M13 11.500h9M12 2.500v19",
  sea: "M2.500 8c3-3 6-3 9.500 0s6.500 3 9.500 0M2.500 14c3-3 6-3 9.500 0s6.500 3 9.500 0M12 17v5M9.500 20l2.500 2.500 2.500-2.500",
  none: "M6 9.500h12M6 14.500h12",
  land: "M2 15 8 6l3.500 5L14 8l8 7zM12 17v5M9.500 20l2.500 2.500 2.500-2.500",
  folds: "M2.500 17c3 0 3-10 5-10s2 7 4.500 7 2.500-9 4.500-9 2 12 5 12",
  snow: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9",
  wind: "M3 9h11a2.700 2.700 0 1 0-2.600-3.500M3 13h15a2.700 2.700 0 1 1-2.600 3.500M3 17h8",
  gap: "M12 21V8M8 12l4-4 4 4M4 4v17M20 4v17",
  rain: "M7 13a4 4 0 1 1 1-7.800A5 5 0 0 1 17.500 7 3.200 3.200 0 0 1 17 13M8.500 16.500l-1 3M12.500 16.500l-1 3M16.500 16.500l-1 3",
  digs: "M3 20c2-5 5-5 9-5s7 0 9 5M8 11.500v.1M12 8v.1M16 11.500v.1M12 12v.1",
  slides: "M3 8h15M14.500 4.500 18 8l-3.500 3.500M21 16H6M9.500 12.500 6 16l3.500 3.500",
  old: "M12 7.500V12l3 2M12 3.500a8.500 8.500 0 1 0 0 17a8.500 8.500 0 1 0 0-17z",
  car: "M3 16v-3.500l3-.5 2.500-4h6l3 4 3.500.700V16M3 16h18M7 18.500v.1M17 18.500v.1",
  heavy: "M8 9h8l3 11H5zM12 9a2.700 2.700 0 1 0 0-5.400A2.700 2.700 0 1 0 12 9",
  wet: "M12 3c4 5 6 7.500 6 11a6 6 0 0 1-12 0c0-3.500 2-6 6-11z",
  low: "M4 19h16M12 4v11M8 11l4 4 4-4",
  melts: "M12 21V9M8.500 12.500 12 9l3.500 3.500M4 21h16M8 5.500c1.300-1.500 2.700-1.500 4 0s2.700 1.500 4 0",
  sun: "M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M18.700 5.300l-1.400 1.400M6.700 17.300l-1.400 1.400",
  high: "M2.500 20 12 4l9.500 16zM12 16.500V10M9.800 12 12 9.800l2.200 2.200",
  edge: "M13 2.500 9.500 7l4 3.500-4 4 3.500 3-2 4M3.500 5v14M20.500 5v14",
  beach: "M2.500 17c3-3 6-3 9.500 0s6.500 3 9.500 0M4 12c4-5 9-7 16-7",
  hot: "M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0zM17.500 6h3M17.500 9.500h3",
};
/** In the near half of a circle, so whoever stands there doesn't hide it. */
export function drawingOf(what: string): Draw | undefined {
  if (what.startsWith("="))
    return (c, w) =>
      figures(c, what.slice(1).replace(":", divide), w / 2, w * 0.62, w * 0.5, { most: w * 0.8 });
  const lines = LINES[what];
  if (!lines) return undefined;
  return (c, size) => {
    c.save();
    c.translate(size * 0.22, size * 0.29);
    c.scale((size * 0.56) / 24, (size * 0.56) / 24);
    c.lineWidth = 2.1;
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = "#fffaf0";
    c.stroke(new Path2D(lines));
    c.restore();
  };
}
