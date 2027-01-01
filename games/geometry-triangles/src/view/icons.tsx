import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg className="gt-icon" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
/** A stage: a floor of tiles under two beams of light. */
export const Stage = () => (
  <Icon>
    <path d="M3 19.500 6.500 13h11l3.500 6.500zM9 13l-1.600 6.500M15 13l1.600 6.500M4.700 16.300h14.600M5 3l3.200 7M19 3l-3.200 7M3 4.200 7 2.400M21 4.200l-4-1.800" />
  </Icon>
);
/** Houses with a roof: back to the questions. */
export const Roofs = () => (
  <Icon>
    <path d="M2.500 12 8 6l5.500 6v7.500h-11zM13.500 12l5-4.500 3 4.500v7.500h-8M6.500 19.500V15h3v4.500" />
  </Icon>
);
/** Into the light: what the action does at the gate. */
export const GoIn = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M20 8h18v32H20" fill="currentColor" fillOpacity=".22" strokeWidth="3.6" />
    <path d="M6 24h20M19 16l8 8-8 8" strokeWidth="3.6" />
  </svg>
);
/** This one: what the circle that one stands in stands for. */
export const Pick = () => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    <path d="M10 25l10 10 18-22" strokeWidth="3.6" />
  </svg>
);
