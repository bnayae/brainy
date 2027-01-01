/** What is drawn in the guide and on the map. Lines of a picture that is 24 by 24. */
export const lines = {
  pull: "M12 3v10M8.500 9.500 12 13l3.500-3.500M3 20.500c2.500-3 5.500-4.300 9-4.300s6.500 1.300 9 4.300",
  same: "M7 4.500a2 2 0 1 0 .01 0M17 3.500a3 3 0 1 0 .01 0M7 12v6M17 12v6M4.800 16 7 18.200 9.200 16M14.800 16l2.200 2.200 2.200-2.200M4 21.500h16",
  air: "M19 4C11 4 6 9 6 15.500c6.500 0 12-4 13-11.500M4 20.500 13 11",
  steps: "M6 3v2M6 7.500v4M6 14v7M12 4h7M12 9.500h7M12 20.500h7",
  around: "M12 8.500a3.500 3.500 0 1 0 .01 0M12 3a9 9 0 1 1-8.500 6M3.500 4.500V9H8",
} as const;
const check = "M5 12.500l4.700 4.700L19.500 7.300";
const gate =
  "M15.200 20.700C19 19.200 21 15.700 21 11.700 21 6.500 17.200 2.700 12.700 2.700c-2 0-3.700.700-5.100 2M2.500 12.500H13M9.200 8.500l4 4-4 4";

export const Drawn = ({ d, className }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} strokeWidth="1.700" />
  </svg>
);
/** Choosing what one stands on. */
export const choose = <Drawn d={check} />;
/** Through the gate. */
export const enter = <Drawn d={gate} />;
/** A way to another subject: two rings that hold each other. */
export const Rings = () => (
  <svg className="ps-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);
