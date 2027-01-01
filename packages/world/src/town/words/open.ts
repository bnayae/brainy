import type { Lesson } from "./station";

/** The stations of the tenses that players see: an owner has approved them. */
const READY: readonly Lesson[] = ["now", "days"];
/** Not at that standard yet, so they aren't in the street. They exist only in the build of the browser tests. */
const WAITING: readonly Lesson[] = ["before", "soon", "bell", "done"];
/** A trial in the place of `before`. Only whoever builds it with this sees it. */
const TRIAL: readonly Lesson[] = import.meta.env.VITE_WAITING_GAMES === "thrice" ? ["thrice"] : [];
export const OPEN: readonly Lesson[] = import.meta.env.VITE_WAITING_GAMES
  ? [...READY, ...WAITING.filter((w) => !TRIAL.length || w !== "before"), ...TRIAL]
  : READY;
export const opened = (of: string) => (OPEN as readonly string[]).includes(of);
