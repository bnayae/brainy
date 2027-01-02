/** Lines of a picture that is 24 by 24: on the button and in the guide. */
export const lines = {
  /** A push forward. */
  dash: "M4 5l7 7-7 7M11 5l7 7-7 7",
  /** To hold on to the wall. */
  hold: "M17 3v18M21 3v18M3 12h10M9.500 8.500 13 12l-3.500 3.500",
  /** Out between two cells. */
  push: "M14 2.500c4 2 4 5 0 7M14 21.500c4-2 4-5 0-7M3 12h17M16.500 8.500 20 12l-3.500 3.500",
  flow: "M3 7c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0M3 12.500c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0",
  spark:
    "M12 3c.500 5.500 3.500 8.500 9 9-5.500.500-8.500 3.500-9 9-.500-5.500-3.500-8.500-9-9 5.500-.500 8.500-3.500 9-9",
  narrow: "M3 3c7 0 8 6 18 6M3 21c7 0 8-6 18-6M5 12h.1M10 12h.1M15 12h.1M20 12h.1",
  gap: "M14 2.500c4 2 4 5 0 7M14 21.500c4-2 4-5 0-7M3 12h17M16.500 8.500 20 12l-3.500 3.500",
  true: "M12 3a9 9 0 1 0 .010 0M12 11v5.500M12 7.500v.1",
} as const;
export type Line = keyof typeof lines;

export const Drawn = ({ d, className }: { d: Line; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={lines[d]} strokeWidth="1.700" />
  </svg>
);
