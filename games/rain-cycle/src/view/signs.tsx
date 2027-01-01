import type { Act } from "../logic";

/** What is drawn for each thing one can do: on the stones, on the button and in the guide. Lines of a picture that is 24 by 24. */
export const lines: Record<Act, string> = {
  heat: "M12 8a4 4 0 1 0 .01 0M12 2.200v2.300M12 19.500v2.300M2.200 12h2.300M19.500 12h2.300M5.100 5.100l1.600 1.600M17.300 17.300l1.600 1.600M5.100 18.900l1.600-1.600M17.300 6.700l1.600-1.600",
  lift: "M12 20V5M6.500 10.500 12 5l5.500 5.500M4 20c1.300-1.400 2.700-1.400 4 0M16 20c1.300-1.400 2.700-1.400 4 0",
  wind: "M3 9h11.500a2.700 2.700 0 1 0-2.600-3.400M3 13h15.500a2.700 2.700 0 1 1-2.600 3.400M3 17h7.500",
  cold: "M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M9.800 4.600 12 6.800l2.200-2.200M9.800 19.400 12 17.200l2.200 2.200",
  river:
    "M3 7c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0M3 12.500c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0M3 18c2.300-2 4-2 6 0s4 2 6 0 4-2 6 0",
  ground:
    "M3 8h18M12 3v2.500M12 11v9M8.500 16.500 12 20l3.500-3.500M5 12v.1M19 12v.1M6.500 16v.1M17.800 16v.1",
  plant:
    "M12 21v-9M12 14c0-4-2.500-6-7-6 0 4.300 2.500 6 7 6M12 11c0-4 2.500-6.500 7-6.500 0 4.500-2.500 6.500-7 6.500",
};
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
  <svg className="rc-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);
