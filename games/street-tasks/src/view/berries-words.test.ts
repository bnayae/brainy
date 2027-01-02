import { expect, test } from "vitest";
import { berries, fruitMade } from "../logic";
import { timesBerries } from "./berries-street";
import { shown, words } from "./berries-words";
import { unread } from "./sums";
import { teaches } from "./teaches";

/** Those that were written, and many that are made while one plays. */
let seed = 1;
const random = () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
const made = Array.from({ length: 400 }, (_, i) => fruitMade.makeBerries(i % 5, random));
const tasks = [...timesBerries.packs.flatMap((p) => p.items), ...made];

test("whatever one did at the berries, it says what is asked and what one does next, and fits a narrow phone", () => {
  const seen = new Set<string>();
  for (const task of tasks)
    for (let seed = 1; seed < 6; seed++) {
      let n = seed * 7919;
      const random = () => {
        n = (n * 16807) % 2147483647;
        return n / 2147483647;
      };
      const game = new berries.Berries({
        tasks: [task],
        kept: { ...berries.keptOf(null), at: task.level },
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
test("help shows another one step by step, and never says what comes out of one's own", () => {
  teaches(
    tasks,
    (kept, random) => {
      const game = new berries.Berries({ tasks, kept, keep() {}, random });
      return { game, words: () => words(game.state, game.picked), example: shown };
    },
    [10],
  );
});
