import { answerOf, highOf, jumpsOf, manyOf, stepAt } from "../jets";
import { JETS, type JetsTask, jetsTask } from "../jets-item";
import { called, offersOf, range } from "./kit";

type Row = Pick<JetsTask, "level" | "ask" | "how" | "start" | "by"> & Partial<JetsTask>;
const GAPS = [1, 2, 3] as const;

/** What comes out of the usual mistakes. */
function wrongOf(t: JetsTask): number[] {
  // Whoever counts the jets and not the jumps, and whoever counts one too few.
  if (t.ask === "far") return [t.to, t.to - 2, t.to + 1];
  const right = answerOf(t);
  const at = t.ask === "gap" ? t.gap : JETS.row - 1;
  const was = highOf(t, at - 1);
  const near = [right + 1, right - 1, right + 2, right - 2];
  // As much again as was there, as if nothing was multiplied, and the jump of the one before.
  if (t.how === "times")
    return [was + t.start, was + t.by, ...(at > 1 ? [was + stepAt(t, at - 1)] : []), ...near];
  if (t.how === "grow") return [...(at > 1 ? [was + stepAt(t, at - 1)] : [right + 1]), ...near];
  // It went the other way.
  return t.by < 0 ? [was - t.by, ...near] : near;
}

/** Rows of water for all the levels. The wrong answers are others in every visit. */
export function rows(random: () => number): JetsTask[] {
  const all: JetsTask[] = [];
  const add = (row: Row) => {
    const t: JetsTask = { id: "", more: 1, gap: 2, to: JETS.far, offers: [1, 1, 1], ...row };
    const heights = range(0, manyOf(t) - 1).map((i) => highOf(t, i));
    const fits = (n: number) => n > 0 && n <= JETS.most;
    if (!heights.every(fits)) return;
    const right = t.ask === "far" ? jumpsOf(t) : answerOf(t);
    const offers = offersOf(right, wrongOf(t), random, fits);
    if (!offers) return;
    const { how, start, by, more, gap } = t;
    const numbers = [how, start, by, ...(how === "grow" ? [more] : []), ...(t.ask === "gap" ? [gap] : [])];
    // To the tenth one there are always nine jumps, and only the heights differ.
    const id = called(t.ask, numbers, t.ask === "far" ? "" : right);
    const task = { ...t, id, offers };
    if (jetsTask.safeParse(task).success) all.push(task);
  };
  for (const start of range(1, 12))
    for (const by of range(2, 10)) {
      add({ level: 0, ask: "next", how: "add", start, by });
      if (by < 9) add({ level: 4, ask: "far", how: "add", start, by });
    }
  for (const by of range(2, 10)) {
    for (const start of range(3, 15))
      for (const gap of GAPS) add({ level: 1, ask: "gap", how: "add", start, by, gap });
    for (const start of range(12, 50)) {
      // It ends low, or the numbers are only big and not harder.
      if (start - 4 * by > 12) continue;
      add({ level: 1, ask: "next", how: "add", start, by: -by });
      for (const gap of GAPS) add({ level: 1, ask: "gap", how: "add", start, by: -by, gap });
    }
  }
  for (const start of [1, 2, 3]) {
    add({ level: 2, ask: "next", how: "times", start, by: 2 });
    for (const gap of GAPS) add({ level: 2, ask: "gap", how: "times", start, by: 2, gap });
  }
  for (const start of range(1, 8))
    for (const by of range(1, 5))
      for (const more of range(1, 3)) {
        add({ level: 3, ask: "next", how: "grow", start, by, more });
        for (const gap of GAPS) add({ level: 3, ask: "gap", how: "grow", start, by, more, gap });
      }
  return all;
}
