import type { Says } from "@brainy/world/race";
import type { Course, Fork, Word } from "../logic";

/** What is written at the top now: one short line, the word itself once it may be seen, and a little under it. */
export interface Task {
  title?: string;
  word?: Word;
  text?: string;
}
/** How many times one is told how to choose. */
const TOLD = 2;

/**
 * The one line that says what to do now. While one has to choose, the word is never written: only the ear decides. It is
 * written when both are heard, and after one turned.
 */
export function taskOf({ phase, word }: Says, fork: Fork | null, course: Course | null, turns: number): Task {
  const mine = word ? course?.wordOf(word) : undefined;
  if (mine) return { word: mine, text: mine.means };
  switch (phase) {
    case "waits":
      return { title: "שומעים מילה, ופונים לצד שלה", text: "בוחרים צד במקל. מקל לאחור עוצר." };
    case "stands":
      return { title: "לאן פונים?", text: "אין לחץ. אפשר לשמוע שוב, ואז לבחור." };
    case "asks":
      return fork?.shows === "sounds"
        ? { title: "איזה צליל היה במילה?" }
        : { title: "לאן פונים?", text: turns < TOLD ? "מטים את המקל לצד של המילה." : undefined };
    case "wrong":
      return { title: "לא הפעם", text: "עכשיו שומעים את שתיהן." };
    case "told":
      return { title: "זה ההבדל", text: fork ? course?.pairOf(fork.pair)?.differs : undefined };
    default:
      return {};
  }
}
