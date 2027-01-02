import { expect, test } from "vitest";
import { jets, made } from "../logic";
import { chance } from "../logic/made/seeds";
import { rowOf } from "./jets";
import { comes, reasonOf, shown, words } from "./jets-words";
import { unread } from "./sums";
import { teaches } from "./teaches";

const tasks = made.rows(chance(6));
/** There are very many, so some from all of them. */
const some = tasks.filter((_, i) => i % 6 === 0);

test("whatever one did at the fountain, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of some)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const kept = { ...jets.keptOf(null), at: task.level };
      const game = new jets.Jets({ tasks: [task], kept, keep() {}, random });
      const first = comes(task);
      expect(unread(first.name) + unread(first.text), first.name).toBe("");
      expect(Math.max(first.name.length, first.text.length / 2), first.name).toBeLessThan(33);
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state, game.picked);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text), `${name} ${text}`).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(60);
        seen.add(`${task.ask} ${game.state.phase}`);
        // No jet goes out of the picture, and the one that is asked for doesn't say its height before.
        const { jets: row, most } = rowOf(game.state, game.picked);
        for (const jet of row) expect(jet.high ?? 0).toBeLessThanOrEqual(most);
        // One thing is asked at a time, so at most one jet is still missing.
        const gone = row.filter((jet) => jet.high === null).length;
        expect(gone).toBeLessThan(2);
        if (game.picked === null) expect(gone).toBe(1);
        for (const r of game.state.reasons?.all ?? []) expect(reasonOf(task, `${r}`).length).toBeLessThan(17);
        if (game.state.phase === "done") break;
        const any = Math.floor(random() * 3);
        if (game.open) game.choose(any);
        else game.explain(any);
        if (random() < 0.3) game.hint();
      }
    }
  expect(seen.size).toBe(15);
});

test("at first one sees how much is added each time, and later one looks for it alone", () => {
  for (const task of tasks) {
    const game = new jets.Jets({ tasks: [task], kept: { ...jets.keptOf(null), at: task.level }, keep() {} });
    const { jumps, pace } = rowOf(game.state, game.picked, true);
    expect(pace).toBe("slow");
    expect(jumps.filter((jump) => jump).length, task.id).toBe(task.level === 0 ? 3 : 0);
  }
});

test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(
    tasks,
    (kept, random) => {
      const game = new jets.Jets({ tasks, kept, keep() {}, random });
      return { game, words: () => words(game.state, game.picked), example: shown };
    },
    [2, 3, 4],
  );
});
