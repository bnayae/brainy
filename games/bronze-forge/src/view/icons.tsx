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
/** A hammer that comes down. */
export const hammer = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M17 7.500l15 8.500-4.500 8-15-8.500zM22.500 21 11 41M33 33l5-5M35 38h7M28 37v5"
    />
  </Draw>
);
/** This one. */
export const yes = (
  <Draw>
    <path strokeWidth="4" d="M10 25.500l10 10 19-22" />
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
/** The cage of a lift, and the way down. */
export const lift = (
  <Draw>
    <path
      strokeWidth="2.800"
      d="M10 8h28M12 8v34M36 8v34M12 42h24M17 20h14v22H17zM24 8v12M24 25v10M20 31l4 4 4-4"
    />
  </Draw>
);
/** The sign of a way to another subject: two rings that hold each other. */
export const Rings = () => (
  <svg className="bf-icon" viewBox="0 0 24 24" aria-hidden="true">
    <circle cx="8.500" cy="12" r="5.500" />
    <circle cx="15.500" cy="12" r="5.500" />
  </svg>
);

/** One bar, as it lies on the bench. */
export const Bar = ({ metal }: { metal: Metal }) => (
  <svg className="bf-bar" data-metal={metal} viewBox="0 0 64 36" aria-hidden="true">
    {metal === "zinc" ? (
      <>
        <path className="bf-bar-front" d="M6 31 9 18l10-9 15-4 14 5 9 11-3 11-20 2z" />
        <path className="bf-bar-top" d="M9 18l10-9 15-4 14 5-9 7-16 1z" />
        <path fill="none" d="M39 17l15 4M23 18l6 16" />
      </>
    ) : (
      <>
        <path className="bf-bar-front" d="M4 32 12 16h40l8 16z" />
        <path className="bf-bar-top" d="M12 16 19 5h26l7 11z" />
        <path className="bf-bar-shine" d="M17 28l5-9h6l-5 9z" />
      </>
    )}
  </svg>
);
/** A cloth that goes round. */
export const cloth = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M14 20c4-5 9-3 12-6 4-3 9 0 9 5 3 4 1 8 2 12-3 5-9 3-13 6-5 1-10-1-10-6-3-4-2-7 0-11zM20 24c3 3 7 3 10 0M6 30c0 8 6 14 14 14M42 18c0-8-6-13-13-14"
    />
  </Draw>
);
/** One turns it round. */
export const turn = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M39 19c-3-4-9-6-15-6-9 0-17 4-17 10s8 11 17 11c3 0 6 0 9-1M39 9v10H29M28 27l6 6-6 7"
    />
  </Draw>
);
/** Two things hang on it. */
export const balance = (
  <Draw>
    <path
      strokeWidth="3.4"
      d="M24 8v32M15 41h18M9 13l30-3M9 13 4 25h10zM39 10l-5 14h10zM4 25c0 6 10 6 10 0M34 24c0 6 10 6 10 0"
    />
  </Draw>
);
