import { language } from "@brainy/language";
import { shut } from "../games";
import type { Lit } from "./path";
import all from "./skills.json" with { type: "json" };

export interface Known {
  id: string;
  name: string;
  needs: readonly string[];
  /** Where it is learned: a place of the world, or the gate of a game. */
  place: string;
  subject: string;
}
/** What is learned in a place that isn't for this language isn't told about, and no step leads there. */
export const skills: readonly Known[] = all.filter((s) => !shut.includes(s.place));
export const skillBy = (id: string) => skills.find((s) => s.id === id);
/** The heaps of the mountain, in their order. */
export const subjects: readonly (readonly [id: string, name: string])[] = [
  ["math", "חשבון"],
  ["geometry", "גאומטריה"],
  ["science", "מדעים"],
  ["geography", "גאוגרפיה"],
  ["english", "אנגלית"],
];

/** One lantern as it is told about: what was understood, when, and how. */
export interface Told extends Lit, Omit<Known, "id"> {}
export const toldOf = (lit: readonly Lit[]): Told[] =>
  lit.flatMap((l) => {
    const s = skillBy(l.skill);
    return s ? [{ ...l, name: s.name, needs: s.needs, place: s.place, subject: s.subject }] : [];
  });

/**
 * The next step in a subject: something that isn't lit yet and stands only on what is. What goes on from the last lanterns
 * comes first, and what is in the same place. Undefined when all of it is lit.
 */
export function nextStep(lit: readonly Lit[], subject: string): Known | undefined {
  const done = new Map(lit.map((l, i) => [l.skill, i]));
  const mine = lit.filter((l) => skillBy(l.skill)?.subject === subject);
  const last = mine.at(-1) && skillBy(mine.at(-1)?.skill as string);
  const worth = (s: Known) => {
    const from = Math.max(-1, ...s.needs.map((n) => done.get(n) ?? -1));
    return (from + 1) * 2 + Number(s.place === last?.place);
  };
  const ready = skills.filter(
    (s) => s.subject === subject && !done.has(s.id) && s.needs.every((n) => done.has(n) || !skillBy(n)),
  );
  return ready.reduce<Known | undefined>((a, s) => (a && worth(a) >= worth(s) ? a : s), undefined);
}

const DAY = 86_400_000;
const dateOf = (day: number) => new Date(day * DAY);
/** A day in words, as a child reads it: 24 בפברואר. */
export const dayName = (day: number) =>
  new Intl.DateTimeFormat(language, { day: "numeric", month: "long", timeZone: "UTC" }).format(dateOf(day));

/** What lies at the foot of the mountain: the months between the first lantern that has a day and today. */
export function months(days: readonly (number | null)[], today: number): { day: number; text: string }[] {
  const known = days.filter((d): d is number => d !== null);
  const first = known[0];
  if (first === undefined) return [];
  const name = (d: Date) => new Intl.DateTimeFormat(language, { month: "long", timeZone: "UTC" }).format(d);
  const out = [{ day: first, text: name(dateOf(first)) }];
  const d = dateOf(first);
  for (let m = d.getUTCMonth() + 1; ; m++) {
    const on = new Date(Date.UTC(d.getUTCFullYear(), m, 1));
    const day = on.getTime() / DAY;
    if (day > today) return out;
    out.push({ day, text: name(on) });
  }
}

/** How it came to be understood, in the words of the child. */
export const howOf = ({ day, hinted }: Lit) =>
  day === null
    ? "את זה הבנתי עוד לפני שהיו כאן פנסים."
    : hinted
      ? "בהתחלה עם רמז. אחר כך הצלחתי לבד."
      : "הצלחתי לבד, בלי רמז.";
