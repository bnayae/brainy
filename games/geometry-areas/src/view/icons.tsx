import type { ReactNode } from "react";
import type { Spot } from "../logic";

export const Bulb = () => (
  <svg className="ga-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 21h5" />
  </svg>
);
const Big = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {children}
  </svg>
);
/** What the action button does in the other circles, the same for everyone who plays. */
export const actions: Record<Exclude<Spot, "aim">, { name: string; drawing: ReactNode }> = {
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
