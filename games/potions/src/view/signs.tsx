/** What is drawn. Lines of a picture that is 24 by 24. */
export const lines = {
  cold: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.500 4.500 12 7l2.500-2.500M9.500 19.500 12 17l2.500 2.500",
  mild: "M12 4v10M12 14a3.200 3.200 0 1 0 .01 0M9 4a3 3 0 0 1 6 0v8.500M9 4v8.500M17.500 6h2M17.500 9.500h2",
  warm: "M12 3c1 3.500 5.500 5.500 5.500 11a5.500 5.500 0 0 1-11 0c0-2.500 1.500-4 2.500-5.500.500 1.500 1 2 2 2.500C12 9 11 6 12 3z",
  warmer:
    "M9 21a5 5 0 0 1-5-5c0-4.500 4-5.500 5-10 1 4.500 5 5.500 5 10a5 5 0 0 1-5 5zM18.500 15V5M15.500 8l3-3 3 3",
  same: "M5 9.500h14M5 14.500h14",
  colder: "M9 5v14M3 8.500l12 7M15 8.500l-12 7M19.500 6v10M16.800 13.300l2.700 2.700 2.700-2.700",
  star: "M12 3.500l2.600 5.500 6 .800-4.400 4.200 1.100 6L12 17l-5.300 3 1.100-6L3.400 9.800l6-.800z",
  moon: "M19 14.500A8 8 0 1 1 10.500 4a6.500 6.500 0 0 0 8.500 10.500z",
  sun: "M12 8a4 4 0 1 0 .01 0M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400",
  dot: "M12 10.500a1.500 1.500 0 1 0 .01 0",
  flask:
    "M9.500 3h5M10.500 3v5.500L5 18a2 2 0 0 0 1.800 3h10.400a2 2 0 0 0 1.800-3l-5.500-9.500V3M7.300 14.500h9.400",
  fill: "M6 3h8a4 4 0 0 1 4 4v1.500M15.500 8.500h5M18 11v2.500M14 16h8M15 16l.700 5h4.600l.700-5M3 3v5",
  choose: "M5 12.500l4.700 4.700L19.500 7.300",
  crystal: "M12 2.500l4 6-4 13-4-13zM8 8.500h8",
  meet: "M7 8.500a3 3 0 1 0 .01 0M17 9.500a3 3 0 1 0 .01 0M12 3v2M12 18.500v2.500M9.800 11.500h4.400",
  same_: "M5 20V9h5v11zM14 20v-5h5v5zM3 20.500h18",
  nowarm:
    "M12 7.500a4.500 4.500 0 0 1 2.500 8.200V18h-5v-2.300A4.500 4.500 0 0 1 12 7.500zM10 21h4M12 2.500V4M4 5.500l1.300 1.300M20 5.500l-1.300 1.300",
  waits: "M7 3h10M7 21h10M8 3c0 5 8 5 8 9s-8 4-8 9M16 3c0 5-8 5-8 9s8 4 8 9",
  grows: "M12 20V9M12 9 7 4M12 9l5-5M12 15l-6-3M12 15l6-3M6 20.500h12",
  orders:
    "M5 5h3v3H5zM10.500 5h3v3h-3zM16 5h3v3h-3zM5 10.500h3v3H5zM10.500 10.500h3v3h-3zM16 10.500h3v3h-3zM5 16h3v3H5zM10.500 16h3v3h-3zM16 16h3v3h-3z",
  pairs:
    "M6.500 5.500a2.800 2.800 0 1 0 .01 0M17.500 5.500a2.800 2.800 0 1 0 .01 0M9.500 8.300h5M12 11.500v4M9.700 13.500l2.300 2.300 2.300-2.300M12 17.500a2 2 0 1 0 .01 0",
  scale: "M3 9h18v6H3zM7.500 9v6M12 9v6M16.500 9v6M12 5.500V3M12 18.500V21",
  names: "M12 11v6.500M12 6.800v.200",
  ten: "M8 7.500a3.500 3.500 0 1 0 .01 0M16.500 5a6.500 6.500 0 1 0 .01 0",
} as const;
export type Line = keyof typeof lines;
/** The marks on the glass, and in the places on the floor. */
export const MARK = [lines.star, lines.moon, lines.sun] as const;

export const Drawn = ({ d, className = "po-icon" }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} />
  </svg>
);
/** Two subjects that meet. */
export const Rings = () => (
  <svg className="po-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);
