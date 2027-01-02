/** How a visit ended, as far as one can guess from what was pressed. Never more than a guess. */
export type End = "over" | "hard" | "peek" | "easy" | "some";
/** A visit as it is kept. Nothing in it says who played or at what hour. */
export interface Visit {
  /** Days since 1970. */
  day: number;
  at: string;
  seconds: number;
  end: End;
  /** At which stage one stopped. */
  stage?: string;
  /** Help was asked for. */
  help?: true;
  /** Where one went from there. */
  next?: string;
}
/** What happened in a visit until now. Times are in milliseconds of a clock that only goes on. */
export interface Going {
  at: string;
  game: boolean;
  day: number;
  from?: string;
  next?: string;
  /** What was really played until now. */
  played: number;
  tried: boolean;
  /** One stood where something can be done. */
  near: boolean;
  /** How many of a kind came last, one after the other. */
  wrong: number;
  right: number;
  /** A round was finished, and nothing was done in another one. */
  over: boolean;
  /** An explanation was opened, and nothing was done after it. */
  steps: boolean;
  help: boolean;
  stage?: string;
}

/** So long without a touch, and nobody is playing. */
export const STILL = 60_000;
/** Whoever is back in the same place this soon never really left. */
export const AGAIN = 30_000;
/** A visit that is shorter, and in which nothing was tried, is a look. */
export const LOOK = { street: 20_000, game: 60_000 };
/** Less than this is nothing. */
const NOTHING = 3000;
/** So many in a row are a sign. */
const WRONG = 2;
const RIGHT = 3;

export const begin = (at: string, game: boolean, day: number, from?: string): Going => ({
  at,
  game,
  day,
  from,
  played: 0,
  tried: false,
  near: false,
  wrong: 0,
  right: 0,
  over: false,
  steps: false,
  help: false,
});

/** The first line that fits is how it ended: the table in the spec. `closed`: the app was put away in the middle. */
export function endOf(v: Going, closed: boolean): End {
  if (v.over) return "over";
  if (v.wrong >= WRONG || v.steps) return "hard";
  if (closed) return "some";
  if (!v.tried && !v.near) return v.played < (v.game ? LOOK.game : LOOK.street) ? "peek" : "some";
  return v.right >= RIGHT ? "easy" : "some";
}

/** What is kept of it, or null: whoever only ran through a street on the way to another place didn't visit it. */
export function visitOf(v: Going, closed: boolean): Visit | null {
  // Nobody touched anything there.
  if (!v.tried && !v.over && v.played < NOTHING) return null;
  const through =
    !v.game && !v.tried && !v.near && v.played < LOOK.street && (closed || (!!v.next && v.next !== v.from));
  if (through) return null;
  const { day, at, stage, next } = v;
  const help = v.help || undefined;
  return { day, at, seconds: Math.round(v.played / 1000), end: endOf(v, closed), stage, help, next };
}
