import { expect, test } from "vitest";
import {
  ASKS,
  type Ask,
  answerOf,
  enough,
  heatOf,
  make,
  POTIONS,
  type State,
  type Task,
  WHYS,
  type Why,
} from "../logic";
import { answers, example, LETTERS, NAMES, POINTS, said, under, WHY } from "./words";

const chance = (seed: number) => {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};
const at = (task: Task, more: Partial<State> = {}): State => ({
  ...{ potion: POTIONS.find((p) => (ASKS[p] as readonly Ask[]).includes(task.ask)) ?? "light", task },
  ...{ phase: "ask", chosen: null, tried: [], why: null, hints: 0, point: null, seen: [], shelf: [] },
  ...{ misses: 0, hits: 0, badge: null },
  ...more,
});
const whys = POTIONS.flatMap((p) => WHYS[p] as readonly Why[]);
const fine = (text: string) => {
  expect(text).not.toMatch(/undefined|NaN|null|\s\s|^\s*$/);
  // A sentence ends once.
  expect(text).not.toMatch(/[.?][.?]/);
  // No dash and no exclamation where a child reads.
  expect(text).not.toMatch(/[–—]/);
};

test.each(POTIONS.flatMap((p) => ASKS[p] as readonly Ask[]))(
  "%s: everything is said, in every state",
  (ask) => {
    for (let seed = 0; seed < 150; seed++) {
      const t = make(ask, 0, [], chance(seed));
      const right = answerOf(t);
      const wrong = [0, 1, 2].filter((i) => i !== right);
      const states: State[] = [
        at(t),
        at(t, { hints: 1 }),
        at(t, { hints: 2 }),
        ...wrong.flatMap((chosen) => [
          at(t, { phase: "runs", chosen }),
          at(t, { phase: "off", chosen, tried: [chosen] }),
        ]),
        at(t, { phase: "fill", chosen: right }),
        at(t, { phase: "done", chosen: right, shelf: [{ potion: "ice", side: "even" }] }),
      ];
      for (const s of states) {
        const { title, text } = said(s);
        fine(title);
        fine(text);
        // Upright there is room for two lines of each, and a little more under them.
        expect(title.length, title).toBeLessThanOrEqual(46);
        expect(text.length, text).toBeLessThanOrEqual(112);
        expect(new Set(under(s)).size).toBe(3);
      }
    }
  },
);

test("no hint says the answer, and neither does the example", () => {
  for (const p of POTIONS)
    for (const ask of ASKS[p])
      for (let seed = 0; seed < 60; seed++) {
        const t = make(ask, 0, [], chance(seed));
        const mine = answers(t)[answerOf(t)] ?? "";
        for (const hints of [1, 2]) {
          const { text } = said(at(t, { hints }));
          // In the light both sides are told, and one still has to weigh them.
          if (ask !== "need" && ask !== "mend") expect(text.split(/[ ,.?]/), text).not.toContain(mine);
        }
        const steps = example(t);
        expect(steps.length).toBe(4);
        for (const s of steps) fine(s.say);
      }
});

test("what one mends is told by the warmth it has in the end, also where it was right as it was", () => {
  const WARMTH = { cold: "קר:", mild: "פושר:", warm: "חם:" };
  const seen = new Set<string>();
  for (let seed = 0; seed < 300; seed++) {
    const t = make("mend", 0, [], chance(seed));
    if (t.ask !== "mend") throw new Error("another exercise");
    const made = heatOf(t, answerOf(t));
    const fine = enough(t.was, t.need);
    expect(enough(made, t.need)).toBe(true);
    if (fine) expect(made).toBe(t.was);
    expect(example(t).at(-1)?.say).toContain(WARMTH[made]);
    seen.add(`${made} ${fine}`);
  }
  // Each warmth, where it had to change and where it hadn't.
  expect(seen.size).toBe(6);
});

test("how it is so has one right answer and two others, and its hint doesn't say it", () => {
  for (const w of whys) {
    const { ask, answers: all, so, hint } = WHY[w];
    for (const text of [ask, so, hint, ...all]) fine(text);
    expect(new Set(all).size).toBe(3);
    expect(hint).not.toContain(all[0]);
  }
});

test("every potion has its name, its letters and points at both sides", () => {
  for (const p of POTIONS) {
    expect(NAMES[p].name).toBeTruthy();
    expect(LETTERS[p].bottles).toHaveLength(3);
    for (const side of ["left", "right"]) {
      const here = POINTS[p].filter((x) => x.side === side);
      expect(here.length).toBeGreaterThan(0);
      expect(here.length).toBeLessThanOrEqual(3);
    }
    for (const x of POINTS[p]) {
      fine(x.title);
      fine(x.text);
    }
  }
});
