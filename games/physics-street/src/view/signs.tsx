import type { Idea, Layer } from "../logic";

/** What is drawn in the guide and on the map. Lines of a picture that is 24 by 24. */
export const lines = {
  pull: "M12 3v10M8.500 9.500 12 13l3.500-3.500M3 20.500c2.500-3 5.500-4.300 9-4.300s6.500 1.300 9 4.300",
  same: "M7 4.500a2 2 0 1 0 .01 0M17 3.500a3 3 0 1 0 .01 0M7 12v6M17 12v6M4.800 16 7 18.200 9.200 16M14.800 16l2.200 2.200 2.200-2.200M4 21.500h16",
  air: "M19 4C11 4 6 9 6 15.500c6.500 0 12-4 13-11.500M4 20.500 13 11",
  float:
    "M3 13c1.500-1.600 3-1.600 4.500 0s3 1.600 4.500 0 3-1.600 4.500 0 3 1.600 4.500 0M3 18c1.500-1.600 3-1.600 4.500 0s3 1.600 4.500 0 3-1.600 4.500 0 3 1.600 4.500 0M12 4.500a3 3 0 1 0 .01 0",
  slope: "M3 20h18M4.500 19 20 9M9.800 15.500l-2.300-3.600 4.200-2.700 2.300 3.600",
  steps: "M6 3v2M6 7.500v4M6 14v7M12 4h7M12 9.500h7M12 20.500h7",
  pair: "M12 12h8.500M17 8.500l3.500 3.500L17 15.500M12 12H3.500M7 8.500 3.500 12 7 15.500M12 5.500v13",
  around: "M12 8.500a3.500 3.500 0 1 0 .01 0M12 3a9 9 0 1 1-8.500 6M3.500 4.500V9H8",
} as const;
/** What is drawn in the points at both sides. */
export const ideas: Record<Idea, string> = {
  push: "M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0",
  air: "M8 14a3.500 3.500 0 1 0 .01 0M16 5a4 4 0 1 0 .01 0M17 17a2 2 0 1 0 .01 0",
  fall: "M12 3.500v11M8 11l4 4 4-4M4 20h16",
  size: "M4 5h7v7H4zM13 12h7v7h-7zM4 15.500h6M14 8.500h6",
  weight: "M6 9h12l2 11H4zM12 9a2.800 2.800 0 1 0-.01 0",
  shape: "M3 14h18l-3 5H6zM12 14V4l6 7h-6",
  rub: "M3 16l3-3 3 3 3-3 3 3 3-3 3 3M3 8.500l3 3 3-3 3 3 3-3 3 3 3-3",
  pulls: "M3.500 12h7M6.500 9l-3 3 3 3M20.500 12h-7M17.500 9l3 3-3 3",
  begin: "M5 6.500v11M10 6.500l9 5.500-9 5.500z",
  layers: "M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500",
  angle: "M20 19H4L17.500 5.500M12 19a8 8 0 0 0-2.400-5.600",
  loads: "M4 10h16v10H4zM4 15h16M8 10a2.500 2.500 0 0 1 4-2 2.500 2.500 0 0 1 4 2",
  pair: lines.pair,
  gas: "M3 9h10.500a2.700 2.700 0 1 0-2.600-3.400M3 13h15a2.800 2.800 0 1 1-2.700 3.500M3 17h7.500a2.200 2.200 0 1 1-2.100 2.800",
  moves:
    "M4 15h11v-5H4zM6.500 18.200a1.600 1.600 0 1 0 .01 0M12.500 18.200a1.600 1.600 0 1 0 .01 0M18 9h3M17.500 12.500H21M18 16h3",
  aim: "M4 12h16M15 7l5 5-5 5",
  brick: "M4 5h16v14H4zM4 9.700h16M4 14.300h16M9 5v4.700M15 5v4.700M12 9.700v4.600M9 14.300V19M15 14.300V19",
  tug: "M12 3.500v11M8 11l4 4 4-4M4 20h16",
  arrows: "M8 20V5M5 8l3-3.500L11 8M16 5v9M13.500 11.500 16 14l2.500-2.500",
  soil: "M12 3v8M9 8.500l3 3 3-3M4 14.500h16M6 19l2.500-4.500M11 19l2.500-4.500M16 19l2.500-4.500",
  metre: "M3 8h18v8H3zM6.500 8v3.500M10 8v5M13.500 8v3.500M17 8v5",
  flip: "M8 4v16M4.500 16.500 8 20l3.500-3.500M16 20V4M12.500 7.500 16 4l3.500 3.500",
  share: "M12 3.500a8.500 8.500 0 1 0 8.500 8.500H12zM15.500 3.500v5h5a5.500 5.500 0 0 0-5-5z",
  mass: "M7 9h10l3 10H4zM12 9a2.500 2.500 0 1 0-.01 0",
};
/** What is written at the mark that each surface leaves. */
export const layerNames: Record<Layer, string> = {
  ...{ ice: "קרח", wood: "עץ", rubber: "גומי" },
  ...{ smooth: "חלק", rough: "מחוספס", coarse: "גס" },
};
const check = "M5 12.500l4.700 4.700L19.500 7.300";

export const Drawn = ({ d, className }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} strokeWidth="1.700" />
  </svg>
);
/** One is pushed up from the ground. */
export const jump = <Drawn d="M12 16.500V4M7.500 8.500 12 4l4.500 4.500M5 20h14" />;
/** Choosing what one stands on. */
export const choose = <Drawn d={check} />;
/** A way to another subject: two rings that hold each other. */
export const Rings = () => (
  <svg className="ps-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);
