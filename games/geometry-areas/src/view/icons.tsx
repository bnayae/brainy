import type { ReactNode } from "react";

/** This one. */
export const pick = (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M10 25l10 10 18-22" strokeWidth="3.6" />
  </svg>
);
export const Big = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {children}
  </svg>
);
