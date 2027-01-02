import { expect, test } from "vitest";
import { apples } from "../logic";
import { timesApples } from "./apples-street";
import { helpOf, shown, words } from "./apples-words";
import { unread } from "./sums";
import { teaches } from "./teaches";

const tasks = timesApples.packs.flatMap((p) => p.items);

test("whatever one did at the apples, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new apples.Apples({
        tasks: [task],
        kept: { ...apples.keptOf(null), at: task.level },
        keep() {},
        random,
      });
      for (let i = 0; i < 14; i++) {
        const { name, text } = words(game.state, game.picked);
        expect(`${name} ${text}`).not.toMatch(/undefined|NaN|null|false/);
        expect(unread(name) + unread(text), `${name} ${text}`).toBe("");
        expect(name.length, name).toBeLessThan(33);
        expect(name.length, name).toBeGreaterThan(5);
        expect(text.length, text).toBeLessThan(48);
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
test("no help says what the answer is", () => {
  for (const t of tasks) {
    const { all, answer } = helpOf(t);
    for (const text of all) {
      const said = (text.match(/\d+/g) ?? []).map(Number);
      // It may be one of the numbers that the question itself says.
      if (answer !== t.take && answer !== t.from) expect(said, `${t.id}: ${text}`).not.toContain(answer);
    }
  }
});

test("help shows another box step by step, and never says what comes out of one's own", () => {
  teaches(
    tasks,
    (kept, random) => {
      const game = new apples.Apples({ tasks, kept, keep() {}, random });
      return { game, words: () => words(game.state, game.picked), example: shown };
    },
    [10],
  );
});
