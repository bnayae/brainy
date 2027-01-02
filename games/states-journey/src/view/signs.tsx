/** What is drawn in the guide, on the map and in the points at both sides. Lines of a picture that is 24 by 24. */
export const lines = {
  grains:
    "M7 4.500a2.800 2.800 0 1 0 .01 0M16.500 4a2.400 2.400 0 1 0 .01 0M12 11a3 3 0 1 0 .01 0M5 15.500a2.200 2.200 0 1 0 .01 0M19 14a2.400 2.400 0 1 0 .01 0",
  ball: "M12 4a8 8 0 1 0 .01 0M8.500 10.500c1.200-1.800 2.800-2.600 5-2.500",
  blocks: "M4 9l8-4.500L20 9v7l-8 4.500L4 16zM4 9l8 4.500L20 9M12 13.500v7",
  drinks:
    "M12 3.500c3.500 4.500 5.500 7.300 5.500 10.200a5.500 5.500 0 0 1-11 0C6.500 10.800 8.500 8 12 3.500zM9.500 14a2.600 2.600 0 0 0 2.500 2.500",
  wall: "M3 6h18v12H3zM3 12h18M9 6v6M15 6v6M6 12v6M12 12v6M18 12v6",
  after: "M12 4a8 8 0 1 0 .01 0M12 7.500V12l3.200 2",
  mountain: "M3 19.500 9.500 7l4 7 2.500-4 5 9.500zM7.500 11l2 1.800 1.700-1.800",
  sun: "M12 8a4 4 0 1 0 .01 0M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400",
  flood: "M3 9c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 14c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 19c2-2 4-2 6 0s4 2 6 0 4-2 6 0",
  lantern: "M9 5h6M12 2.500V5M8 8h8l1 9H7zM6.500 20.500h11M12 10.500v4",
} as const;
/** The drawing of each point, by its name in the content. */
export const ideas: Record<string, string> = {
  grains: lines.grains,
  ball: lines.ball,
  blocks: lines.blocks,
  drinks: lines.drinks,
  marks: lines.wall,
  after: lines.after,
  days: lines.mountain,
  keep: lines.lantern,
};
const check = "M5 12.500l4.700 4.700L19.500 7.300";

export const Drawn = ({ d, className }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} strokeWidth="1.700" />
  </svg>
);
/** Choosing what one stands on, taking the wheel, and letting the heat go into the sun. */
export const choose = <Drawn d={check} />;
export const warm = <Drawn d={lines.sun} />;
