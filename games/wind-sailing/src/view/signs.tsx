/** What is drawn here, as lines of a picture that is 24 by 24. */
export const lines = {
  sail: "M11 3v14M11 4.500c4.500 2 6.500 5.500 7 10H11M9 7c-2.500 2-4 4.500-4.500 7.500H9M3.500 17.500h17c-1 2.300-2.600 3.300-5 3.300h-7c-2.400 0-4-1-5-3.300",
  wind: "M3 9h10.500a2.700 2.700 0 1 0-2.600-3.400M3 13h15a2.800 2.800 0 1 1-2.700 3.500M3 17h7.500a2.200 2.200 0 1 1-2.100 2.800",
  cloth: "M9 3v18M9 4c7 2.500 9 8 9.500 13.500L9 18.500M9 11c3 0 5.500.6 8 2",
  pushes: "M12 12h8.500M17 8.500l3.500 3.500L17 15.500M12 12H3.500M7 8.500 3.500 12 7 15.500M12 5.500v13",
  keel: "M3 8.500h18c-1.500 3.200-4 4.500-7 4.500h-4c-3 0-5.500-1.300-7-4.500M10 13l.8 7h2.400l.8-7",
  hands:
    "M5.500 20c-1.500-4-1.500-9 1.500-14.500M18.500 20c1.500-4 1.500-9-1.500-14.500M4.500 8 7 5.500 9 8.400M19.500 8 17 5.500 15 8.400M9.500 20h5",
  never:
    "M12 20 4.500 7.500M12 20l7.500-12.500M4.500 7.500c4.500-3.600 10.500-3.600 15 0M9.500 9.500l5 5M14.500 9.500l-5 5",
  wheel:
    "M12 5.500a6.500 6.500 0 1 0 .01 0M12 10.300a1.700 1.700 0 1 0 .01 0M12 2.500v7.800M12 13.700v7.800M2.500 12h7.800M13.700 12h7.800M5.300 5.300l5.500 5.500M13.200 13.200l5.500 5.500M18.700 5.300l-5.500 5.500M10.800 13.200l-5.500 5.500",
  again: "M5 12a7 7 0 1 0 2.300-5.200M7.500 3v4h4",
  sea: "M3 8.500c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0M3 13c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0M3 17.500c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0",
} as const;
export type Line = keyof typeof lines;
/** What each point at the side shows, by its name in the content. */
export const points: Record<string, Line> = {
  wind: "wind",
  sail: "cloth",
  pushes: "pushes",
  keel: "keel",
  hands: "hands",
  never: "never",
};
export const Drawn = ({ d, className }: { d: Line; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={lines[d]} strokeWidth="1.600" />
  </svg>
);
/** The boat from above, with one sail on it that is so many degrees out. `side`: 1, the sail is on the right. */
export function Hull({ jib, main, side = 1 }: { jib?: number; main?: number; side?: number }) {
  const line = (x: number, y: number, long: number, out: number) => {
    const a = (out * Math.PI) / 180;
    const [dx, dy] = [Math.sin(a) * side * long, Math.cos(a) * long];
    const belly = side * long * 0.2;
    return `M${x} ${y}q${(dx / 2 + Math.cos(a) * belly).toFixed(1)} ${(dy / 2 - Math.sin(a) * Math.abs(belly)).toFixed(1)} ${dx.toFixed(1)} ${dy.toFixed(1)}`;
  };
  return (
    <>
      <path className="ws-hull" d="M0-24C8-14 10 2 7 21H-7C-10 2-8-14 0-24Z" />
      {jib !== undefined && <path className="ws-cloth" d={line(0, -24, 19, jib)} />}
      {main !== undefined && <path className="ws-cloth" d={line(0, -5, 25, main)} />}
    </>
  );
}
