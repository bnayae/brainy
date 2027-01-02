import type { Says } from "@brainy/world/race";
import type { Course, ExampleStep, Fork, Word } from "../logic";

/** What is written at the top now: one short line, the word itself once it may be seen, and a little under it. */
export interface Task {
  title?: string;
  word?: Word;
  text?: string;
  more?: string;
}
/** How many times one is told how to choose. */
const TOLD = 2;
/** A word of the other language inside a line that goes from right to left. */
const alone = (word: string) => `\u2066${word}\u2069`;

/**
 * The one line that says what to do now. While one has to choose, the word is never written: only the ear decides. It is
 * written when both are heard, and after one turned. In an example the words are written, because it is never one's own.
 */
export function taskOf({
  says: { phase, word },
  fork,
  course,
  turns,
  hint = 0,
  missed = false,
  touched = false,
  shown,
}: {
  says: Says;
  fork: Fork | null;
  course: Course | null;
  turns: number;
  /** How many hints were asked for. */
  hint?: number;
  /** The last turn was the other way. */
  missed?: boolean;
  /** One knows already that a word one learns can be pressed. */
  touched?: boolean;
  shown?: ExampleStep | null;
}): Task {
  if (shown) {
    const { pair, words, says } = shown;
    const mine = pair.words.find((w) => says !== null && w.word === words[says]);
    return mine ? { word: mine, text: mine.means } : { title: "וזה ההבדל ביניהן", text: pair.differs };
  }
  const own = fork ? course?.pairOf(fork.pair) : undefined;
  // Each word stands under what it means, so here it is only told what differs.
  if (phase === "learns")
    return {
      title: "מה שונה ביניהן?",
      text: own?.differs,
      more: touched ? undefined : "נוגעים במילה כדי לשמוע אותה.",
    };
  const mine = word && fork ? course?.wordOf(word, fork.pair) : undefined;
  if (mine) return { word: mine, text: mine.means };
  const hinted = hint
    ? own?.hints[Math.min(hint, 2) - 1]
    : missed
      ? "אפשר לעצור, לשמוע את שתיהן, ואז לבחור."
      : undefined;
  switch (phase) {
    case "waits":
      return {
        title: "מאמנים את האוזן",
        text: "מי ששומע את ההבדל בין מילים דומות באנגלית גם מבין, וגם אומר נכון.",
        more: "שומעים מילה, ורצים לצד שלה.",
      };
    case "stands":
      return { title: "לאן פונים?", text: hinted ?? "אין לחץ. אפשר לשמוע שוב, או לעצור ולהשוות בין שתיהן." };
    case "asks":
      return fork?.shows === "sounds"
        ? {
            title: "איזה צליל היה במילה?",
            // Why by letters now: whoever knows the sound hears it in other words as well.
            text:
              hinted ??
              (turns < TOLD ? "מטים את המקל לצד של הצליל." : "מי שמכיר את הצליל שומע אותו גם במילים חדשות."),
          }
        : { title: "לאן פונים?", text: hinted ?? (turns < TOLD ? "מטים את המקל לצד של המילה." : undefined) };
    case "wrong":
      return { title: "לא הפעם", text: "עכשיו שומעים את שתיהן, כדי למצוא מה שונה." };
    case "told":
      return { title: "זה ההבדל", text: own?.differs };
    default:
      return {};
  }
}
/** What was reached at the end, and why it worked. */
export function ends(course: Course | null): { title: string; text: string } {
  const pairs = (course?.pairs ?? []).map(({ words: [a, b] }) => `${alone(a.word)} או ${alone(b.word)}`);
  return {
    title: "האוזן שלך מבדילה!",
    text: `${pairs.join(", ")}. בכל זוג שונה רק צליל אחד, והוא הספיק לך כדי למצוא את הדרך.`,
  };
}
