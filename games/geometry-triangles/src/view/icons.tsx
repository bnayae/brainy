import type { ReactNode } from "react";

const Icon = ({ children }: { children: ReactNode }) => (
  <svg className="gt-icon" viewBox="0 0 24 24" aria-hidden="true">
    {children}
  </svg>
);
/** A triangle of light on its way. */
export const Energy = () => (
  <Icon>
    <path d="M9 13L19 4v9zM6 17l-2 2M11 17l-3 4M4 12l-2 1" />
  </Icon>
);
export const Hand = () => (
  <Icon>
    <circle cx="12" cy="12" r="9" />
    <circle cx="12" cy="12" r="3" className="gt-full" />
  </Icon>
);
export const Bulb = () => (
  <Icon>
    <path d="M9 17c0-3-3-4-3-8a6 6 0 0 1 12 0c0 4-3 5-3 8zM9.5 21h5" />
  </Icon>
);
export const Speaker = ({ on }: { on: boolean }) => (
  <Icon>
    <path className="gt-full" d="M3 9h4l5-4v14l-5-4H3z" />
    {on ? <path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11" /> : <path d="M16 9l5 6M21 9l-5 6" />}
  </Icon>
);
export const Ways = () => (
  <Icon>
    <path d="M4 7h9M19 7h1M4 17h1M11 17h9" />
    <circle cx="16" cy="7" r="3" />
    <circle cx="8" cy="17" r="3" />
  </Icon>
);
