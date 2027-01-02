import type { Idea } from "../logic";

/** What is drawn in the guide and on the map. Lines of a picture that is 24 by 24. */
export const lines = {
  mine: "M3 20.500h18M5.500 20.500V12a6.500 6.500 0 0 1 13 0v8.500M9 20.500V13a3 3 0 0 1 6 0v7.500M12 2.500v3M5 5l1.800 1.800M19 5l-1.800 1.800",
  house: "M3.500 11.500 12 4l8.500 7.500M6 9.500V20h12V9.500M9 12h2.500v3H9zM14.500 7.500v2",
  warm: "M8 20.500h8M12 17.500c-3-1-4-3.500-2.500-6 .5 1.200 1.200 1.600 1.800 1.500C10.800 10 12 7.500 14 6c-.2 2.500 2.500 4 2 7.500-.3 2.200-1.800 3.500-4 4",
  fresh:
    "M3 8h10a2.500 2.500 0 1 0-2.300-3.500M3 12h15a2.500 2.500 0 1 1-2.300 3.500M3 16h7.500a2.200 2.200 0 1 1-2 3",
  easy: "M4 20V9M4 9c0-4 5-4 5 0v3c0 4 5 4 5 0V6M11.500 8 14 5.500 16.500 8M20 20V5.500M17.500 8 20 5.500 22.500 8",
  shut: "M5 21V3.500h11V21M3 21h18M16 6l4 2v11l-4 2M8 12.500h.01",
  gauge: "M4 17a8 8 0 1 1 16 0M12 17l4-5.500M6.500 17h.01M12 9.500h.01M17.500 17h.01",
  look: "M3 12c3-5 6-7 9-7s6 2 9 7c-3 5-6 7-9 7s-6-2-9-7M12 9a3 3 0 1 0 .01 0",
  badge:
    "M12 3.500 19 6v6c0 4.500-3 7-7 8.500C8 19 5 16.500 5 12V6zM8 11h6a1.600 1.600 0 1 0-1.400-2.300M8 14h7.500",
} as const;
/** What is drawn in the points at both sides. */
export const ideas: Record<Idea, string> = {
  warm: lines.warm,
  oxygen: "M8.500 8.500a4 4 0 1 0 .01 0M15.500 8.500a4 4 0 1 0 .01 0",
  easy: lines.easy,
  feather:
    "M4.500 20 16 8.500M7 17.500c-2-5 2.500-12.500 12.500-13.500 .5 9-6 15.500-12.500 13.500M10 14.500h4.500M12.500 12V8",
  flame:
    "M12 21c-4 0-6.500-2.600-6.500-6 0-4.500 4.500-6 5-11.500 4 2.500 3.500 5.500 3.200 7.500 1.300-.3 1.800-1.400 1.900-2.500 2 2 2.900 4 2.900 6.500 0 3.400-2.500 6-6.500 6",
  lamps: "M9 3.500h6M12 3.500v2.500M8 6h8l1 3v8l-1 3H8l-1-3V9zM12 10.500c2 2 1.800 5-.01 5s-2-3 .01-5",
  gas: "M6.500 17.500a4 4 0 0 1 .3-8A5.500 5.500 0 0 1 17.300 8a4.800 4.800 0 0 1-.3 9.500zM9.500 13.500h.01M14 12h.01M12.500 15h.01",
  blood:
    "M12 3.500c3.500 4.500 5.800 7.200 5.800 10.700a5.800 5.800 0 0 1-11.600 0C6.200 10.700 8.500 8 12 3.500M9.500 14.500a2.500 2.500 0 0 0 2.500 2.500",
  breath:
    "M12 4v8M12 12c-1.500 0-2.500 1-3.500 2.500M12 12c1.500 0 2.500 1 3.500 2.500M9 7c-3 1.500-5 6-5 10.500 0 2.500 5 2 5-1M15 7c3 1.500 5 6 5 10.500 0 2.500-5 2-5-1",
  song: "M8.500 18a2.700 2.700 0 1 0 .01 0M11 18V5l8-1.800v12M16.300 15.200a2.700 2.700 0 1 0 .01 0",
  halves: "M4 6h16v4H4zM4 14h8v4H4zM12 6v4M8 14v4",
  doors: lines.shut,
};
const check = "M5 12.500l4.700 4.700L19.500 7.300";

export const Drawn = ({ d, className }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} strokeWidth="1.700" />
  </svg>
);
/** Choosing what one stands on. */
export const choose = <Drawn d={check} />;
/** A way to another subject: two rings that hold each other. */
export const Rings = () => (
  <svg className="mi-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);
