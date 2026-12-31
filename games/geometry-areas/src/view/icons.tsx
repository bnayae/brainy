import type { ReactNode } from "react";
import type { Drawn } from "./place";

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
/** What the action button does in every place. */
export const watch = {
  // The watch on the wrist.
  aim: {
    name: "לכוון את השעון",
    drawing: (
      <Big>
        <path d="M17 12l1.500-7h11l1.500 7M17 36l1.500 7h11l1.500-7" strokeWidth="3" />
        <circle cx="24" cy="24" r="13.500" fill="currentColor" fillOpacity=".22" strokeWidth="3.6" />
        <path d="M24 24V16M24 24l5.500 3.500" strokeWidth="3.2" />
      </Big>
    ),
  },
  // Light from an open hand.
  send: {
    name: "לירות את האור",
    drawing: (
      <Big>
        <path
          d="M8 41c-2-4-3-8-3-12 0-2 3-2 3.500 0l1 4 .5-13c0-2.200 3-2.200 3.200 0l.6 9 1.200-10c.3-2 3-1.800 3 .3l-.4 10 1.800-8c.5-2 3-1.500 2.800.5L20 36c-.6 3-2 5-3 6z"
          fill="currentColor"
          fillOpacity=".22"
          strokeWidth="2.6"
        />
        <path d="M27 21 42 6M29 28l14-6M24.500 14 30 4" strokeWidth="3.6" />
      </Big>
    ),
  },
} satisfies Record<string, Drawn>;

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
