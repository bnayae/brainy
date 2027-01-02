import { expect, test } from "vitest";
import { cluesOf, doors, made } from "../logic";
import { chance } from "../logic/made/seeds";
import { CLUES, NAMES, shown, words } from "./doors-words";
import { unread } from "./sums";
import { readable, teaches } from "./teaches";

const tasks = made.gates(chance(2));

test("whatever one did at the doors, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  // There are thousands of them, so some from all of them are looked at.
  for (const task of tasks.filter((_, i) => i % 12 === 0))
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new doors.Doors({
        tasks: [task],
        kept: { ...doors.keptOf(null), at: task.level },
        keep() {},
        random,
      });
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text)).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        expect(text, name).not.toBe("");
        seen.add(`${task.ask} ${game.state.phase}`);
        if (game.state.phase === "done") break;
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(25);
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(
    tasks,
    (kept, random) => {
      const game = new doors.Doors({ tasks, kept, keep() {}, random });
      return { game, words: () => words(game.state), example: shown };
    },
    [180, 360],
  );
});

test("what is asked says first what one finds out, and all five shapes of the first level are there", () => {
  const first = tasks.filter((t) => t.level === 0);
  expect(new Set(first.flatMap((t) => ("n" in t ? [t.n] : [])))).toEqual(new Set([3, 4, 5, 6, 8]));
  for (const task of tasks) {
    const game = new doors.Doors({
      tasks: [task],
      kept: { ...doors.keptOf(null), at: task.level },
      keep() {},
    });
    const { name, text } = words(game.state);
    expect(name).toMatch(/\?$/);
    expect(text).toMatch(/^(לומדים|מגלים) .*עוברים בשער/);
  }
});

test("a point at the side says how one finds out, and never which door it is", () => {
  for (const task of tasks)
    for (const clue of cluesOf(task)) {
      const said = CLUES[clue].says(task);
      readable(said);
      if (!("n" in task)) continue;
      const all = `${said.name} ${said.text}`;
      expect(all, `${task.id} ${clue}`).not.toContain(`${task.n} צלעות`);
      if (clue !== "triangle" && clue !== "cut") expect(all).not.toContain(NAMES[task.n]);
    }
});
