import type { ReactNode } from "react";
import type { Metal } from "../logic";

const Draw = ({ children }: { children: ReactNode }) => (
  <svg viewBox="0 0 48 48" aria-hidden="true">
    {children}
  </svg>
);
/** An anvil and a hammer: to the bench. */
export const work = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M6 27h30c0 5-4 7.500-9 8v4.500h4M27 35H17v4.500h-4M17 35c-5-.5-10-3-11-8M30 6.500l9 5-2.500 4.500-9-5zM31.500 13 26 22"
    />
  </Draw>
);
/** An open scroll: to a story. */
export const read = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M14 8h23c-3 0-4 2-4 4.500V35c0 3-2 5-5 5H10c-3 0-4.500-2-4.500-4.500V33H24v2.500c0 2.500 1.500 4.500 4 4.500M10.500 33V12c0-2.500 1.500-4 3.500-4M17 16h10M17 23h10"
    />
  </Draw>
);
/** The ring of a gate, and the way into it. */
export const enter = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M30.500 41.500C38 38.500 42 31.500 42 23.500 42 13 34.500 5.500 25.500 5.500c-4 0-7.500 1.500-10.300 4"
    />
    <path strokeWidth="3.4" d="M5 25h21M18.500 17l8 8-8 8" />
  </Draw>
);
/** Fire: what is on the bench goes into the furnace. */
export const flame = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M24 5c2 8 12 12 12 23 0 8-5.500 13-12 13s-12-5-12-12c0-5 3-8 5-11 1 3 2 5 4 6 1-7 0-13 3-19z"
    />
  </Draw>
);
export const Bulb = () => (
  <svg className="bf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M9 18h6M10 21h4M8.500 15c-2-1.300-3-3.200-3-5.500a6.500 6.500 0 0 1 13 0c0 2.300-1 4.200-3 5.500z" />
  </svg>
);
/** The sign of a way to another subject: two rings that hold each other. */
export const Rings = () => (
  <svg className="bf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);
export const Close = () => (
  <svg className="bf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M6 6l12 12M18 6 6 18" />
  </svg>
);

/** One bar, as it lies on the bench. */
export const Bar = ({ metal }: { metal: Metal }) => (
  <svg className="bf-bar" data-metal={metal} viewBox="0 0 64 36" aria-hidden="true">
    <path className="bf-bar-front" d="M4 32 12 16h40l8 16z" />
    <path className="bf-bar-top" d="M12 16 19 5h26l7 11z" />
    <path className="bf-bar-shine" d="M17 28l5-9h6l-5 9z" />
  </svg>
);
