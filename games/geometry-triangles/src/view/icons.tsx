import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg className="gt-icon" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
export const Bulb = () => (
  <Icon>
    <path d="M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 21h5" />
  </Icon>
);
