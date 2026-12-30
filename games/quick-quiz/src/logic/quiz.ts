import type { Question } from "./question";

/** Where a player is in the quiz. */
export interface Quiz {
  items: Question[];
  index: number;
  picked: number | null;
  correct: number;
  over: boolean;
}
export const newQuiz = (items: Question[]): Quiz => ({
  items,
  index: 0,
  picked: null,
  correct: 0,
  over: false,
});
export const questionOf = (q: Quiz) => q.items[q.index] as Question;
/** How many questions were answered. The other players see this too. */
export const answered = (q: Quiz) => q.index + (q.picked === null ? 0 : 1);

/** The first answer counts, and another press changes nothing. */
export function pick(q: Quiz, option: number): Quiz {
  if (q.picked !== null) return q;
  return { ...q, picked: option, correct: q.correct + (option === questionOf(q).answer ? 1 : 0) };
}
export function next(q: Quiz): Quiz {
  if (q.picked === null) return q;
  if (q.index + 1 === q.items.length) return { ...q, over: true };
  return { ...q, index: q.index + 1, picked: null };
}

/** What to show about an option, once something was picked. */
export function stateOf(q: Quiz, option: number): "right" | "wrong" | "rest" | undefined {
  if (q.picked === null) return undefined;
  return option === questionOf(q).answer ? "right" : option === q.picked ? "wrong" : "rest";
}
/** What is said after an answer: the words, and the right answer when it wasn't picked. */
export function wordOf(q: Quiz): { text: string; answer?: string } | null {
  if (q.picked === null) return null;
  const { answer, options } = questionOf(q);
  return q.picked === answer ? { text: "נכון!" } : { text: "לא הפעם. התשובה היא ", answer: options[answer] };
}
