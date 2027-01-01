import type { Lesson } from "./station";

/** The stations of the tenses that players see: an owner has approved them. */
const READY: readonly Lesson[] = ["now", "days"];
/** Not at that standard yet, so they aren't in the street. They exist only in the build of the browser tests. */
const WAITING: readonly Lesson[] = ["before", "soon", "bell", "done"];
export const OPEN: readonly Lesson[] = import.meta.env.VITE_WAITING_GAMES ? [...READY, ...WAITING] : READY;
export const opened = (of: string) => (OPEN as readonly string[]).includes(of);
