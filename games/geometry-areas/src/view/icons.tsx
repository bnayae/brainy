import type { ReactNode } from "react";
import type { Spot } from "../logic";

export const Bulb = () => (
  <svg className="ga-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 21h5" />
  </svg>
);
/** Houses with a roof: the way back to the street. */
export const Roofs = () => (
  <svg viewBox="0 0 24 24" aria-hidden="true">
    <path d="M2.500 12 8 6l5.500 6v7.500h-11zM13.500 12l5-4.500 3 4.500v7.500h-8M6.500 19.500V15h3v4.500" />
  </svg>
);

const Big = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {children}
  </svg>
);
/** What the action button does now: a drawing for the eyes, and a name for a screen reader. */
export const actions: Record<Spot | "send", { name: string; drawing: ReactNode }> = {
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
  // One whole row.
  line: {
    name: "להאיר שורה שלמה",
    drawing: (
      <Big>
        <path d="M5 11h38v11H5zM17.500 11v11M30.500 11v11" strokeWidth="3" />
        <path d="M6 34h33M32 27l8 7-8 7" strokeWidth="3.6" />
      </Big>
    ),
  },
  // A floor with a missing corner, and the line that divides it.
  split: {
    name: "לחלק לשני מלבנים",
    drawing: (
      <Big>
        <path d="M7 6h16v16h18v20H7z" fill="currentColor" fillOpacity=".22" strokeWidth="3.4" />
        <path d="M8 22h14" strokeWidth="3.4" strokeDasharray="4 5" />
      </Big>
    ),
  },
};
