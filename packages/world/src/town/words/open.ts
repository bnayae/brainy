import type { Lesson } from "./station";

/** The stations of the tenses that players see. One that an owner hasn't approved yet isn't named here, and so it isn't in the street. */
export const OPEN: readonly Lesson[] = ["now", "days", "before", "soon", "bell", "done"];
export const opened = (of: string) => (OPEN as readonly string[]).includes(of);
