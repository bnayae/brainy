import type { ReactNode } from "react";

export const Bulb = () => (
  <svg className="ga-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 21h5" />
  </svg>
);
/** A page with a triangle on it: here it is shown. */
export const Show = () => (
  <svg className="ga-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M3 5h18v13H3zM9 21h6M10 8.500v6l5-3z" />
  </svg>
);
export const Big = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {children}
  </svg>
);
/** What goes on from here, each as a small drawing. On is to the left, as one reads. */
export const ways = {
  again: "M19.500 12a7.500 7.500 0 1 1-2.300-5.400M19.800 3.500v4.300h-4.300",
  next: "M14.500 5.500 8 12l6.500 6.500",
  stage: "M12.500 5.500 6 12l6.500 6.500M19 5.500 12.500 12l6.500 6.500",
  end: "M7 20.500v-16h11l-3 4 3 4H7",
  why: "M8.800 9.200a3.300 3.300 0 1 1 5 2.800c-1.200.7-1.800 1.300-1.800 2.700M12 18.300v.1",
  together:
    "M8 10.500a2.700 2.700 0 1 0 0-.1M16 10.500a2.700 2.700 0 1 0 0-.1M3 19c.4-3.300 2.300-4.800 5-4.800s4.100 1.300 4 4.800c.4-3.300 1.300-4.800 4-4.800s4.600 1.500 5 4.800",
  start: "M16 5.500v13L6 12z",
  skip: "M18.500 6v12L10 12zM6 6v12",
};
export const WayIcon = ({ to }: { to: keyof typeof ways }) => (
  <svg className="ga-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d={ways[to]} />
  </svg>
);
